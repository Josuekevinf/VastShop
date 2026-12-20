import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Bell, BellOff, Download, FileText, Lock, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DemoBadge, EmptyState, Notice, Page, StatusPill, VerifiedBadge } from "@/components/site";
import { ReportDialog } from "@/components/report-dialog";
import { useContact } from "@/hooks/use-contact";
import { useAuth } from "@/hooks/use-auth";
import { useAction } from "@/hooks/use-action";
import { useRecordView } from "@/hooks/use-record-view";
import { isFollowingQuery, projectDetailsQuery } from "@/lib/account-queries";
import { projectQuery } from "@/lib/queries";
import { signedLink } from "@/lib/upload";
import { counterpartText, DISCLAIMER, errorMessage, formatDate, formatFCFA, mediaUrl, PROJECT_STATUS_LABELS, STAGE_LABELS, whatsappLink, whatsappShareLink } from "@/lib/format";

export const Route = createFileRoute("/projets/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(projectQuery(params.id)),
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: `${loaderData.name} — Projet à financer — VastShop` }, { name: "description", content: loaderData.summary.slice(0, 150) }]
      : [{ title: "Projet — VastShop" }],
  }),
  component: ProjectPage,
  errorComponent: () => <Page><EmptyState title="Impossible de charger ce projet" /></Page>,
  notFoundComponent: () => <Page><EmptyState title="Projet introuvable"><Link to="/projets" className="text-primary underline">Voir les projets</Link></EmptyState></Page>,
});

function ProjectPage() {
  const { id } = Route.useParams();
  const { data: p } = useSuspenseQuery(projectQuery(id));
  const { user, canAct, hasRole } = useAuth();
  const { contact, busy } = useContact();
  const act = useAction();
  useRecordView("projet", id);
  const mine = user?.id === p.owner_id;
  const admin = hasRole("admin");
  const investor = canAct("investisseur");
  const seesFile = !!user && (investor || mine || admin);
  const follow = useQuery({ ...isFollowingQuery(user?.id ?? "", id), enabled: !!user && !mine });
  const dossier = useQuery({ ...projectDetailsQuery(user?.id ?? "", id), enabled: seesFile });
  const wa = investor && !mine ? whatsappLink(p.owner?.whatsapp_public, `Bonjour, j'ai vu votre projet « ${p.name} » sur VastShop et j'aimerais en savoir plus.`) : null;
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  async function toggleFollow() {
    if (!user) return;
    await act(
      () => (follow.data
        ? supabase.from("project_follows").delete().eq("user_id", user.id).eq("project_id", id)
        : supabase.from("project_follows").insert({ user_id: user.id, project_id: id })),
      follow.data ? "Vous ne suivez plus ce projet" : "Projet suivi : il apparaît dans votre compte",
      ["favorites"],
    );
  }

  return (
    <Page className="max-w-3xl">
      {p.status !== "publie" && (
        <div className="mb-4"><Notice tone="warn">Ce projet n'est pas public. Statut : <StatusPill tone="warn">{PROJECT_STATUS_LABELS[p.status]}</StatusPill>{p.status_reason ? ` — ${p.status_reason}` : ""}</Notice></div>
      )}
      {p.image_url && <img src={mediaUrl(p.image_url)} alt={p.name} className="aspect-[16/9] w-full rounded-xl border object-cover" />}
      <p className="mt-4 text-sm text-muted-foreground">{p.sector?.name ?? "Secteur non précisé"} · {p.city} · {STAGE_LABELS[p.stage]}</p>
      <h1 className="mt-1 text-3xl font-bold">{p.name}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span>Porté par <strong>{p.owner?.display_name}</strong></span>
        {p.owner?.is_verified && <VerifiedBadge />}
        {p.owner?.is_demo && <DemoBadge />}
        {p.published_at && <span className="text-muted-foreground">· publié le {formatDate(p.published_at)}</span>}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border bg-card p-4">
        <div><dt className="text-xs text-muted-foreground">Montant recherché</dt><dd className="font-display text-xl font-bold text-primary">{formatFCFA(p.amount_sought)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{p.counterpart_type === "parts" ? "Parts proposées" : "Contrepartie"}</dt><dd className="font-semibold">{counterpartText(p.counterpart_type, p.equity_percent, p.counterpart_note)}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">{DISCLAIMER} La validation atteste que le dossier est complet, pas que le projet est rentable.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {mine ? (
          <Button asChild><Link to="/soumettre-projet" search={{ id: p.id }}>Modifier mon projet</Link></Button>
        ) : (
          <>
            {investor && <Button onClick={() => contact({ projectId: p.id })} disabled={busy}><MessageCircle />Contacter le porteur</Button>}
            {wa && <Button asChild variant="outline"><a href={wa} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
            {user && <Button variant="outline" onClick={toggleFollow}>{follow.data ? <><BellOff />Ne plus suivre</> : <><Bell />Suivre ce projet</>}</Button>}
          </>
        )}
        <Button asChild variant="ghost"><a href={whatsappShareLink(`${p.name} sur VastShop : ${shareUrl}`)} target="_blank" rel="noreferrer"><Share2 />Partager</a></Button>
      </div>

      <h2 className="mt-8 text-xl font-bold">Résumé</h2>
      <p className="mt-2 whitespace-pre-line leading-relaxed">{p.summary}</p>
      <h2 className="mt-6 text-xl font-bold">Équipe</h2>
      <p className="mt-2 whitespace-pre-line leading-relaxed">{p.team || "Non renseignée."}</p>

      <section className="mt-8 rounded-xl border bg-card p-5 shadow-card">
        <h2 className="flex items-center gap-2 text-xl font-bold"><FileText className="size-5 text-primary" />Dossier complet</h2>
        {!seesFile ? (
          <div className="mt-3 grid gap-3 text-sm">
            <p className="flex items-start gap-2"><Lock className="mt-0.5 size-4 shrink-0" />Le marché, le modèle économique, les chiffres, l'utilisation des fonds et le business plan sont réservés aux investisseurs à l'identité vérifiée.</p>
            {user ? (
              <Button asChild className="w-fit"><Link to="/compte" search={{ onglet: "verification" }}>Activer le rôle investisseur et vérifier mon identité</Link></Button>
            ) : (
              <Button asChild className="w-fit"><Link to="/auth">Se connecter</Link></Button>
            )}
            <p className="text-muted-foreground">Lire l'<Link to="/avertissement-investisseurs" className="underline">avertissement aux investisseurs</Link>.</p>
          </div>
        ) : dossier.isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Chargement…</p>
        ) : !dossier.data?.details ? (
          <p className="mt-3 text-sm text-muted-foreground">Le porteur n'a pas encore complété son dossier.</p>
        ) : (
          <Dossier projectId={p.id} details={dossier.data.details} ndaAcceptedAt={dossier.data.ndaAcceptedAt} needsNda={!mine && !admin} />
        )}
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        {!mine && user && <ReportDialog targetType="projet" targetId={p.id} />}
        <Link to="/avertissement-investisseurs" className="self-center text-sm text-muted-foreground underline">Avertissement aux investisseurs</Link>
      </div>
    </Page>
  );
}

type Details = { market: string; business_model: string; financials: string; use_of_funds: string; legal_form: string; rccm: string; business_plan_path: string | null; pitch_url: string | null };

function Dossier({ projectId, details: d, ndaAcceptedAt, needsNda }: { projectId: string; details: Details; ndaAcceptedAt: string | null; needsNda: boolean }) {
  const { user } = useAuth();
  const act = useAction();
  const [downloading, setDownloading] = useState(false);
  const blocks: [string, string][] = [
    ["Marché et concurrence", d.market],
    ["Modèle économique", d.business_model],
    ["Chiffres et prévisions", d.financials],
    ["Utilisation des fonds", d.use_of_funds],
    ["Forme juridique", [d.legal_form, d.rccm ? `RCCM : ${d.rccm}` : ""].filter(Boolean).join(" · ")],
  ];

  async function acceptNda() {
    if (!user) return;
    await act(() => supabase.from("nda_acceptances").insert({ user_id: user.id, project_id: projectId }), "Engagement de confidentialité enregistré", ["project-details"]);
  }

  async function download() {
    setDownloading(true);
    try {
      const { data: path, error } = await supabase.rpc("request_plan_download", { _project_id: projectId });
      if (error || !path) throw error ?? new Error("Business plan indisponible");
      window.open(await signedLink("business-plans", path), "_blank", "noopener");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="mt-4 grid gap-4">
      {blocks.filter(([, v]) => v).map(([k, v]) => (
        <div key={k}>
          <h3 className="text-sm font-semibold">{k}</h3>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{v}</p>
        </div>
      ))}
      {d.pitch_url && <p className="text-sm"><a href={d.pitch_url} target="_blank" rel="noreferrer" className="font-medium text-primary underline">Voir la présentation vidéo</a></p>}
      {d.business_plan_path && (
        <div className="rounded-lg border bg-background p-4">
          <h3 className="font-semibold">Business plan</h3>
          {needsNda && !ndaAcceptedAt ? (
            <div className="mt-2 grid gap-3 text-sm">
              <p>Avant de télécharger le business plan, vous vous engagez à garder confidentielles les informations qu'il contient, à ne pas les diffuser ni les utiliser à d'autres fins que l'étude d'un éventuel partenariat avec le porteur. Votre acceptation est enregistrée avec la date et votre compte.</p>
              <Button className="w-fit" onClick={acceptNda}>J'accepte l'engagement de confidentialité</Button>
            </div>
          ) : (
            <div className="mt-2 grid gap-2 text-sm">
              {ndaAcceptedAt && <p className="text-muted-foreground">Engagement de confidentialité accepté le {formatDate(ndaAcceptedAt)}.</p>}
              <Button className="w-fit" onClick={download} disabled={downloading}><Download />{downloading ? "Préparation…" : "Télécharger le business plan (PDF)"}</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
