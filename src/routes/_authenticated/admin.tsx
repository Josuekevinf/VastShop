import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Eye, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Loading, Notice, Page, PageTitle, StatusPill, TabNav } from "@/components/site";
import { useAuth } from "@/hooks/use-auth";
import { useAction } from "@/hooks/use-action";
import { ageLabel, errorMessage, formatDate, formatFCFA, KYC_LABELS, PROJECT_STATUS_LABELS, ROLE_LABELS, STAGE_LABELS } from "@/lib/format";
import { signedLink } from "@/lib/upload";

const TABS = [
  { id: "tableau", label: "Tableau de bord" },
  { id: "identites", label: "Identités" },
  { id: "projets", label: "Projets" },
  { id: "signalements", label: "Signalements" },
  { id: "utilisateurs", label: "Utilisateurs" },
  { id: "categories", label: "Catégories et secteurs" },
  { id: "journal", label: "Journal d'audit" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (s: Record<string, unknown>): { onglet?: Tab } => {
    const t = TABS.find((x) => x.id === s["onglet"]);
    return t ? { onglet: t.id } : {};
  },
  head: () => ({ meta: [{ title: "Administration — VastShop" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { onglet = "tableau" } = Route.useSearch();
  const navigate = useNavigate();
  const { account, accountLoading, hasRole } = useAuth();
  if (accountLoading || !account) return <Page><Loading /></Page>;
  if (!hasRole("admin")) return <Page><EmptyState title="Accès réservé aux administrateurs" /></Page>;
  return (
    <Page>
      <PageTitle title="Administration" subtitle="Validation des identités et des projets, modération, statistiques." />
      <TabNav items={TABS} current={onglet} onSelect={(t) => navigate({ to: "/admin", search: { onglet: t }, replace: true })} />
      {onglet === "tableau" && <StatsTab />}
      {onglet === "identites" && <KycTab />}
      {onglet === "projets" && <ProjectsTab />}
      {onglet === "signalements" && <ReportsTab />}
      {onglet === "utilisateurs" && <UsersTab />}
      {onglet === "categories" && <CategoriesTab />}
      {onglet === "journal" && <AuditTab />}
    </Page>
  );
}

/** Asks for a reason before a decision that needs one (rejection, request for more). */
function useReasonDialog() {
  const [state, setState] = useState<{ title: string; resolve: (v: string | null) => void } | null>(null);
  const [text, setText] = useState("");
  const ask = (title: string) => new Promise<string | null>((resolve) => { setText(""); setState({ title, resolve }); });
  const close = (v: string | null) => { state?.resolve(v); setState(null); };
  const dialog = (
    <Dialog open={!!state} onOpenChange={(o) => { if (!o) close(null); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{state?.title}</DialogTitle><DialogDescription>Ce message sera visible par l'utilisateur.</DialogDescription></DialogHeader>
        <Textarea rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Motif ou complément demandé" />
        <DialogFooter>
          <Button variant="outline" onClick={() => close(null)}>Annuler</Button>
          <Button disabled={!text.trim()} onClick={() => close(text.trim())}>Confirmer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
  return { ask, dialog };
}

/* ---------------- Statistiques ---------------- */
type Stats = Record<string, number | Record<string, number>>;
function StatsTab() {
  const q = useQuery({ queryKey: ["admin-stats"], queryFn: async () => { const { data, error } = await supabase.rpc("admin_stats"); if (error) throw error; return data as Stats; } });
  if (q.isLoading) return <Loading />;
  if (q.error) return <Notice tone="warn">{errorMessage(q.error)}</Notice>;
  const s = q.data ?? {};
  const n = (k: string) => (typeof s[k] === "number" ? (s[k] as number) : 0);
  const tiles: [string, number, string?][] = [
    ["Inscriptions", n("inscriptions"), `dont ${n("inscriptions_30j")} sur 30 jours`],
    ["Comptes vérifiés", n("comptes_verifies")],
    ["Identités en attente", n("identites_en_attente")],
    ["Projets en validation", n("projets_en_validation")],
    ["Annonces actives", n("annonces_actives"), `${n("annonces_total")} au total`],
    ["Projets publiés", n("projets_publies"), `${n("projets_total")} au total`],
    ["Conversations ouvertes", n("contacts")],
    ["Signalements ouverts", n("signalements_ouverts"), `${n("signalements_total")} au total`],
  ];
  const byRole = (s["verifies_par_role"] ?? {}) as Record<string, number>;
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="rounded-xl border bg-card p-4 shadow-card">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-display text-2xl font-bold">{value.toLocaleString("fr-FR")}</p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
        ))}
      </div>
      <div className="rounded-xl border bg-card p-4 shadow-card">
        <p className="mb-2 text-sm font-semibold">Comptes vérifiés par rôle</p>
        <div className="flex flex-wrap gap-2">{Object.entries(byRole).map(([r, v]) => <StatusPill key={r}>{ROLE_LABELS[r as keyof typeof ROLE_LABELS] ?? r} : {v}</StatusPill>)}</div>
      </div>
    </div>
  );
}

/* ---------------- Identités ---------------- */
function KycTab() {
  const act = useAction();
  const { ask, dialog } = useReasonDialog();
  const [status, setStatus] = useState<"en_attente" | "a_completer" | "rejete" | "valide">("en_attente");
  const [docs, setDocs] = useState<{ userId: string; links: [string, string][] } | null>(null);
  const q = useQuery({
    queryKey: ["admin-kyc", status],
    queryFn: async () => {
      const { data, error } = await supabase.from("identity_verifications")
        .select("user_id,status,doc_type,submitted_at,reviewed_at,reason,profile:profiles!identity_verifications_user_id_fkey(display_name,city,priv:profile_private(first_name,last_name,phone))")
        .eq("status", status).order("submitted_at", { ascending: true, nullsFirst: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });

  async function open(userId: string) {
    try {
      const { data, error } = await supabase.rpc("admin_open_kyc", { _user_id: userId });
      if (error) throw error;
      const d = data as Record<string, string | null>;
      const pairs: [string, string | null | undefined][] = [["Pièce — recto", d["front"]], ["Pièce — verso", d["back"]], ["Plan de localisation", d["plan"]], ["Selfie", d["selfie"]]];
      const links: [string, string][] = [];
      for (const [label, path] of pairs) if (path) links.push([label, await signedLink("kyc-documents", path)]);
      setDocs({ userId, links });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function decide(userId: string, decision: "valide" | "rejete" | "a_completer") {
    let reason: string | null = null;
    if (decision !== "valide") {
      reason = await ask(decision === "rejete" ? "Motif du rejet" : "Complément à demander");
      if (!reason) return;
    }
    const args = { _user_id: userId, _decision: decision, _reason: reason } as unknown as { _user_id: string; _decision: "valide"; _reason: string };
    const ok = await act(() => supabase.rpc("admin_review_kyc", args), decision === "valide" ? "Identité validée" : "Décision enregistrée", ["admin-kyc", "admin-stats"]);
    if (ok && docs?.userId === userId) setDocs(null);
  }

  return (
    <div className="grid gap-4">
      {dialog}
      <div className="flex flex-wrap gap-2">
        {(["en_attente", "a_completer", "rejete", "valide"] as const).map((s) => <Button key={s} size="sm" variant={s === status ? "default" : "outline"} onClick={() => setStatus(s)}>{KYC_LABELS[s]}</Button>)}
      </div>
      <Notice>Chaque ouverture des pièces est inscrite au journal d'audit. Les liens expirent au bout de 10 minutes.</Notice>
      {q.isLoading ? <Loading /> : !q.data?.length ? <EmptyState title="Aucun dossier" /> : (
        <ul className="grid gap-3">
          {q.data.map((k) => {
            const pv = k.profile?.priv;
            const priv = Array.isArray(pv) ? pv[0] : pv;
            return (
              <li key={k.user_id} className="grid gap-3 rounded-xl border bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{priv ? `${priv.first_name} ${priv.last_name}` : k.profile?.display_name}</span>
                  <span className="text-sm text-muted-foreground">{k.profile?.city} · {priv?.phone} · {k.doc_type === "cni" ? "CNI" : "Passeport"}</span>
                  {k.submitted_at && <StatusPill tone="warn">envoyé il y a {ageLabel(k.submitted_at)}</StatusPill>}
                </div>
                {k.reason && <p className="text-sm text-muted-foreground">Dernier message : {k.reason}</p>}
                {docs?.userId === k.user_id && (
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {docs.links.map(([label, url]) => (
                      <a key={label} href={url} target="_blank" rel="noreferrer" className="grid gap-1 rounded-lg border p-2 text-xs hover:bg-accent">
                        <img src={url} alt={label} className="aspect-[4/3] w-full rounded object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                        {label} (ouvrir)
                      </a>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => open(k.user_id)}><Eye />Voir les pièces</Button>
                  {k.status !== "valide" && <Button size="sm" onClick={() => decide(k.user_id, "valide")}>Valider</Button>}
                  <Button size="sm" variant="outline" onClick={() => decide(k.user_id, "a_completer")}>Demander un complément</Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => decide(k.user_id, "rejete")}>Rejeter</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Projets ---------------- */
function ProjectsTab() {
  const act = useAction();
  const { ask, dialog } = useReasonDialog();
  const [status, setStatus] = useState<"en_validation" | "publie" | "a_completer" | "rejete">("en_validation");
  const q = useQuery({
    queryKey: ["admin-projects", status],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects")
        .select("id,name,city,stage,amount_sought,submitted_at,status_reason,moderation_hidden,sector:sectors(name),owner:profiles!projects_owner_id_fkey(display_name,is_verified),details:project_details(business_plan_path)")
        .eq("status", status).order("submitted_at", { ascending: true, nullsFirst: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
  const keys = ["admin-projects", "admin-stats", "projects", "home"];

  async function decide(id: string, decision: "publie" | "rejete" | "a_completer") {
    let reason: string | null = null;
    if (decision !== "publie") {
      reason = await ask(decision === "rejete" ? "Motif du rejet" : "Compléments demandés au porteur");
      if (!reason) return;
    }
    const args = { _project_id: id, _decision: decision, _reason: reason } as unknown as { _project_id: string; _decision: "publie"; _reason: string };
    await act(() => supabase.rpc("admin_review_project", args), decision === "publie" ? "Projet publié" : "Décision enregistrée", keys);
  }

  async function openPlan(id: string) {
    try {
      const { data, error } = await supabase.rpc("request_plan_download", { _project_id: id });
      if (error || !data) throw error ?? new Error("Aucun business plan");
      window.open(await signedLink("business-plans", data), "_blank", "noopener");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="grid gap-4">
      {dialog}
      <div className="flex flex-wrap gap-2">
        {(["en_validation", "a_completer", "publie", "rejete"] as const).map((s) => <Button key={s} size="sm" variant={s === status ? "default" : "outline"} onClick={() => setStatus(s)}>{PROJECT_STATUS_LABELS[s]}</Button>)}
      </div>
      <Notice>Critères : identité du porteur vérifiée, rubriques remplies, business plan lisible et cohérent avec le montant, aucune promesse de rendement garanti, aucune activité illégale.</Notice>
      {q.isLoading ? <Loading /> : !q.data?.length ? <EmptyState title="Aucun projet" /> : (
        <ul className="grid gap-3">
          {q.data.map((p) => {
            const d = Array.isArray(p.details) ? p.details[0] : p.details;
            return (
              <li key={p.id} className="grid gap-2 rounded-xl border bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to="/projets/$id" params={{ id: p.id }} className="font-semibold hover:underline" target="_blank">{p.name}</Link>
                  <span className="text-sm text-muted-foreground">{p.sector?.name} · {p.city} · {STAGE_LABELS[p.stage]} · {formatFCFA(p.amount_sought)}</span>
                </div>
                <p className="text-sm">Porteur : {p.owner?.display_name} {p.owner?.is_verified ? <StatusPill tone="ok">identité vérifiée</StatusPill> : <StatusPill tone="bad">identité non vérifiée</StatusPill>}</p>
                {p.submitted_at && <p className="text-xs text-muted-foreground">Soumis il y a {ageLabel(p.submitted_at)}</p>}
                {p.status_reason && <p className="text-xs text-muted-foreground">Dernier message : {p.status_reason}</p>}
                <div className="flex flex-wrap gap-1.5">
                  <Button asChild size="sm" variant="outline"><Link to="/projets/$id" params={{ id: p.id }}><Eye />Voir la fiche</Link></Button>
                  {d?.business_plan_path && <Button size="sm" variant="outline" onClick={() => openPlan(p.id)}>Business plan</Button>}
                  {status !== "publie" && <Button size="sm" onClick={() => decide(p.id, "publie")}>Publier</Button>}
                  <Button size="sm" variant="outline" onClick={() => decide(p.id, "a_completer")}>Demander un complément</Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => decide(p.id, "rejete")}>Rejeter</Button>
                  {status === "publie" && <Button size="sm" variant="ghost" onClick={() => act(() => supabase.from("projects").update({ moderation_hidden: !p.moderation_hidden }).eq("id", p.id), p.moderation_hidden ? "Projet réaffiché" : "Projet masqué", keys)}>{p.moderation_hidden ? "Réafficher" : "Masquer"}</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Signalements ---------------- */
function ReportsTab() {
  const act = useAction();
  const [status, setStatus] = useState<"ouvert" | "traite" | "rejete">("ouvert");
  const q = useQuery({
    queryKey: ["admin-reports", status],
    queryFn: async () => {
      const { data, error } = await supabase.from("reports").select("*,reporter:profiles!reports_reporter_id_fkey(display_name)").eq("status", status).order("created_at", { ascending: true }).limit(100);
      if (error) throw error;
      return data;
    },
  });
  const keys = ["admin-reports", "admin-stats", "listings", "projects", "home"];

  async function hide(type: string, id: string) {
    const table = type === "annonce" ? "listings" : type === "projet" ? "projects" : null;
    if (!table) return;
    await act(() => supabase.from(table).update({ moderation_hidden: true }).eq("id", id), "Contenu masqué", keys);
  }
  async function close(id: string, st: "traite" | "rejete") {
    const note = prompt("Note interne (facultative)") ?? "";
    await act(() => supabase.from("reports").update({ status: st, admin_note: note || null, resolved_at: new Date().toISOString() }).eq("id", id), "Signalement clos", keys);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {(["ouvert", "traite", "rejete"] as const).map((s) => <Button key={s} size="sm" variant={s === status ? "default" : "outline"} onClick={() => setStatus(s)}>{s === "ouvert" ? "Ouverts" : s === "traite" ? "Traités" : "Rejetés"}</Button>)}
      </div>
      {q.isLoading ? <Loading /> : !q.data?.length ? <EmptyState title="Aucun signalement" /> : (
        <ul className="grid gap-3">
          {q.data.map((r) => (
            <li key={r.id} className="grid gap-2 rounded-xl border bg-card p-4 shadow-card">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldAlert className="size-4 text-destructive" />
                <span className="font-semibold">{r.reason}</span>
                <StatusPill>{r.target_type}</StatusPill>
                <span className="text-xs text-muted-foreground">par {r.reporter?.display_name} · il y a {ageLabel(r.created_at)}</span>
              </div>
              {r.details && <p className="text-sm">{r.details}</p>}
              {r.admin_note && <p className="text-xs text-muted-foreground">Note : {r.admin_note}</p>}
              <div className="flex flex-wrap gap-1.5">
                {r.target_type === "annonce" && <Button asChild size="sm" variant="outline"><Link to="/annonces/$id" params={{ id: r.target_id }}>Voir l'annonce</Link></Button>}
                {r.target_type === "projet" && <Button asChild size="sm" variant="outline"><Link to="/projets/$id" params={{ id: r.target_id }}>Voir le projet</Link></Button>}
                {r.target_type === "conversation" && <ConversationPeek id={r.target_id} />}
                {(r.target_type === "annonce" || r.target_type === "projet") && status === "ouvert" && <Button size="sm" variant="outline" className="text-destructive" onClick={() => hide(r.target_type, r.target_id)}>Masquer le contenu</Button>}
                {status === "ouvert" && <Button size="sm" onClick={() => close(r.id, "traite")}>Marquer comme traité</Button>}
                {status === "ouvert" && <Button size="sm" variant="ghost" onClick={() => close(r.id, "rejete")}>Rejeter</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ConversationPeek({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ["admin-conv", id],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("id,body,created_at,sender:profiles!messages_sender_id_fkey(display_name)").eq("conversation_id", id).order("created_at").limit(200);
      if (error) throw error;
      return data;
    },
  });
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Lire la conversation</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Conversation signalée</DialogTitle></DialogHeader>
          {q.isLoading ? <Loading /> : q.data?.map((m) => <p key={m.id} className="text-sm"><strong>{m.sender?.display_name}</strong> ({formatDate(m.created_at)}) : {m.body}</p>)}
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ---------------- Utilisateurs ---------------- */
function UsersTab() {
  const act = useAction();
  const [term, setTerm] = useState("");
  const q = useQuery({
    queryKey: ["admin-users", term],
    queryFn: async () => {
      let r = supabase.from("profiles").select("id,display_name,city,is_verified,is_suspended,is_banned,is_demo,created_at").order("created_at", { ascending: false }).limit(50);
      const t = term.replace(/[%,()*\\]/g, " ").trim();
      if (t) r = r.ilike("display_name", `%${t}%`);
      const { data, error } = await r;
      if (error) throw error;
      const ids = data.map((u) => u.id);
      const roles = ids.length ? (await supabase.from("user_roles").select("user_id,role").in("user_id", ids)).data ?? [] : [];
      return data.map((u) => ({ ...u, roles: roles.filter((x) => x.user_id === u.id) }));
    },
  });
  const setStatus = (id: string, suspended: boolean, banned: boolean, msg: string) =>
    act(() => supabase.rpc("admin_set_user_status", { _user_id: id, _suspended: suspended, _banned: banned }), msg, ["admin-users", "listings", "projects", "home"]);
  return (
    <div className="grid gap-4">
      <Input placeholder="Rechercher par nom affiché" value={term} onChange={(e) => setTerm(e.target.value)} className="max-w-sm" />
      {q.isLoading ? <Loading /> : !q.data?.length ? <EmptyState title="Aucun utilisateur" /> : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground"><tr><th className="p-3">Nom</th><th className="p-3">Ville</th><th className="p-3">Rôles</th><th className="p-3">Statut</th><th className="p-3">Inscrit le</th><th className="p-3" /></tr></thead>
            <tbody>
              {q.data.map((u) => (
                <tr key={u.id} className="border-b last:border-0">
                  <td className="p-3 font-medium">{u.display_name}{u.is_demo && <span className="ml-1 text-xs text-muted-foreground">(démo)</span>}</td>
                  <td className="p-3">{u.city}</td>
                  <td className="p-3 text-xs">{u.roles.map((r) => ROLE_LABELS[r.role]).join(", ")}</td>
                  <td className="p-3">{u.is_banned ? <StatusPill tone="bad">Banni</StatusPill> : u.is_suspended ? <StatusPill tone="warn">Suspendu</StatusPill> : u.is_verified ? <StatusPill tone="ok">Vérifié</StatusPill> : <StatusPill>Non vérifié</StatusPill>}</td>
                  <td className="p-3 text-xs">{formatDate(u.created_at)}</td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      {u.is_suspended || u.is_banned ? (
                        <Button size="sm" variant="outline" onClick={() => setStatus(u.id, false, false, "Compte réactivé")}>Réactiver</Button>
                      ) : (
                        <>
                          <Button size="sm" variant="outline" onClick={() => setStatus(u.id, true, false, "Compte suspendu")}>Suspendre</Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (confirm("Bannir ce compte ? Ses annonces et projets seront masqués.")) void setStatus(u.id, false, true, "Compte banni"); }}>Bannir</Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ---------------- Catégories et secteurs ---------------- */
function CategoriesTab() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <RefList table="categories" title="Catégories d'annonces" />
      <RefList table="sectors" title="Secteurs de projets" />
    </div>
  );
}

function RefList({ table, title }: { table: "categories" | "sectors"; title: string }) {
  const act = useAction();
  const [name, setName] = useState("");
  const q = useQuery({ queryKey: [table, "admin"], queryFn: async () => { const { data, error } = await supabase.from(table).select("*").order("sort_order").order("name"); if (error) throw error; return data; } });
  const keys = [table];
  return (
    <section className="grid h-fit gap-3 rounded-xl border bg-card p-4 shadow-card">
      <h2 className="font-bold">{title}</h2>
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const n = name.trim(); if (!n) return; if (await act(() => supabase.from(table).insert({ name: n, sort_order: (q.data?.length ?? 0) + 1 }), "Ajouté", keys)) setName(""); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouveau nom" maxLength={80} />
        <Button type="submit">Ajouter</Button>
      </form>
      {q.isLoading ? <Loading /> : (
        <ul className="divide-y text-sm">
          {q.data?.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 py-2">
              <span className={c.is_active ? "" : "text-muted-foreground line-through"}>{c.name}</span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => { const n = prompt("Nouveau nom", c.name); if (n?.trim()) void act(() => supabase.from(table).update({ name: n.trim() }).eq("id", c.id), "Renommé", keys); }}>Renommer</Button>
                <Button size="sm" variant="ghost" onClick={() => act(() => supabase.from(table).update({ is_active: !c.is_active }).eq("id", c.id), c.is_active ? "Désactivé" : "Réactivé", keys)}>{c.is_active ? "Désactiver" : "Réactiver"}</Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Journal d'audit ---------------- */
function AuditTab() {
  const q = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase.from("kyc_audit_log").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      const ids = [...new Set(data.flatMap((r) => [r.admin_id, r.user_id]))];
      const names = ids.length ? (await supabase.from("profiles").select("id,display_name").in("id", ids)).data ?? [] : [];
      const name = (id: string) => names.find((n) => n.id === id)?.display_name ?? id.slice(0, 8);
      return data.map((r) => ({ ...r, admin: name(r.admin_id), user: name(r.user_id) }));
    },
  });
  if (q.isLoading) return <Loading />;
  if (!q.data?.length) return <EmptyState title="Journal vide" />;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs text-muted-foreground"><tr><th className="p-3">Date</th><th className="p-3">Administrateur</th><th className="p-3">Action</th><th className="p-3">Utilisateur concerné</th></tr></thead>
        <tbody>
          {q.data.map((r) => (
            <tr key={r.id} className="border-b last:border-0">
              <td className="p-3 text-xs">{new Date(r.created_at).toLocaleString("fr-FR")}</td>
              <td className="p-3">{r.admin}</td>
              <td className="p-3">{r.action === "consultation" ? "Consultation des pièces" : r.action.replace("decision:", "Décision : ")}</td>
              <td className="p-3">{r.user}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
