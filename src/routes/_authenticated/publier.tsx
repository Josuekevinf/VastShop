import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Loading, Notice, Page, PageTitle, RoleGate, selectClass } from "@/components/site";
import { useAuth } from "@/hooks/use-auth";
import { editListingQuery } from "@/lib/account-queries";
import { categoriesQuery } from "@/lib/queries";
import { CITIES, errorMessage, mediaUrl } from "@/lib/format";
import { uploadPublicImage } from "@/lib/upload";

export const Route = createFileRoute("/_authenticated/publier")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => (typeof s["id"] === "string" ? { id: s["id"] } : {}),
  head: () => ({ meta: [{ title: "Publier une annonce — VastShop" }, { name: "robots", content: "noindex" }] }),
  component: PublishPage,
});

type Form = {
  type: "bien" | "service";
  title: string;
  category_id: string;
  description: string;
  price: string;
  price_mode: "fixe" | "negociable" | "sur_devis";
  condition: "neuf" | "occasion";
  city: string;
  district: string;
  photos: string[];
  whatsapp: boolean;
  appel: boolean;
  contact_phone: string;
};

const EMPTY: Form = {
  type: "bien", title: "", category_id: "", description: "", price: "", price_mode: "fixe", condition: "occasion",
  city: "Douala", district: "", photos: [], whatsapp: true, appel: false, contact_phone: "",
};

function PublishPage() {
  const { id } = Route.useSearch();
  const { user, account, accountLoading, canAct, hasRole, isVerified } = useAuth();
  if (accountLoading || !account) return <Page><Loading /></Page>;
  if (!canAct("vendeur")) {
    return (
      <Page className="max-w-2xl">
        <PageTitle title="Publier une annonce" />
        <RoleGate roleLabel="Vendeur" action="publier une annonce" hasRole={hasRole("vendeur")} verified={isVerified} />
      </Page>
    );
  }
  return <ListingForm key={id ?? "new"} id={id} userId={user!.id} whatsappPublic={account.profile?.whatsapp_public ?? null} />;
}

function ListingForm({ id, userId, whatsappPublic }: { id: string | undefined; userId: string; whatsappPublic: string | null }) {
  const navigate = useNavigate();
  const cats = useQuery(categoriesQuery);
  const existing = useQuery({ ...editListingQuery(id ?? ""), enabled: !!id });
  const [f, setF] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    const l = existing.data;
    if (!l) return;
    setF({
      type: l.type, title: l.title, category_id: l.category_id, description: l.description,
      price: l.price != null ? String(l.price) : "", price_mode: l.price_mode as Form["price_mode"],
      condition: (l.condition ?? "occasion") as Form["condition"], city: l.city, district: l.district, photos: l.photos,
      whatsapp: l.contact_modes.includes("whatsapp"), appel: l.contact_modes.includes("appel"), contact_phone: l.contact_phone ?? "",
    });
  }, [existing.data]);

  useEffect(() => {
    if (!f.category_id && cats.data?.[0]) set("category_id", cats.data[0].id);
  }, [cats.data, f.category_id]);

  if (id && existing.isLoading) return <Page><Loading /></Page>;
  if (id && !existing.data) return <Page><Notice tone="warn">Annonce introuvable.</Notice></Page>;

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const room = 8 - f.photos.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) toast.info("8 photos maximum par annonce.");
    setUploading(list.length);
    for (const file of list) {
      try {
        const url = await uploadPublicImage(userId, file);
        setF((p) => ({ ...p, photos: [...p.photos, url] }));
      } catch (e) {
        toast.error(errorMessage(e));
      }
      setUploading((n) => n - 1);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (f.photos.length === 0) { toast.error("Ajoutez au moins une photo."); return; }
    if (f.price_mode !== "sur_devis" && f.price.trim() === "") { toast.error("Indiquez un prix, ou choisissez « sur devis »."); return; }
    if (f.appel && f.contact_phone.trim().length < 8) { toast.error("Indiquez le numéro à appeler."); return; }
    const modes = ["messagerie", ...(f.whatsapp && whatsappPublic ? ["whatsapp"] : []), ...(f.appel ? ["appel"] : [])];
    const row = {
      type: f.type,
      title: f.title.trim(),
      category_id: f.category_id,
      description: f.description.trim(),
      price: f.price_mode === "sur_devis" ? null : Math.max(0, Math.round(Number(f.price.replace(/\s/g, "")) || 0)),
      price_mode: f.price_mode,
      condition: f.type === "bien" ? f.condition : null,
      city: f.city,
      district: f.district.trim(),
      photos: f.photos,
      contact_modes: modes,
      contact_phone: f.appel ? f.contact_phone.trim() : null,
    };
    setBusy(true);
    const res = id
      ? await supabase.from("listings").update(row).eq("id", id).select("id").single()
      : await supabase.from("listings").insert({ ...row, seller_id: userId }).select("id").single();
    setBusy(false);
    if (res.error) { toast.error(errorMessage(res.error)); return; }
    toast.success(id ? "Annonce mise à jour" : "Annonce publiée");
    await navigate({ to: "/annonces/$id", params: { id: res.data.id } });
  }

  return (
    <Page className="max-w-2xl">
      <PageTitle title={id ? "Modifier l'annonce" : "Publier une annonce"} subtitle="Votre annonce est en ligne immédiatement, pour 60 jours renouvelables." />
      <form onSubmit={submit} className="grid gap-5 rounded-xl border bg-card p-4 shadow-card md:p-6">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type d'annonce">
          {(["bien", "service"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={f.type === t} onClick={() => set("type", t)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${f.type === t ? "border-primary bg-secondary text-primary" : "bg-background"}`}>
              {t === "bien" ? "Un bien (objet, véhicule…)" : "Un service"}
            </button>
          ))}
        </div>
        <Field label="Titre" htmlFor="t" hint={`${f.title.length}/80`}><Input id="t" required minLength={3} maxLength={80} value={f.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Catégorie" htmlFor="c">
          <select id="c" className={selectClass} value={f.category_id} onChange={(e) => set("category_id", e.target.value)} required>
            {cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Description" htmlFor="d" hint={`${f.description.length}/2000`}><Textarea id="d" required minLength={10} maxLength={2000} rows={6} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Prix (FCFA)" htmlFor="p"><Input id="p" inputMode="numeric" disabled={f.price_mode === "sur_devis"} value={f.price} onChange={(e) => set("price", e.target.value.replace(/[^\d\s]/g, ""))} placeholder="ex. 150 000" /></Field>
          <Field label="Type de prix" htmlFor="pm">
            <select id="pm" className={selectClass} value={f.price_mode} onChange={(e) => set("price_mode", e.target.value as Form["price_mode"])}>
              <option value="fixe">Prix fixe</option><option value="negociable">À négocier</option><option value="sur_devis">Sur devis</option>
            </select>
          </Field>
        </div>
        {f.type === "bien" && (
          <Field label="État" htmlFor="st">
            <select id="st" className={selectClass} value={f.condition} onChange={(e) => set("condition", e.target.value as Form["condition"])}>
              <option value="neuf">Neuf</option><option value="occasion">Occasion</option>
            </select>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ville" htmlFor="v"><select id="v" className={selectClass} value={f.city} onChange={(e) => set("city", e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Quartier" htmlFor="q"><Input id="q" maxLength={80} value={f.district} onChange={(e) => set("district", e.target.value)} placeholder="ex. Akwa" /></Field>
        </div>

        <div className="grid gap-2">
          <p className="text-sm font-medium">Photos ({f.photos.length}/8)</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {f.photos.map((p, i) => (
              <div key={p} className="relative aspect-square overflow-hidden rounded-lg border">
                <img src={mediaUrl(p)} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-background/90 px-1.5 text-[10px] font-medium">Principale</span>}
                <button type="button" aria-label="Retirer la photo" onClick={() => set("photos", f.photos.filter((x) => x !== p))} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-background/90"><X className="size-3.5" /></button>
              </div>
            ))}
            {f.photos.length < 8 && (
              <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border border-dashed text-center text-xs text-muted-foreground hover:bg-accent">
                <span className="grid place-items-center gap-1"><ImagePlus className="size-6" />{uploading > 0 ? "Envoi…" : "Ajouter"}</span>
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Les photos sont réduites automatiquement pour économiser vos données mobiles.</p>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">Comment les clients peuvent vous contacter</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked disabled />Messagerie VastShop (toujours active)</label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.whatsapp && !!whatsappPublic} disabled={!whatsappPublic} onChange={(e) => set("whatsapp", e.target.checked)} />
            WhatsApp {whatsappPublic ? `(${whatsappPublic})` : "— activez l'affichage de votre WhatsApp dans votre profil"}
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.appel} onChange={(e) => set("appel", e.target.checked)} />Appel téléphonique</label>
          {f.appel && <Input type="tel" maxLength={30} placeholder="Numéro à appeler" value={f.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} />}
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || uploading > 0}>{busy ? "Enregistrement…" : id ? "Enregistrer les modifications" : "Publier l'annonce"}</Button>
          <Button asChild variant="outline"><Link to="/compte" search={{ onglet: "annonces" }}>Annuler</Link></Button>
        </div>
      </form>
    </Page>
  );
}
