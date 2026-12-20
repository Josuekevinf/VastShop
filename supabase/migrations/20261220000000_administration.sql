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
