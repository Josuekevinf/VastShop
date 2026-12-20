-- VastShop : installation complète de la base de données.
-- À coller en une seule fois dans Supabase > SQL Editor > New query, puis Run.

-- ===== 20261217000000_schema_initial.sql =====

create type public.app_role as enum ('client','vendeur','porteur_projet','investisseur','admin');
create type public.kyc_status as enum ('non_soumis','en_attente','valide','rejete','a_completer');
create type public.listing_type as enum ('bien','service');
create type public.listing_status as enum ('active','suspendue','vendue');
create type public.project_status as enum ('brouillon','en_validation','a_completer','publie','rejete','cloture');
create type public.project_stage as enum ('idee','demarrage','en_activite','croissance');

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key,
  display_name text not null default 'Utilisateur',
  city text not null default '',
  country text not null default 'Cameroun',
  whatsapp_public text,
  is_verified boolean not null default false,
  subscription_tier text not null default 'free',
  is_suspended boolean not null default false,
  is_banned boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to anon;
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.can_act(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
     and exists (select 1 from public.profiles where id = _user_id and is_verified and not is_suspended and not is_banned)
$$;
revoke execute on function public.can_act(uuid, public.app_role) from public, anon;
grant execute on function public.can_act(uuid, public.app_role) to authenticated, service_role;

-- true when the statement comes from an end user who is not an admin
create or replace function public.is_untrusted()
returns boolean language sql stable set search_path = public as $$
  select current_user in ('authenticated','anon')
     and not coalesce(public.has_role((select auth.uid()), 'admin'), false)
$$;
revoke execute on function public.is_untrusted() from public, anon;
grant execute on function public.is_untrusted() to authenticated, service_role;

create policy "profiles public read" on public.profiles for select to anon using (true);
create policy "profiles auth read" on public.profiles for select to authenticated using (true);
create policy "profiles update own or admin" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  with check (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create policy "roles read own or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.protect_profiles() returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_untrusted() then
    new.id := old.id;
    new.display_name := old.display_name;
    new.whatsapp_public := old.whatsapp_public;
    new.is_verified := old.is_verified;
    new.subscription_tier := old.subscription_tier;
    new.is_suspended := old.is_suspended;
    new.is_banned := old.is_banned;
    new.is_demo := old.is_demo;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger protect_profiles before update on public.profiles for each row execute function public.protect_profiles();

-- ---------- private profile ----------
create table public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  show_whatsapp boolean not null default false,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);
grant select, update on public.profile_private to authenticated;
grant all on public.profile_private to service_role;
alter table public.profile_private enable row level security;
create policy "private read own or admin" on public.profile_private for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "private update own" on public.profile_private for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.sync_profile_private() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.consent_at := old.consent_at;
    new.updated_at := now();
  end if;
  update public.profiles set
    display_name = coalesce(nullif(trim(new.first_name || ' ' || case when new.last_name <> '' then left(new.last_name, 1) || '.' else '' end), ''), 'Utilisateur'),
    whatsapp_public = case when new.show_whatsapp and new.whatsapp <> '' then new.whatsapp else null end
  where id = new.user_id;
  return new;
end $$;
create trigger sync_profile_private before insert or update on public.profile_private for each row execute function public.sync_profile_private();

-- ---------- identity verification ----------
create table public.identity_verifications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status public.kyc_status not null default 'non_soumis',
  doc_type text check (doc_type in ('cni','passeport')),
  id_front_path text,
  id_back_path text,
  location_plan_path text,
  selfie_path text,
  reason text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid
);
create index identity_verifications_status_idx on public.identity_verifications (status, submitted_at);
grant select on public.identity_verifications to authenticated;
grant all on public.identity_verifications to service_role;
alter table public.identity_verifications enable row level security;
create policy "kyc read own or admin" on public.identity_verifications for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.kyc_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null,
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index kyc_audit_log_created_idx on public.kyc_audit_log (created_at desc);
grant select on public.kyc_audit_log to authenticated;
grant all on public.kyc_audit_log to service_role;
alter table public.kyc_audit_log enable row level security;
create policy "audit read admin" on public.kyc_audit_log for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- signup
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, city, country)
  values (new.id, left(coalesce(m->>'city',''), 80), left(coalesce(nullif(m->>'country',''),'Cameroun'), 80))
  on conflict (id) do nothing;
  insert into public.profile_private (user_id, first_name, last_name, phone, whatsapp, show_whatsapp, consent_at)
  values (new.id, left(coalesce(m->>'first_name',''), 60), left(coalesce(m->>'last_name',''), 60),
          left(coalesce(m->>'phone',''), 30), left(coalesce(m->>'whatsapp',''), 30),
          coalesce((m->>'show_whatsapp')::boolean, false),
          case when coalesce((m->>'consent')::boolean, false) then now() else null end)
  on conflict (user_id) do nothing;
  insert into public.identity_verifications (user_id) values (new.id) on conflict do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'client') on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.request_role(_role public.app_role) returns void language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'Connexion requise'; end if;
  if _role not in ('vendeur','porteur_projet','investisseur') then raise exception 'Rôle non autorisé'; end if;
  insert into public.user_roles (user_id, role) values ((select auth.uid()), _role) on conflict do nothing;
end $$;
revoke execute on function public.request_role(public.app_role) from public, anon;
grant execute on function public.request_role(public.app_role) to authenticated;

create or replace function public.submit_kyc(_doc_type text, _front text, _back text, _plan text, _selfie text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); st public.kyc_status; pre text;
begin
  if uid is null then raise exception 'Connexion requise'; end if;
  pre := uid::text || '/';
  select status into st from public.identity_verifications where user_id = uid;
  if st in ('en_attente','valide') then raise exception 'Votre dossier est déjà en cours ou validé'; end if;
  if _doc_type not in ('cni','passeport') then raise exception 'Type de pièce invalide'; end if;
  if _front is null or _plan is null or _selfie is null or (_doc_type = 'cni' and _back is null) then raise exception 'Pièces manquantes'; end if;
  if left(_front, length(pre)) <> pre or left(_plan, length(pre)) <> pre or left(_selfie, length(pre)) <> pre
     or (_back is not null and left(_back, length(pre)) <> pre) then raise exception 'Fichier invalide'; end if;
  insert into public.identity_verifications (user_id, status, doc_type, id_front_path, id_back_path, location_plan_path, selfie_path, submitted_at, reason)
  values (uid, 'en_attente', _doc_type, _front, _back, _plan, _selfie, now(), null)
  on conflict (user_id) do update set status = 'en_attente', doc_type = excluded.doc_type, id_front_path = excluded.id_front_path,
    id_back_path = excluded.id_back_path, location_plan_path = excluded.location_plan_path, selfie_path = excluded.selfie_path,
    submitted_at = now(), reason = null, reviewed_at = null, reviewed_by = null;
end $$;
revoke execute on function public.submit_kyc(text,text,text,text,text) from public, anon;
grant execute on function public.submit_kyc(text,text,text,text,text) to authenticated;

create or replace function public.admin_review_kyc(_user_id uuid, _decision public.kyc_status, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid());
begin
  if not public.has_role(uid, 'admin') then raise exception 'Accès refusé'; end if;
  if _decision not in ('valide','rejete','a_completer') then raise exception 'Décision invalide'; end if;
  if _decision <> 'valide' and coalesce(trim(_reason),'') = '' then raise exception 'Motif requis'; end if;
  update public.identity_verifications set status = _decision, reason = nullif(trim(coalesce(_reason,'')), ''), reviewed_at = now(), reviewed_by = uid
   where user_id = _user_id;
  update public.profiles set is_verified = (_decision = 'valide') where id = _user_id;
  insert into public.kyc_audit_log (admin_id, user_id, action) values (uid, _user_id, 'decision:' || _decision::text);
end $$;
revoke execute on function public.admin_review_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.admin_review_kyc(uuid, public.kyc_status, text) to authenticated;

-- ---------- reference data ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true
);
create table public.sectors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true
);
grant select on public.categories, public.sectors to anon;
grant select, insert, update, delete on public.categories, public.sectors to authenticated;
grant all on public.categories, public.sectors to service_role;
alter table public.categories enable row level security;
alter table public.sectors enable row level security;
create policy "categories anon read" on public.categories for select to anon using (true);
create policy "categories auth read" on public.categories for select to authenticated using (true);
create policy "categories admin insert" on public.categories for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "categories admin update" on public.categories for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "categories admin delete" on public.categories for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "sectors anon read" on public.sectors for select to anon using (true);
create policy "sectors auth read" on public.sectors for select to authenticated using (true);
create policy "sectors admin insert" on public.sectors for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "sectors admin update" on public.sectors for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "sectors admin delete" on public.sectors for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

insert into public.categories (name, sort_order) values
 ('Téléphones et tablettes',1),('Informatique',2),('Électronique et électroménager',3),('Véhicules',4),('Immobilier',5),
 ('Mode et beauté',6),('Maison et mobilier',7),('Agriculture et alimentation',8),('Matériel professionnel',9),
 ('Services aux particuliers',10),('Services aux entreprises',11),('Cours et formations',12),('Autres',99);
insert into public.sectors (name, sort_order) values
 ('Agriculture et agro-industrie',1),('Commerce et distribution',2),('Technologies et numérique',3),('Énergie et environnement',4),
 ('Santé',5),('Éducation et formation',6),('Transport et logistique',7),('BTP et immobilier',8),('Artisanat et mode',9),
 ('Tourisme et restauration',10),('Services financiers',11),('Autres',99);

-- ---------- listings ----------
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  type public.listing_type not null,
  title text not null check (char_length(title) between 3 and 80),
  category_id uuid not null references public.categories(id),
  description text not null check (char_length(description) between 10 and 2000),
  price bigint check (price is null or price >= 0),
  price_mode text not null default 'fixe' check (price_mode in ('fixe','negociable','sur_devis')),
  photos text[] not null check (cardinality(photos) between 1 and 8),
  condition text check (condition in ('neuf','occasion')),
  city text not null check (char_length(city) between 1 and 80),
  district text not null default '' check (char_length(district) <= 80),
  contact_modes text[] not null default array['messagerie']::text[],
  contact_phone text check (contact_phone is null or char_length(contact_phone) <= 30),
  status public.listing_status not null default 'active',
  moderation_hidden boolean not null default false,
  expires_at timestamptz not null default (now() + interval '60 days'),
  is_featured boolean not null default false,
  featured_until timestamptz,
  views_count int not null default 0,
  contacts_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_seller_idx on public.listings (seller_id, created_at desc);
create index listings_category_idx on public.listings (category_id);
create index listings_public_idx on public.listings (status, created_at desc);
create index listings_city_idx on public.listings (city);
grant select on public.listings to anon;
grant select, insert, update, delete on public.listings to authenticated;
grant all on public.listings to service_role;
alter table public.listings enable row level security;
create policy "listings anon read" on public.listings for select to anon
  using (status = 'active' and expires_at > now() and not moderation_hidden);
create policy "listings auth read" on public.listings for select to authenticated
  using ((status = 'active' and expires_at > now() and not moderation_hidden)
         or seller_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "listings insert verified seller" on public.listings for insert to authenticated
  with check (seller_id = (select auth.uid()) and (select public.can_act((select auth.uid()), 'vendeur')));
create policy "listings update own or admin" on public.listings for update to authenticated
  using (seller_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  with check (seller_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "listings delete own or admin" on public.listings for delete to authenticated
  using (seller_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.protect_listings() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if public.is_untrusted() then
      new.status := 'active'; new.moderation_hidden := false; new.expires_at := now() + interval '60 days';
      new.is_featured := false; new.featured_until := null; new.views_count := 0; new.contacts_count := 0;
      new.created_at := now();
    end if;
  else
    new.updated_at := now();
    if public.is_untrusted() then
      new.seller_id := old.seller_id; new.moderation_hidden := old.moderation_hidden; new.expires_at := old.expires_at;
      new.is_featured := old.is_featured; new.featured_until := old.featured_until;
      new.views_count := old.views_count; new.contacts_count := old.contacts_count; new.created_at := old.created_at;
    end if;
  end if;
  if new.type = 'service' then new.condition := null; end if;
  if new.price_mode = 'sur_devis' then new.price := null; end if;
  return new;
end $$;
create trigger protect_listings before insert or update on public.listings for each row execute function public.protect_listings();

create or replace function public.renew_listing(_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_act((select auth.uid()), 'vendeur') then raise exception 'Identité vérifiée requise'; end if;
  update public.listings set expires_at = now() + interval '60 days', status = 'active'
   where id = _id and seller_id = (select auth.uid()) and status <> 'vendue';
  if not found then raise exception 'Annonce introuvable'; end if;
end $$;
revoke execute on function public.renew_listing(uuid) from public, anon;
grant execute on function public.renew_listing(uuid) to authenticated;

create or replace function public.record_view(_kind text, _id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if _kind = 'annonce' then
    update public.listings set views_count = views_count + 1 where id = _id and status = 'active' and seller_id is distinct from (select auth.uid());
  elsif _kind = 'projet' then
    update public.projects set views_count = views_count + 1 where id = _id and status = 'publie' and owner_id is distinct from (select auth.uid());
  end if;
end $$;

create or replace function public.record_listing_contact(_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.listings set contacts_count = contacts_count + 1 where id = _id and status = 'active' and seller_id is distinct from (select auth.uid());
end $$;
revoke execute on function public.record_listing_contact(uuid) from public;
grant execute on function public.record_listing_contact(uuid) to anon, authenticated;

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index favorites_listing_idx on public.favorites (listing_id);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "favorites select own" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "favorites insert own" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "favorites delete own" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- projects ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  image_url text,
  sector_id uuid references public.sectors(id),
  city text not null default '' check (char_length(city) <= 80),
  stage public.project_stage not null default 'idee',
  summary text not null default '' check (char_length(summary) <= 500),
  team text not null default '' check (char_length(team) <= 2000),
  amount_sought bigint check (amount_sought is null or amount_sought >= 0),
  counterpart_type text not null default 'parts' check (counterpart_type in ('parts','pret','partenariat','autre')),
  equity_percent numeric(5,2) check (equity_percent is null or (equity_percent >= 0 and equity_percent <= 100)),
  counterpart_note text not null default '' check (char_length(counterpart_note) <= 300),
  status public.project_status not null default 'brouillon',
  status_reason text,
  moderation_hidden boolean not null default false,
  is_featured boolean not null default false,
  featured_until timestamptz,
  views_count int not null default 0,
  contacts_count int not null default 0,
  downloads_count int not null default 0,
  submitted_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_owner_idx on public.projects (owner_id, created_at desc);
create index projects_sector_idx on public.projects (sector_id);
create index projects_status_idx on public.projects (status, published_at desc);
grant select on public.projects to anon;
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "projects anon read" on public.projects for select to anon using (status = 'publie' and not moderation_hidden);
create policy "projects auth read" on public.projects for select to authenticated
  using ((status = 'publie' and not moderation_hidden) or owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "projects insert porteur" on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'porteur_projet')));
create policy "projects update own or admin" on public.projects for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  with check (owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "projects delete own or admin" on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.protect_projects() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if public.is_untrusted() then
      new.status := 'brouillon'; new.status_reason := null; new.moderation_hidden := false;
      new.is_featured := false; new.featured_until := null; new.views_count := 0; new.contacts_count := 0; new.downloads_count := 0;
      new.submitted_at := null; new.published_at := null; new.created_at := now();
    end if;
    return new;
  end if;
  new.updated_at := now();
  if public.is_untrusted() then
    new.owner_id := old.owner_id; new.status_reason := old.status_reason; new.moderation_hidden := old.moderation_hidden;
    new.is_featured := old.is_featured; new.featured_until := old.featured_until; new.views_count := old.views_count;
    new.contacts_count := old.contacts_count; new.downloads_count := old.downloads_count;
    new.published_at := old.published_at; new.submitted_at := old.submitted_at; new.created_at := old.created_at;
    if new.status is distinct from old.status then
      if new.status in ('publie','rejete','a_completer') then
        raise exception 'Seul un administrateur peut attribuer ce statut';
      end if;
      if new.status = 'en_validation' then
        if not public.can_act((select auth.uid()), 'porteur_projet') then
          raise exception 'Identité vérifiée requise pour soumettre un projet';
        end if;
        new.submitted_at := now();
      end if;
    elsif old.status = 'publie' and (new.amount_sought is distinct from old.amount_sought
        or new.equity_percent is distinct from old.equity_percent
        or new.counterpart_type is distinct from old.counterpart_type) then
      new.status := 'en_validation'; new.submitted_at := now();
    end if;
  else
    if new.status = 'publie' and old.status is distinct from 'publie' then new.published_at := now(); end if;
  end if;
  return new;
end $$;
create trigger protect_projects before insert or update on public.projects for each row execute function public.protect_projects();

revoke execute on function public.record_view(text, uuid) from public;
grant execute on function public.record_view(text, uuid) to anon, authenticated;

create table public.project_details (
  project_id uuid primary key references public.projects(id) on delete cascade,
  market text not null default '' check (char_length(market) <= 4000),
  business_model text not null default '' check (char_length(business_model) <= 4000),
  financials text not null default '' check (char_length(financials) <= 4000),
  use_of_funds text not null default '' check (char_length(use_of_funds) <= 4000),
  legal_form text not null default '' check (char_length(legal_form) <= 100),
  rccm text not null default '' check (char_length(rccm) <= 100),
  business_plan_path text,
  pitch_url text check (pitch_url is null or char_length(pitch_url) <= 500),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.project_details to authenticated;
grant all on public.project_details to service_role;
alter table public.project_details enable row level security;
create policy "details read" on public.project_details for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid()))
      or (select public.has_role((select auth.uid()), 'admin'))
      or ((select public.can_act((select auth.uid()), 'investisseur'))
          and project_id in (select id from public.projects where status = 'publie' and not moderation_hidden)));
create policy "details insert owner" on public.project_details for insert to authenticated
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "details update owner or admin" on public.project_details for update to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')))
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.project_details_changed() returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.project_id := old.project_id; end if;
  if public.is_untrusted() then
    if new.business_plan_path is not null and left(new.business_plan_path, 37) <> (select auth.uid())::text || '/' then
      raise exception 'Fichier invalide';
    end if;
    if tg_op = 'UPDATE' and new.business_plan_path is distinct from old.business_plan_path then
      update public.projects set status = 'en_validation' where id = new.project_id and status = 'publie';
    end if;
  end if;
  return new;
end $$;
create trigger project_details_changed before insert or update on public.project_details for each row execute function public.project_details_changed();

create table public.project_follows (
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index project_follows_project_idx on public.project_follows (project_id);
grant select, insert, delete on public.project_follows to authenticated;
grant all on public.project_follows to service_role;
alter table public.project_follows enable row level security;
create policy "follows read" on public.project_follows for select to authenticated
  using (user_id = (select auth.uid()) or project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "follows insert own" on public.project_follows for insert to authenticated with check (user_id = (select auth.uid()));
create policy "follows delete own" on public.project_follows for delete to authenticated using (user_id = (select auth.uid()));

create table public.nda_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  accepted_at timestamptz not null default now(),
  unique (user_id, project_id)
);
create index nda_project_idx on public.nda_acceptances (project_id);
grant select, insert on public.nda_acceptances to authenticated;
grant all on public.nda_acceptances to service_role;
alter table public.nda_acceptances enable row level security;
create policy "nda read" on public.nda_acceptances for select to authenticated
  using (user_id = (select auth.uid()) or project_id in (select id from public.projects where owner_id = (select auth.uid()))
      or (select public.has_role((select auth.uid()), 'admin')));
create policy "nda insert verified investor" on public.nda_acceptances for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.can_act((select auth.uid()), 'investisseur'))
      and project_id in (select id from public.projects where status = 'publie'));

create table public.project_downloads (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index project_downloads_project_idx on public.project_downloads (project_id, created_at desc);
create index project_downloads_user_idx on public.project_downloads (user_id);
grant select on public.project_downloads to authenticated;
grant all on public.project_downloads to service_role;
alter table public.project_downloads enable row level security;
create policy "downloads read" on public.project_downloads for select to authenticated
  using (user_id = (select auth.uid()) or project_id in (select id from public.projects where owner_id = (select auth.uid()))
      or (select public.has_role((select auth.uid()), 'admin')));

-- returns the storage path of the business plan when the caller may download it, and logs investor downloads
create or replace function public.request_plan_download(_project_id uuid) returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); p public.projects; path text;
begin
  if uid is null then raise exception 'Connexion requise'; end if;
  select * into p from public.projects where id = _project_id;
  if not found then raise exception 'Projet introuvable'; end if;
  select business_plan_path into path from public.project_details where project_id = _project_id;
  if path is null then raise exception 'Aucun business plan disponible'; end if;
  if p.owner_id = uid or public.has_role(uid, 'admin') then return path; end if;
  if p.status <> 'publie' or p.moderation_hidden then raise exception 'Projet indisponible'; end if;
  if not public.can_act(uid, 'investisseur') then raise exception 'Réservé aux investisseurs vérifiés'; end if;
  if not exists (select 1 from public.nda_acceptances where user_id = uid and project_id = _project_id) then
    raise exception 'Engagement de confidentialité requis';
  end if;
  insert into public.project_downloads (project_id, user_id) values (_project_id, uid);
  update public.projects set downloads_count = downloads_count + 1 where id = _project_id;
  return path;
end $$;
revoke execute on function public.request_plan_download(uuid) from public, anon;
grant execute on function public.request_plan_download(uuid) to authenticated;

create or replace function public.can_read_plan_file(_path text) returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role((select auth.uid()), 'admin') or exists (
    select 1 from public.project_details d join public.projects p on p.id = d.project_id
    where d.business_plan_path = _path and p.status = 'publie' and not p.moderation_hidden
      and public.can_act((select auth.uid()), 'investisseur')
      and exists (select 1 from public.nda_acceptances n where n.user_id = (select auth.uid()) and n.project_id = p.id))
$$;
revoke execute on function public.can_read_plan_file(text) from public, anon;
grant execute on function public.can_read_plan_file(text) to authenticated;

-- ---------- messaging ----------
create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);
grant select, insert, delete on public.user_blocks to authenticated;
grant all on public.user_blocks to service_role;
alter table public.user_blocks enable row level security;
create policy "blocks select own" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks insert own" on public.user_blocks for insert to authenticated with check (blocker_id = (select auth.uid()) and blocked_id <> (select auth.uid()));
create policy "blocks delete own" on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  initiator_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check ((listing_id is not null) <> (project_id is not null)),
  unique (listing_id, initiator_id),
  unique (project_id, initiator_id)
);
create index conversations_initiator_idx on public.conversations (initiator_id, last_message_at desc);
create index conversations_recipient_idx on public.conversations (recipient_id, last_message_at desc);
grant select on public.conversations to authenticated;
grant all on public.conversations to service_role;
alter table public.conversations enable row level security;
create policy "conversations read" on public.conversations for select to authenticated
  using (initiator_id = (select auth.uid()) or recipient_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_id);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;

create or replace function public.can_send_message(_conversation_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c
    where c.id = _conversation_id
      and (select auth.uid()) in (c.initiator_id, c.recipient_id)
      and not exists (select 1 from public.user_blocks b
         where (b.blocker_id = c.initiator_id and b.blocked_id = c.recipient_id)
            or (b.blocker_id = c.recipient_id and b.blocked_id = c.initiator_id))
      and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and not p.is_suspended and not p.is_banned))
$$;
revoke execute on function public.can_send_message(uuid) from public, anon;
grant execute on function public.can_send_message(uuid) to authenticated;

create policy "messages read" on public.messages for select to authenticated
  using (conversation_id in (select id from public.conversations where initiator_id = (select auth.uid()) or recipient_id = (select auth.uid()))
      or (select public.has_role((select auth.uid()), 'admin')));
create policy "messages insert" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_send_message(conversation_id));

create or replace function public.message_inserted() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_user in ('authenticated','anon') then new.read_at := null; new.created_at := now(); end if;
  update public.conversations set last_message_at = now() where id = new.conversation_id;
  return new;
end $$;
create trigger message_inserted before insert on public.messages for each row execute function public.message_inserted();

create or replace function public.start_conversation(_listing_id uuid, _project_id uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); rcpt uuid; cid uuid;
begin
  if uid is null then raise exception 'Connexion requise'; end if;
  if exists (select 1 from public.profiles where id = uid and (is_suspended or is_banned)) then raise exception 'Compte suspendu'; end if;
  if (_listing_id is null) = (_project_id is null) then raise exception 'Cible invalide'; end if;
  if _listing_id is not null then
    select seller_id into rcpt from public.listings where id = _listing_id and status = 'active' and not moderation_hidden;
    if rcpt is null then raise exception 'Annonce indisponible'; end if;
    select id into cid from public.conversations where listing_id = _listing_id and initiator_id = uid;
  else
    if not public.can_act(uid, 'investisseur') then raise exception 'Réservé aux investisseurs vérifiés'; end if;
    select owner_id into rcpt from public.projects where id = _project_id and status = 'publie' and not moderation_hidden;
    if rcpt is null then raise exception 'Projet indisponible'; end if;
    select id into cid from public.conversations where project_id = _project_id and initiator_id = uid;
  end if;
  if cid is not null then return cid; end if;
  if rcpt = uid then raise exception 'Vous ne pouvez pas vous contacter vous-même'; end if;
  if exists (select 1 from public.user_blocks where (blocker_id = uid and blocked_id = rcpt) or (blocker_id = rcpt and blocked_id = uid)) then
    raise exception 'Contact impossible avec cet utilisateur';
  end if;
  insert into public.conversations (listing_id, project_id, initiator_id, recipient_id)
  values (_listing_id, _project_id, uid, rcpt) returning id into cid;
  if _listing_id is not null then
    update public.listings set contacts_count = contacts_count + 1 where id = _listing_id;
  else
    update public.projects set contacts_count = contacts_count + 1 where id = _project_id;
  end if;
  return cid;
end $$;
revoke execute on function public.start_conversation(uuid, uuid) from public, anon;
grant execute on function public.start_conversation(uuid, uuid) to authenticated;

create or replace function public.mark_conversation_read(_conversation_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.messages m set read_at = now()
   where m.conversation_id = _conversation_id and m.read_at is null and m.sender_id <> (select auth.uid())
     and exists (select 1 from public.conversations c where c.id = _conversation_id and (select auth.uid()) in (c.initiator_id, c.recipient_id));
end $$;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ---------- reports ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('annonce','projet','conversation','utilisateur')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 100),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'ouvert' check (status in ('ouvert','traite','rejete')),
  admin_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index reports_status_idx on public.reports (status, created_at);
create index reports_reporter_idx on public.reports (reporter_id);
grant select, insert, update on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "reports read own or admin" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "reports insert own" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'ouvert' and admin_note is null);
create policy "reports update admin" on public.reports for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

-- ---------- admin helpers ----------
create or replace function public.admin_set_user_status(_user_id uuid, _suspended boolean, _banned boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then raise exception 'Accès refusé'; end if;
  if _user_id = (select auth.uid()) then raise exception 'Action impossible sur votre propre compte'; end if;
  update public.profiles set is_suspended = _suspended, is_banned = _banned where id = _user_id;
  update public.listings set moderation_hidden = (_suspended or _banned) where seller_id = _user_id;
  update public.projects set moderation_hidden = (_suspended or _banned) where owner_id = _user_id;
end $$;
revoke execute on function public.admin_set_user_status(uuid, boolean, boolean) from public, anon;
grant execute on function public.admin_set_user_status(uuid, boolean, boolean) to authenticated;

create or replace function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then raise exception 'Accès refusé'; end if;
  return jsonb_build_object(
    'inscriptions', (select count(*) from public.profiles where not is_demo),
    'inscriptions_30j', (select count(*) from public.profiles where not is_demo and created_at > now() - interval '30 days'),
    'comptes_verifies', (select count(*) from public.profiles where is_verified and not is_demo),
    'verifies_par_role', (select coalesce(jsonb_object_agg(role, n), '{}'::jsonb) from (
        select r.role::text as role, count(*) as n from public.user_roles r join public.profiles p on p.id = r.user_id
        where p.is_verified group by r.role) s),
    'annonces_actives', (select count(*) from public.listings where status = 'active' and expires_at > now() and not moderation_hidden),
    'annonces_total', (select count(*) from public.listings),
    'projets_publies', (select count(*) from public.projects where status = 'publie'),
    'projets_total', (select count(*) from public.projects),
    'contacts', (select count(*) from public.conversations),
    'contacts_annonces', (select coalesce(sum(contacts_count),0) from public.listings),
    'signalements_ouverts', (select count(*) from public.reports where status = 'ouvert'),
    'signalements_total', (select count(*) from public.reports),
    'identites_en_attente', (select count(*) from public.identity_verifications where status = 'en_attente'),
    'projets_en_validation', (select count(*) from public.projects where status = 'en_validation')
  );
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ===== 20261217000100_stockage.sql =====
-- Espaces de stockage : photos publiques, pièces d'identité et business plans privés.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 15728640, array['image/jpeg','image/png','image/webp']),
  ('kyc-documents', 'kyc-documents', false, 10485760, array['image/jpeg','image/png','application/pdf']),
  ('business-plans', 'business-plans', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "media insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "kyc insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kyc read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'kyc-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "plans insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'business-plans' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "plans read" on storage.objects for select to authenticated
  using (bucket_id = 'business-plans' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_read_plan_file(name)));
create policy "plans delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'business-plans' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== 20261217000200_lectures_publiques.sql =====
ALTER POLICY "categories anon read" ON public.categories USING (is_active);
ALTER POLICY "categories auth read" ON public.categories
  USING (is_active OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

ALTER POLICY "sectors anon read" ON public.sectors USING (is_active);
ALTER POLICY "sectors auth read" ON public.sectors
  USING (is_active OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

ALTER POLICY "profiles public read" ON public.profiles
  USING (NOT is_banned AND NOT is_suspended);
ALTER POLICY "profiles auth read" ON public.profiles
  USING (
    (NOT is_banned AND NOT is_suspended)
    OR id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

-- ===== 20261220000000_administration.sql =====
-- ---------- Consultation des pièces d'identité par un administrateur (journalisée) ----------
create policy "kyc admin read" on storage.objects for select to authenticated
  using (bucket_id = 'kyc-documents' and (select public.has_role((select auth.uid()), 'admin')));

-- Renvoie les chemins des pièces d'un utilisateur et inscrit la consultation au journal d'audit.
create or replace function public.admin_open_kyc(_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); v public.identity_verifications;
begin
  if not public.has_role(uid, 'admin') then raise exception 'Accès refusé'; end if;
  select * into v from public.identity_verifications where user_id = _user_id;
  if not found then raise exception 'Dossier introuvable'; end if;
  insert into public.kyc_audit_log (admin_id, user_id, action) values (uid, _user_id, 'consultation');
  return jsonb_build_object('doc_type', v.doc_type, 'front', v.id_front_path, 'back', v.id_back_path,
                            'plan', v.location_plan_path, 'selfie', v.selfie_path);
end $$;
revoke execute on function public.admin_open_kyc(uuid) from public, anon;
grant execute on function public.admin_open_kyc(uuid) to authenticated;

-- ---------- Validation des projets ----------
create or replace function public.admin_review_project(_project_id uuid, _decision public.project_status, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid());
begin
  if not public.has_role(uid, 'admin') then raise exception 'Accès refusé'; end if;
  if _decision not in ('publie','rejete','a_completer','cloture') then raise exception 'Décision invalide'; end if;
  if _decision in ('rejete','a_completer') and coalesce(trim(_reason),'') = '' then raise exception 'Motif requis'; end if;
  update public.projects set status = _decision, status_reason = nullif(trim(coalesce(_reason,'')), '')
   where id = _project_id;
  if not found then raise exception 'Projet introuvable'; end if;
end $$;
revoke execute on function public.admin_review_project(uuid, public.project_status, text) from public, anon;
grant execute on function public.admin_review_project(uuid, public.project_status, text) to authenticated;

-- Le porteur peut clôturer lui-même son projet (financement trouvé ou abandon).
create or replace function public.close_project(_project_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.projects set status = 'cloture' where id = _project_id and owner_id = (select auth.uid());
  if not found then raise exception 'Projet introuvable'; end if;
end $$;
revoke execute on function public.close_project(uuid) from public, anon;
grant execute on function public.close_project(uuid) to authenticated;

-- ---------- Désignation d'un administrateur ----------
-- À exécuter UNIQUEMENT depuis l'éditeur SQL de Supabase : select public.grant_admin('vous@exemple.com');
create or replace function public.grant_admin(_email text) returns text language plpgsql security definer set search_path = public, auth as $$
declare target uuid;
begin
  select id into target from auth.users where lower(email) = lower(trim(_email));
  if target is null then raise exception 'Aucun compte avec cet e-mail : inscrivez-vous d''abord sur le site.'; end if;
  insert into public.user_roles (user_id, role) values (target, 'admin') on conflict do nothing;
  return 'Rôle administrateur attribué à ' || _email;
end $$;
revoke execute on function public.grant_admin(text) from public, anon, authenticated;

-- Nombre de messages non lus, pour le badge de la messagerie.
create or replace function public.unread_count() returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.messages m join public.conversations c on c.id = m.conversation_id
   where m.read_at is null and m.sender_id <> (select auth.uid())
     and (select auth.uid()) in (c.initiator_id, c.recipient_id)
$$;
revoke execute on function public.unread_count() from public, anon;
grant execute on function public.unread_count() to authenticated;

-- Retrait d'un rôle par l'utilisateur lui-même (jamais « client » ni « admin »).
create or replace function public.drop_role(_role public.app_role) returns void language plpgsql security definer set search_path = public as $$
begin
  if _role not in ('vendeur','porteur_projet','investisseur') then raise exception 'Rôle non modifiable'; end if;
  delete from public.user_roles where user_id = (select auth.uid()) and role = _role;
end $$;
revoke execute on function public.drop_role(public.app_role) from public, anon;
grant execute on function public.drop_role(public.app_role) to authenticated;

