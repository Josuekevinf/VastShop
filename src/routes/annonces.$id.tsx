import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Heart, MapPin, MessageCircle, Phone, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ListingCard } from "@/components/cards";
import { DemoBadge, EmptyState, Notice, Page, VerifiedBadge } from "@/components/site";
import { ReportDialog } from "@/components/report-dialog";
import { useContact } from "@/hooks/use-contact";
import { useAuth } from "@/hooks/use-auth";
import { useAction } from "@/hooks/use-action";
import { useRecordView } from "@/hooks/use-record-view";
import { isFavoriteQuery } from "@/lib/account-queries";
import { listingQuery, sellerListingsQuery } from "@/lib/queries";
import { formatDate, mediaUrl, priceLabel, SAFETY_NOTICE, whatsappLink, whatsappShareLink } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/annonces/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(listingQuery(params.id)),
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: `${loaderData.title} — VastShop` }, { name: "description", content: loaderData.description.slice(0, 150) }]
      : [{ title: "Annonce — VastShop" }],
  }),
  component: ListingPage,
  errorComponent: () => <Page><EmptyState title="Impossible de charger cette annonce" /></Page>,
  notFoundComponent: () => <Page><EmptyState title="Annonce introuvable"><Link to="/annonces" className="text-primary underline">Voir les annonces</Link></EmptyState></Page>,
});

function ListingPage() {
  const { id } = Route.useParams();
  const { data: l } = useSuspenseQuery(listingQuery(id));
  const { user } = useAuth();
  const { contact, busy } = useContact();
  const act = useAction();
  const [photo, setPhoto] = useState(0);
  useRecordView("annonce", id);
  const fav = useQuery({ ...isFavoriteQuery(user?.id ?? "", id), enabled: !!user });
  const others = useQuery(sellerListingsQuery(l.seller_id, id));
  const mine = user?.id === l.seller_id;
  const modes = l.contact_modes ?? [];
  const wa = modes.includes("whatsapp") ? whatsappLink(l.seller?.whatsapp_public, `Bonjour, je suis intéressé(e) par votre annonce « ${l.title} » sur VastShop.`) : null;
  const phone = modes.includes("appel") ? l.contact_phone : null;
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  async function toggleFav() {
    if (!user) return;
    await act(
      () => (fav.data
        ? supabase.from("favorites").delete().eq("user_id", user.id).eq("listing_id", id)
        : supabase.from("favorites").insert({ user_id: user.id, listing_id: id })),
      fav.data ? "Retirée des favoris" : "Ajoutée aux favoris",
      ["favorites"],
    );
  }

  const current = l.photos[photo] ?? l.photos[0];
  return (
    <Page className="max-w-5xl">
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <div className="overflow-hidden rounded-xl border bg-muted">
            <img src={mediaUrl(current)} alt={l.title} className="aspect-[4/3] w-full object-cover" />
          </div>
          {l.photos.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {l.photos.map((p, i) => (
                <button key={p} type="button" onClick={() => setPhoto(i)} className={cn("size-16 shrink-0 overflow-hidden rounded-md border-2", i === photo ? "border-primary" : "border-transparent")}>
                  <img src={mediaUrl(p)} alt={`Photo ${i + 1}`} loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{l.category?.name} · {l.type === "service" ? "Service" : l.condition === "neuf" ? "Neuf" : "Occasion"}</p>
          <h1 className="mt-1 text-2xl font-bold">{l.title}</h1>
          <p className="mt-2 font-display text-2xl font-bold text-primary">{priceLabel(l.price, l.price_mode)}{l.price_mode === "negociable" && <span className="ml-2 text-sm font-normal text-muted-foreground">à négocier</span>}</p>
          <p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-4" />{l.city}{l.district ? `, ${l.district}` : ""} · publiée le {formatDate(l.created_at)}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm">
            <span className="font-semibold">{l.seller?.display_name}</span>
            {l.seller?.is_verified && <VerifiedBadge />}
            {l.seller?.is_demo && <DemoBadge />}
            {l.seller?.created_at && <span className="text-muted-foreground">· membre depuis {formatDate(l.seller.created_at)}</span>}
          </div>
          {mine ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild><Link to="/publier" search={{ id: l.id }}>Modifier mon annonce</Link></Button>
              <Button asChild variant="outline"><Link to="/compte" search={{ onglet: "annonces" }}>Mes annonces</Link></Button>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => contact({ listingId: l.id })} disabled={busy}><MessageCircle />Contacter</Button>
              {wa && <Button asChild variant="outline"><a href={wa} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
              {phone && <Button asChild variant="outline"><a href={`tel:${phone.replace(/\s/g, "")}`}><Phone />{phone}</a></Button>}
              {user && <Button variant="outline" onClick={toggleFav} aria-pressed={fav.data === true}><Heart className={cn(fav.data && "fill-current text-destructive")} />{fav.data ? "Favori" : "Ajouter aux favoris"}</Button>}
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button asChild variant="ghost" size="sm"><a href={whatsappShareLink(`${l.title} sur VastShop : ${shareUrl}`)} target="_blank" rel="noreferrer"><Share2 />Partager sur WhatsApp</a></Button>
            {!mine && <ReportDialog targetType="annonce" targetId={l.id} />}
          </div>
          <div className="mt-4"><Notice tone="warn">{SAFETY_NOTICE}</Notice></div>
          <h2 className="mt-6 text-lg font-bold">Description</h2>
          <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{l.description}</p>
        </div>
      </div>
      {others.data && others.data.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">Autres annonces de ce vendeur</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {others.data.map((o) => <ListingCard key={o.id} item={o} />)}
          </div>
        </section>
      )}
    </Page>
  );
}
