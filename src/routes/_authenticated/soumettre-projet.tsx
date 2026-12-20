import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { FileUp, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Loading, Notice, Page, PageTitle, RoleGate, StatusPill, selectClass } from "@/components/site";
import { useAuth } from "@/hooks/use-auth";
import { editProjectQuery } from "@/lib/account-queries";
import { sectorsQuery } from "@/lib/queries";
import { CITIES, DISCLAIMER, errorMessage, mediaUrl, PROJECT_STATUS_LABELS, STAGE_LABELS, type ProjectStage, type ProjectStatus } from "@/lib/format";
import { uploadPrivateFile, uploadPublicImage } from "@/lib/upload";

export const Route = createFileRoute("/_authenticated/soumettre-projet")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => (typeof s["id"] === "string" ? { id: s["id"] } : {}),
  head: () => ({ meta: [{ title: "Soumettre un projet — VastShop" }, { name: "robots", content: "noindex" }] }),
  component: SubmitPage,
});

type Form = {
  name: string; image_url: string; sector_id: string; city: string; stage: ProjectStage; summary: string; team: string;
  amount_sought: string; counterpart_type: "parts" | "pret" | "partenariat" | "autre"; equity_percent: string; counterpart_note: string;
  market: string; business_model: string; financials: string; use_of_funds: string; legal_form: string; rccm: string;
  business_plan_path: string; pitch_url: string;
};

const EMPTY: Form = {
  name: "", image_url: "", sector_id: "", city: "Douala", stage: "idee", summary: "", team: "", amount_sought: "", counterpart_type: "parts",
  equity_percent: "", counterpart_note: "", market: "", business_model: "", financials: "", use_of_funds: "", legal_form: "", rccm: "",
  business_plan_path: "", pitch_url: "",
};

function SubmitPage() {
  const { id } = Route.useSearch();
  const { user, account, accountLoading, hasRole, isVerified } = useAuth();
  if (accountLoading || !account) return <Page><Loading /></Page>;
  if (!hasRole("porteur_projet")) {
    return (
      <Page className="max-w-2xl">
        <PageTitle title="Soumettre un projet" />
        <RoleGate roleLabel="Porteur de projet" action="soumettre un projet" hasRole={false} verified={isVerified} />
      </Page>
    );
  }
  return <ProjectForm key={id ?? "new"} id={id} userId={user!.id} />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-xl border bg-card p-4 shadow-card md:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function ProjectForm({ id, userId }: { id: string | undefined; userId: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { canAct } = useAuth();
  const sectors = useQuery(sectorsQuery);
  const existing = useQuery({ ...editProjectQuery(id ?? ""), enabled: !!id });
  const [f, setF] = useState<Form>(EMPTY);
  const [status, setStatus] = useState<ProjectStatus>("brouillon");
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<"" | "image" | "plan">("");
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const verified = canAct("porteur_projet");

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    const d = Array.isArray(p.details) ? p.details[0] : p.details;
    setStatus(p.status);
    setReason(p.status_reason);
    setF({
      name: p.name, image_url: p.image_url ?? "", sector_id: p.sector_id ?? "", city: p.city, stage: p.stage, summary: p.summary, team: p.team,
      amount_sought: p.amount_sought != null ? String(p.amount_sought) : "", counterpart_type: p.counterpart_type as Form["counterpart_type"],
      equity_percent: p.equity_percent != null ? String(p.equity_percent) : "", counterpart_note: p.counterpart_note,
      market: d?.market ?? "", business_model: d?.business_model ?? "", financials: d?.financials ?? "", use_of_funds: d?.use_of_funds ?? "",
      legal_form: d?.legal_form ?? "", rccm: d?.rccm ?? "", business_plan_path: d?.business_plan_path ?? "", pitch_url: d?.pitch_url ?? "",
    });
  }, [existing.data]);

  useEffect(() => {
    if (!f.sector_id && sectors.data?.[0]) set("sector_id", sectors.data[0].id);
  }, [sectors.data, f.sector_id]);

  if (id && existing.isLoading) return <Page><Loading /></Page>;
  if (id && !existing.data) return <Page><Notice tone="warn">Projet introuvable.</Notice></Page>;

  async function upload(kind: "image" | "plan", file: File | undefined) {
    if (!file) return;
    setUploading(kind);
    try {
      if (kind === "image") set("image_url", await uploadPublicImage(userId, file));
      else {
        if (file.type !== "application/pdf") throw new Error("Le business plan doit être un fichier PDF.");
        set("business_plan_path", await uploadPrivateFile("business-plans", userId, "business-plan", file));
        toast.success("Business plan ajouté");
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading("");
    }
  }

  async function save(submit: boolean) {
    if (f.name.trim().length < 2) { toast.error("Donnez un nom à votre projet."); return; }
    if (submit) {
      const missing = [
        !f.summary.trim() && "résumé", !f.team.trim() && "équipe", !f.amount_sought && "montant recherché",
        f.counterpart_type === "parts" && !f.equity_percent && "pourcentage de parts", !f.market.trim() && "marché",
        !f.business_model.trim() && "modèle économique", !f.use_of_funds.trim() && "utilisation des fonds", !f.business_plan_path && "business plan (PDF)",
      ].filter(Boolean);
      if (missing.length) { toast.error(`À compléter avant soumission : ${missing.join(", ")}.`); return; }
    }
    const project = {
      name: f.name.trim(), image_url: f.image_url || null, sector_id: f.sector_id || null, city: f.city, stage: f.stage,
      summary: f.summary.trim(), team: f.team.trim(),
      amount_sought: f.amount_sought ? Math.round(Number(f.amount_sought.replace(/\s/g, ""))) : null,
      counterpart_type: f.counterpart_type,
      equity_percent: f.counterpart_type === "parts" && f.equity_percent ? Number(f.equity_percent.replace(",", ".")) : null,
      counterpart_note: f.counterpart_note.trim(),
    };
    const details = {
      market: f.market.trim(), business_model: f.business_model.trim(), financials: f.financials.trim(), use_of_funds: f.use_of_funds.trim(),
      legal_form: f.legal_form.trim(), rccm: f.rccm.trim(), business_plan_path: f.business_plan_path || null, pitch_url: f.pitch_url.trim() || null,
    };
    setBusy(true);
    try {
      let pid = id;
      if (pid) {
        const r = await supabase.from("projects").update(project).eq("id", pid);
        if (r.error) throw r.error;
      } else {
        const r = await supabase.from("projects").insert({ ...project, owner_id: userId }).select("id").single();
        if (r.error) throw r.error;
        pid = r.data.id;
      }
      const d = await supabase.from("project_details").upsert({ project_id: pid, ...details });
      if (d.error) throw d.error;
      if (submit && status !== "en_validation" && status !== "publie") {
        const s = await supabase.from("projects").update({ status: "en_validation" }).eq("id", pid);
        if (s.error) throw s.error;
      }
      await qc.invalidateQueries({ queryKey: ["my-projects"] });
      await qc.invalidateQueries({ queryKey: ["edit-project"] });
      toast.success(submit ? "Projet soumis : un administrateur va l'examiner." : "Brouillon enregistré");
      if (!id || submit) await navigate({ to: "/compte", search: { onglet: "projets" } });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const editable = status !== "cloture";
  const canSubmit = ["brouillon", "a_completer", "rejete"].includes(status);

  return (
    <Page className="max-w-3xl">
      <PageTitle
        title={id ? "Modifier mon projet" : "Soumettre un projet"}
        subtitle="Enregistrez un brouillon à tout moment. Le projet est publié après validation par un administrateur."
        action={id ? <StatusPill tone={status === "publie" ? "ok" : status === "rejete" ? "bad" : "warn"}>{PROJECT_STATUS_LABELS[status]}</StatusPill> : undefined}
      />
      {reason && (status === "a_completer" || status === "rejete") && <div className="mb-4"><Notice tone="warn">Message de l'administrateur : {reason}</Notice></div>}
      {status === "publie" && <div className="mb-4"><Notice>Ce projet est publié. Modifier le montant, la contrepartie ou le business plan le renverra en validation.</Notice></div>}
      {!verified && <div className="mb-4"><Notice tone="warn">Vous pouvez préparer votre brouillon dès maintenant. Pour le soumettre, votre identité doit être vérifiée : <Link to="/compte" search={{ onglet: "verification" }} className="font-medium underline">envoyer mes pièces</Link>.</Notice></div>}

      <fieldset disabled={!editable || busy} className="grid gap-5">
        <Section title="1. Présentation (visible par tous)">
          <Field label="Nom du projet" htmlFor="n"><Input id="n" maxLength={100} value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <div className="grid gap-2">
            <p className="text-sm font-medium">Image du projet</p>
            <div className="flex items-center gap-3">
              {f.image_url && <img src={mediaUrl(f.image_url)} alt="" className="h-20 w-32 rounded-lg border object-cover" />}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
                <ImagePlus className="size-4" />{uploading === "image" ? "Envoi…" : f.image_url ? "Changer l'image" : "Ajouter une image"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { void upload("image", e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Secteur" htmlFor="s"><select id="s" className={selectClass} value={f.sector_id} onChange={(e) => set("sector_id", e.target.value)}>{sectors.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Ville" htmlFor="v"><select id="v" className={selectClass} value={f.city} onChange={(e) => set("city", e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Stade" htmlFor="st"><select id="st" className={selectClass} value={f.stage} onChange={(e) => set("stage", e.target.value as ProjectStage)}>{Object.entries(STAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
          <Field label="Résumé : le problème, la solution, la cible" htmlFor="r" hint={`${f.summary.length}/500`}><Textarea id="r" rows={4} maxLength={500} value={f.summary} onChange={(e) => set("summary", e.target.value)} /></Field>
          <Field label="Équipe : membres clés, rôles, expérience" htmlFor="eq"><Textarea id="eq" rows={3} maxLength={2000} value={f.team} onChange={(e) => set("team", e.target.value)} /></Field>
        </Section>

        <Section title="2. Besoin de financement">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Montant recherché (FCFA)" htmlFor="m"><Input id="m" inputMode="numeric" value={f.amount_sought} onChange={(e) => set("amount_sought", e.target.value.replace(/[^\d\s]/g, ""))} placeholder="ex. 15 000 000" /></Field>
            <Field label="Contrepartie proposée" htmlFor="ct">
              <select id="ct" className={selectClass} value={f.counterpart_type} onChange={(e) => set("counterpart_type", e.target.value as Form["counterpart_type"])}>
                <option value="parts">Parts de l'entreprise</option><option value="pret">Prêt</option><option value="partenariat">Partenariat</option><option value="autre">Autre</option>
              </select>
            </Field>
          </div>
          {f.counterpart_type === "parts" ? (
            <Field label="Parts proposées (%)" htmlFor="pc"><Input id="pc" inputMode="decimal" value={f.equity_percent} onChange={(e) => set("equity_percent", e.target.value.replace(/[^\d.,]/g, ""))} placeholder="ex. 15" /></Field>
          ) : (
            <Field label="Précisez la contrepartie" htmlFor="cn" hint="ex. prêt sur 36 mois, taux à discuter"><Input id="cn" maxLength={300} value={f.counterpart_note} onChange={(e) => set("counterpart_note", e.target.value)} /></Field>
          )}
          <Field label="Utilisation prévue des fonds" htmlFor="u"><Textarea id="u" rows={3} maxLength={4000} value={f.use_of_funds} onChange={(e) => set("use_of_funds", e.target.value)} /></Field>
          <p className="text-xs text-muted-foreground">{DISCLAIMER}</p>
        </Section>

        <Section title="3. Dossier pour les investisseurs vérifiés">
          <Field label="Marché et concurrence" htmlFor="mk"><Textarea id="mk" rows={3} maxLength={4000} value={f.market} onChange={(e) => set("market", e.target.value)} /></Field>
          <Field label="Modèle économique" htmlFor="bm"><Textarea id="bm" rows={3} maxLength={4000} value={f.business_model} onChange={(e) => set("business_model", e.target.value)} /></Field>
          <Field label="Chiffres actuels et prévisions sur 3 ans" htmlFor="fi"><Textarea id="fi" rows={3} maxLength={4000} value={f.financials} onChange={(e) => set("financials", e.target.value)} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Forme juridique" htmlFor="lf"><Input id="lf" maxLength={100} value={f.legal_form} onChange={(e) => set("legal_form", e.target.value)} placeholder="ex. SARL, en cours de création" /></Field>
            <Field label="Numéro RCCM (s'il existe)" htmlFor="rc"><Input id="rc" maxLength={100} value={f.rccm} onChange={(e) => set("rccm", e.target.value)} /></Field>
          </div>
          <div className="grid gap-2">
            <p className="text-sm font-medium">Business plan (PDF, 10 Mo maximum)</p>
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
              <FileUp className="size-4" />{uploading === "plan" ? "Envoi…" : f.business_plan_path ? "Remplacer le business plan" : "Joindre le business plan"}
              <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => { void upload("plan", e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {f.business_plan_path && <p className="text-xs text-primary">✓ Business plan joint (stocké dans un espace privé)</p>}
          </div>
          <Field label="Lien vers une vidéo ou un pitch (facultatif)" htmlFor="pu"><Input id="pu" type="url" maxLength={500} value={f.pitch_url} onChange={(e) => set("pitch_url", e.target.value)} placeholder="https://…" /></Field>
        </Section>
      </fieldset>

      {editable && (
        <div className="sticky bottom-16 z-10 mt-6 flex flex-wrap gap-2 rounded-xl border bg-background/95 p-3 shadow-card backdrop-blur-sm md:bottom-4">
          <Button variant="outline" onClick={() => save(false)} disabled={busy || uploading !== ""}>Enregistrer le brouillon</Button>
          {canSubmit && <Button onClick={() => save(true)} disabled={busy || uploading !== "" || !verified}>Soumettre pour validation</Button>}
          {status === "publie" && <Button onClick={() => save(false)} disabled={busy || uploading !== ""}>Enregistrer les modifications</Button>}
          {status === "en_validation" && <span className="self-center text-sm text-muted-foreground">En cours d'examen par l'équipe VastShop.</span>}
        </div>
      )}
    </Page>
  );
}
