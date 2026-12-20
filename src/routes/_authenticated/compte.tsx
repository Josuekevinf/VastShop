import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, Eye, FileUp, LogOut, MessageCircle, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListingCard, ProjectCard } from "@/components/cards";
import { EmptyState, Field, Loading, Notice, Page, PageTitle, StatusPill, TabNav, VerifiedBadge, selectClass } from "@/components/site";
import { useAuth } from "@/hooks/use-auth";
import { useAction } from "@/hooks/use-action";
import { favoritesQuery, myListingsQuery, myProjectsQuery } from "@/lib/account-queries";
import { CITIES, COUNTRIES, errorMessage, formatDate, formatFCFA, KYC_LABELS, listingState, mediaUrl, priceLabel, PROJECT_STATUS_LABELS, ROLE_LABELS, type AppRole } from "@/lib/format";
import { uploadPrivateFile } from "@/lib/upload";

const TABS = [
  { id: "profil", label: "Profil" },
  { id: "verification", label: "Rôles et vérification" },
  { id: "annonces", label: "Mes annonces" },
  { id: "projets", label: "Mes projets" },
  { id: "favoris", label: "Favoris et suivis" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/_authenticated/compte")({
  validateSearch: (s: Record<string, unknown>): { onglet?: Tab } => {
    const t = TABS.find((x) => x.id === s["onglet"]);
    return t ? { onglet: t.id } : {};
  },
  head: () => ({ meta: [{ title: "Mon compte — VastShop" }, { name: "robots", content: "noindex" }] }),
  component: AccountPage,
});

function AccountPage() {
  const { onglet = "profil" } = Route.useSearch();
  const navigate = useNavigate();
  const { account, accountLoading, isVerified, signOut } = useAuth();
  if (accountLoading || !account) return <Page><Loading /></Page>;
  return (
    <Page>
      <PageTitle
        title="Mon compte"
        subtitle={account.profile?.display_name}
        action={<div className="flex items-center gap-2">{isVerified && <VerifiedBadge />}<Button variant="outline" size="sm" onClick={signOut}><LogOut />Se déconnecter</Button></div>}
      />
      <TabNav items={TABS} current={onglet} onSelect={(t) => navigate({ to: "/compte", search: { onglet: t }, replace: true })} />
      {onglet === "profil" && <ProfileTab />}
      {onglet === "verification" && <VerificationTab />}
      {onglet === "annonces" && <ListingsTab />}
      {onglet === "projets" && <ProjectsTab />}
      {onglet === "favoris" && <FavoritesTab />}
    </Page>
  );
}

/* ---------------- Profil ---------------- */
function ProfileTab() {
  const { user, account, refreshAccount } = useAuth();
  const priv = account?.priv;
  const [f, setF] = useState({ first_name: "", last_name: "", phone: "", whatsapp: "", show_whatsapp: false, city: "Douala", country: "Cameroun" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  useEffect(() => {
    if (!priv) return;
    setF({ first_name: priv.first_name, last_name: priv.last_name, phone: priv.phone, whatsapp: priv.whatsapp, show_whatsapp: priv.show_whatsapp, city: account?.profile?.city || "Douala", country: account?.profile?.country || "Cameroun" });
  }, [priv, account?.profile?.city, account?.profile?.country]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const a = await supabase.from("profile_private").update({ first_name: f.first_name.trim(), last_name: f.last_name.trim(), phone: f.phone.trim(), whatsapp: f.whatsapp.trim(), show_whatsapp: f.show_whatsapp }).eq("user_id", user.id);
    const b = a.error ? a : await supabase.from("profiles").update({ city: f.city, country: f.country }).eq("id", user.id);
    setBusy(false);
    if (b.error) { toast.error(errorMessage(b.error)); return; }
    toast.success("Profil enregistré");
    await refreshAccount();
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_280px]">
      <form onSubmit={save} className="grid gap-4 rounded-xl border bg-card p-4 shadow-card md:p-6">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prénom" htmlFor="fn"><Input id="fn" required maxLength={60} value={f.first_name} onChange={(e) => set("first_name", e.target.value)} /></Field>
          <Field label="Nom" htmlFor="ln"><Input id="ln" required maxLength={60} value={f.last_name} onChange={(e) => set("last_name", e.target.value)} /></Field>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">Nom affiché publiquement : « {account?.profile?.display_name} » (prénom et initiale du nom).</p>
        <Field label="Téléphone (privé)" htmlFor="ph"><Input id="ph" type="tel" maxLength={30} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ville" htmlFor="ci"><select id="ci" className={selectClass} value={f.city} onChange={(e) => set("city", e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Pays" htmlFor="co"><select id="co" className={selectClass} value={f.country} onChange={(e) => set("country", e.target.value)}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <Field label="Numéro WhatsApp" htmlFor="wa" hint="Avec l'indicatif, ex. 237 6XX XX XX XX"><Input id="wa" type="tel" maxLength={30} value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.show_whatsapp} onChange={(e) => set("show_whatsapp", e.target.checked)} />Afficher mon WhatsApp sur mes annonces et aux investisseurs vérifiés</label>
        <Button type="submit" className="w-fit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</Button>
      </form>
      <div className="grid h-fit gap-3 rounded-xl border bg-card p-4 text-sm shadow-card">
        <p><span className="text-muted-foreground">E-mail :</span> {user?.email}</p>
        <p><span className="text-muted-foreground">Membre depuis :</span> {formatDate(account?.profile?.created_at)}</p>
        <p><span className="text-muted-foreground">Rôles :</span> {account?.roles.map((r) => ROLE_LABELS[r]).join(", ")}</p>
        <p><span className="text-muted-foreground">Consentement :</span> {account?.priv?.consent_at ? `donné le ${formatDate(account.priv.consent_at)}` : "—"}</p>
        <Button asChild variant="outline" size="sm"><Link to="/reinitialiser-mot-de-passe">Changer mon mot de passe</Link></Button>
      </div>
    </div>
  );
}

/* ---------------- Rôles et vérification ---------------- */
const REQUESTABLE: { role: AppRole; text: string }[] = [
  { role: "vendeur", text: "Publier des annonces de biens ou de services." },
  { role: "porteur_projet", text: "Présenter un projet et son business plan pour lever des fonds." },
  { role: "investisseur", text: "Consulter les dossiers complets et contacter les porteurs." },
];

function VerificationTab() {
  const { account, hasRole, refreshAccount } = useAuth();
  const act = useAction();
  async function toggle(role: AppRole, on: boolean) {
    const ok = await act(() => (on ? supabase.rpc("request_role", { _role: role }) : supabase.rpc("drop_role", { _role: role })), on ? `Rôle « ${ROLE_LABELS[role]} » activé` : `Rôle « ${ROLE_LABELS[role]} » retiré`, []);
    if (ok) await refreshAccount();
  }
  const kyc = account?.kyc;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="grid h-fit gap-3 rounded-xl border bg-card p-4 shadow-card md:p-6">
        <h2 className="text-lg font-bold">Mes rôles</h2>
        <p className="text-sm text-muted-foreground">Tout compte est « Client » : consulter, enregistrer des favoris, contacter un vendeur. Activez les autres rôles selon vos besoins.</p>
        {REQUESTABLE.map(({ role, text }) => {
          const on = hasRole(role);
          return (
            <div key={role} className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div><p className="font-semibold">{ROLE_LABELS[role]}</p><p className="text-sm text-muted-foreground">{text}</p></div>
              <Button size="sm" variant={on ? "outline" : "default"} onClick={() => toggle(role, !on)}>{on ? "Désactiver" : "Activer"}</Button>
            </div>
          );
        })}
        {hasRole("admin") && <Notice>Vous êtes administrateur. <Link to="/admin" className="font-medium underline">Ouvrir l'administration</Link></Notice>}
      </section>
      <section className="grid h-fit gap-3 rounded-xl border bg-card p-4 shadow-card md:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Vérification d'identité</h2>
          <StatusPill tone={kyc?.status === "valide" ? "ok" : kyc?.status === "rejete" ? "bad" : kyc?.status === "non_soumis" ? "neutral" : "warn"}>{KYC_LABELS[kyc?.status ?? "non_soumis"]}</StatusPill>
        </div>
        <p className="text-sm text-muted-foreground">Une seule fois par compte. Elle est exigée pour publier une annonce, soumettre un projet ou consulter les dossiers en tant qu'investisseur. Délai cible : 48 heures ouvrées.</p>
        {kyc?.reason && (kyc.status === "rejete" || kyc.status === "a_completer") && <Notice tone="warn">Message de l'équipe : {kyc.reason}</Notice>}
        {kyc?.status === "valide" && <Notice><BadgeCheck className="mr-1 inline size-4" />Votre identité est vérifiée{kyc.reviewed_at ? ` depuis le ${formatDate(kyc.reviewed_at)}` : ""}.</Notice>}
        {kyc?.status === "en_attente" && <Notice>Dossier envoyé le {formatDate(kyc.submitted_at)}. Vous serez fixé dès qu'un administrateur l'aura examiné.</Notice>}
        {(!kyc || ["non_soumis", "rejete", "a_completer"].includes(kyc.status)) && <KycForm onDone={refreshAccount} />}
      </section>
    </div>
  );
}

function KycForm({ onDone }: { onDone: () => Promise<void> }) {
  const { user } = useAuth();
  const [docType, setDocType] = useState<"cni" | "passeport">("cni");
  const [files, setFiles] = useState<{ front?: File; back?: File; plan?: File; selfie?: File }>({});
  const [busy, setBusy] = useState(false);
  const pick = (k: keyof typeof files) => (e: React.ChangeEvent<HTMLInputElement>) => setFiles((p) => ({ ...p, [k]: e.target.files?.[0] }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!files.front || !files.plan || !files.selfie || (docType === "cni" && !files.back)) { toast.error("Toutes les pièces demandées sont obligatoires."); return; }
    setBusy(true);
    try {
      const up = (label: string, f: File) => uploadPrivateFile("kyc-documents", user.id, label, f);
      const front = await up("piece-recto", files.front);
      const back = docType === "cni" && files.back ? await up("piece-verso", files.back) : null;
      const plan = await up("plan-localisation", files.plan);
      const selfie = await up("selfie", files.selfie);
      const args = { _doc_type: docType, _front: front, _back: back, _plan: plan, _selfie: selfie } as unknown as { _doc_type: string; _front: string; _back: string; _plan: string; _selfie: string };
      const { error } = await supabase.rpc("submit_kyc", args);
      if (error) throw error;
      toast.success("Dossier envoyé. Vous serez notifié après examen.");
      await onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const fileInput = (id: string, label: string, k: keyof typeof files, hint: string, capture?: "user") => (
    <Field label={label} htmlFor={id} hint={hint}>
      <label htmlFor={id} className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm hover:bg-accent">
        <FileUp className="size-4 shrink-0" /><span className="truncate">{files[k]?.name ?? "Choisir un fichier"}</span>
      </label>
      <input id={id} type="file" accept="image/*,application/pdf" capture={capture} className="sr-only" onChange={pick(k)} />
    </Field>
  );

  return (
    <form onSubmit={submit} className="grid gap-3">
      <Field label="Pièce d'identité" htmlFor="dt">
        <select id="dt" className={selectClass} value={docType} onChange={(e) => setDocType(e.target.value as "cni" | "passeport")}>
          <option value="cni">Carte nationale d'identité</option><option value="passeport">Passeport</option>
        </select>
      </Field>
      {fileInput("kf", docType === "cni" ? "CNI — recto" : "Passeport — page d'identité", "front", "Photo nette, les quatre coins visibles.")}
      {docType === "cni" && fileInput("kb", "CNI — verso", "back", "Photo nette du verso.")}
      {fileInput("kp", "Plan de localisation", "plan", "Croquis ou capture de carte de votre domicile ou local.")}
      {fileInput("ks", "Selfie", "selfie", "Prenez-vous en photo de face, visage bien éclairé.", "user")}
      <p className="text-xs text-muted-foreground">Vos pièces sont stockées dans un espace privé, visibles seulement par vous et par les vérificateurs ; chaque consultation est journalisée. <Link to="/confidentialite" className="underline">En savoir plus</Link></p>
      <Button type="submit" className="w-fit" disabled={busy}>{busy ? "Envoi en cours…" : "Envoyer mon dossier"}</Button>
    </form>
  );
}

/* ---------------- Mes annonces ---------------- */
const STATE_LABEL = { active: "Active", suspendue: "Suspendue", expiree: "Expirée", vendue: "Vendue" } as const;
const STATE_TONE = { active: "ok", suspendue: "warn", expiree: "bad", vendue: "neutral" } as const;

function ListingsTab() {
  const { user, canAct } = useAuth();
  const q = useQuery(myListingsQuery(user!.id));
  const act = useAction();
  const keys = ["my-listings", "listings", "home"];
  if (q.isLoading) return <Loading />;
  const items = q.data ?? [];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{items.length} annonce(s) · {items.reduce((s, l) => s + l.views_count, 0)} vues · {items.reduce((s, l) => s + l.contacts_count, 0)} contacts</p>
        <Button asChild size="sm"><Link to="/publier"><Plus />Nouvelle annonce</Link></Button>
      </div>
      {!canAct("vendeur") && <Notice tone="warn">Pour publier, activez le rôle Vendeur et faites vérifier votre identité (onglet « Rôles et vérification »).</Notice>}
      {items.length === 0 ? <EmptyState title="Vous n'avez pas encore d'annonce" /> : (
        <ul className="grid gap-3">
          {items.map((l) => {
            const st = listingState(l);
            return (
              <li key={l.id} className="flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-card sm:flex-row sm:items-center">
                <img src={mediaUrl(l.photos[0])} alt="" className="h-20 w-28 shrink-0 rounded-lg border object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to="/annonces/$id" params={{ id: l.id }} className="truncate font-semibold hover:underline">{l.title}</Link>
                    <StatusPill tone={STATE_TONE[st]}>{STATE_LABEL[st]}</StatusPill>
                    {l.moderation_hidden && <StatusPill tone="bad">Masquée par la modération</StatusPill>}
                  </div>
                  <p className="text-sm text-primary">{priceLabel(l.price, l.price_mode)}</p>
                  <p className="flex items-center gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Eye className="size-3.5" />{l.views_count}</span><span className="flex items-center gap-1"><MessageCircle className="size-3.5" />{l.contacts_count}</span><span>expire le {formatDate(l.expires_at)}</span></p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button asChild size="sm" variant="outline"><Link to="/publier" search={{ id: l.id }}><Pencil />Modifier</Link></Button>
                  {(st === "expiree" || st === "suspendue") && <Button size="sm" variant="outline" onClick={() => act(() => supabase.rpc("renew_listing", { _id: l.id }), "Annonce remise en ligne pour 60 jours", keys)}><RefreshCw />Remettre en ligne</Button>}
                  {st === "active" && <Button size="sm" variant="outline" onClick={() => act(() => supabase.from("listings").update({ status: "suspendue" }).eq("id", l.id), "Annonce suspendue", keys)}>Suspendre</Button>}
                  {st !== "vendue" && <Button size="sm" variant="outline" onClick={() => act(() => supabase.from("listings").update({ status: "vendue" }).eq("id", l.id), "Annonce marquée comme vendue", keys)}>Vendu</Button>}
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (confirm("Supprimer définitivement cette annonce ?")) void act(() => supabase.from("listings").delete().eq("id", l.id), "Annonce supprimée", keys); }}><Trash2 />Supprimer</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Mes projets ---------------- */
function ProjectsTab() {
  const { user, hasRole } = useAuth();
  const q = useQuery(myProjectsQuery(user!.id));
  const act = useAction();
  if (q.isLoading) return <Loading />;
  const items = q.data ?? [];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{items.length} projet(s)</p>
        <Button asChild size="sm"><Link to="/soumettre-projet"><Plus />Nouveau projet</Link></Button>
      </div>
      {!hasRole("porteur_projet") && <Notice tone="warn">Pour présenter un projet, activez le rôle Porteur de projet (onglet « Rôles et vérification »).</Notice>}
      {items.length === 0 ? <EmptyState title="Vous n'avez pas encore de projet" /> : (
        <ul className="grid gap-3">
          {items.map((p) => {
            const follows = Array.isArray(p.follows) ? (p.follows[0] as { count?: number } | undefined)?.count ?? 0 : 0;
            return (
              <li key={p.id} className="grid gap-3 rounded-xl border bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to="/projets/$id" params={{ id: p.id }} className="font-semibold hover:underline">{p.name}</Link>
                  <StatusPill tone={p.status === "publie" ? "ok" : p.status === "rejete" ? "bad" : p.status === "cloture" ? "neutral" : "warn"}>{PROJECT_STATUS_LABELS[p.status]}</StatusPill>
                  <span className="text-sm text-primary">{formatFCFA(p.amount_sought)}</span>
                </div>
                {p.status_reason && (p.status === "a_completer" || p.status === "rejete") && <Notice tone="warn">Message de l'administrateur : {p.status_reason}</Notice>}
                <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div><dt className="text-xs text-muted-foreground">Vues</dt><dd className="font-semibold">{p.views_count}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Business plan téléchargé</dt><dd className="font-semibold">{p.downloads_count}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Investisseurs qui suivent</dt><dd className="font-semibold">{follows}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Contacts</dt><dd className="font-semibold">{p.contacts_count}</dd></div>
                </dl>
                <div className="flex flex-wrap gap-1.5">
                  {p.status !== "cloture" && <Button asChild size="sm" variant="outline"><Link to="/soumettre-projet" search={{ id: p.id }}><Pencil />Modifier</Link></Button>}
                  <Button asChild size="sm" variant="outline"><Link to="/messagerie"><MessageCircle />Messages</Link></Button>
                  {p.status === "publie" && <Button size="sm" variant="outline" onClick={() => { if (confirm("Clôturer ce projet ? Il ne sera plus visible.")) void act(() => supabase.rpc("close_project", { _project_id: p.id }), "Projet clôturé", ["my-projects", "projects", "home"]); }}>Clôturer (financement trouvé ou abandon)</Button>}
                  {p.status === "brouillon" && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (confirm("Supprimer ce brouillon ?")) void act(() => supabase.from("projects").delete().eq("id", p.id), "Brouillon supprimé", ["my-projects"]); }}><Trash2 />Supprimer</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Favoris ---------------- */
function FavoritesTab() {
  const { user } = useAuth();
  const q = useQuery(favoritesQuery(user!.id));
  if (q.isLoading) return <Loading />;
  const d = q.data ?? { listings: [], projects: [] };
  return (
    <div className="grid gap-8">
      <section>
        <h2 className="mb-3 text-lg font-bold">Annonces favorites</h2>
        {d.listings.length === 0 ? <EmptyState title="Aucun favori">Touchez « Ajouter aux favoris » sur une annonce.</EmptyState> : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{d.listings.map((l) => <ListingCard key={l.id} item={l} />)}</div>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">Projets suivis</h2>
        {d.projects.length === 0 ? <EmptyState title="Aucun projet suivi" /> : (
          <div className="grid gap-4 md:grid-cols-2">{d.projects.map((p) => <ProjectCard key={p.id} item={p} />)}</div>
        )}
      </section>
    </div>
  );
}
