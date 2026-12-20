import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { VerifiedBadge } from "@/components/site";
import { counterpartText, COUNTERPART_LABELS, formatFCFA, mediaUrl, priceLabel, STAGE_LABELS } from "@/lib/format";
import type { ListingCardData, ProjectCardData } from "@/lib/queries";

export function ListingCard({ item, eager }: { item: ListingCardData; eager?: boolean }) {
  return (
    <Link
      to="/annonces/$id"
      params={{ id: item.id }}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-card transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-[4/3] bg-muted">
        {item.photos[0] && (
          <img src={mediaUrl(item.photos[0])} alt={item.title} loading={eager ? "eager" : "lazy"} decoding="async" width={400} height={300} className="size-full object-cover" />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium">
          {item.type === "service" ? "Service" : item.condition === "neuf" ? "Neuf" : "Occasion"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="font-display text-base font-bold text-primary">
          {priceLabel(item.price, item.price_mode)}
          {item.price_mode === "negociable" && <span className="ml-1 text-xs font-normal text-muted-foreground">à négocier</span>}
        </p>
        <h3 className="line-clamp-2 text-sm font-medium leading-snug group-hover:underline">{item.title}</h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{item.city}</span></span>
          {item.seller?.is_verified && <VerifiedBadge compact className="shrink-0" />}
        </div>
      </div>
    </Link>
  );
}

export function ProjectCard({ item, eager }: { item: ProjectCardData; eager?: boolean }) {
  return (
    <Link
      to="/projets/$id"
      params={{ id: item.id }}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-card transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-[16/9] bg-muted">
        {item.image_url && (
          <img src={mediaUrl(item.image_url)} alt={item.name} loading={eager ? "eager" : "lazy"} decoding="async" width={640} height={360} className="size-full object-cover" />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[11px] font-semibold text-gold-foreground">
          {STAGE_LABELS[item.stage]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-lg font-bold leading-tight group-hover:underline">{item.name}</h3>
          {item.owner?.is_verified && <VerifiedBadge compact className="shrink-0" />}
        </div>
        <p className="text-xs text-muted-foreground">
          {item.sector?.name ?? "Secteur non précisé"} · {item.city}
        </p>
        <p className="line-clamp-3 text-sm text-foreground/80">{item.summary}</p>
        <dl className="mt-auto grid grid-cols-2 gap-2 border-t pt-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Montant recherché</dt>
            <dd className="font-display font-bold text-primary">{formatFCFA(item.amount_sought)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{item.counterpart_type === "parts" ? "Parts proposées" : "Contrepartie"}</dt>
            <dd className="font-semibold">
              {item.counterpart_type === "parts"
                ? counterpartText("parts", item.equity_percent, "")
                : (COUNTERPART_LABELS[item.counterpart_type] ?? "Autre")}
            </dd>
          </div>
        </dl>
      </div>
    </Link>
  );
}
