import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListingCard } from "@/components/cards";
import { EmptyState, Page, PageTitle, Pager, selectClass } from "@/components/site";
import { categoriesQuery, listingsQuery } from "@/lib/queries";
import { CITIES } from "@/lib/format";
import { pickNumbers, pickStrings } from "@/lib/search";

type Search = { q?: string; categorie?: string; ville?: string; type?: string; tri?: string; min?: number; max?: number; page?: number };

export const Route = createFileRoute("/annonces/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...pickStrings(s, ["q", "categorie", "ville", "type", "tri"] as const),
    ...pickNumbers(s, ["min", "max", "page"] as const),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(listingsQuery(deps)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Annonces de biens et services au Cameroun — VastShop" },
      { name: "description", content: "Parcourez les petites annonces à Douala, Yaoundé, Bafoussam, Garoua et partout au Cameroun : téléphones, véhicules, mobilier, services." },
      { property: "og:title", content: "Annonces de biens et services — VastShop" },
      { property: "og:description", content: "Petites annonces au Cameroun, prix en FCFA, vendeurs à l'identité vérifiée." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ListingsPage,
  errorComponent: ({ error }: ErrorComponentProps) => <Page><EmptyState title="Impossible de charger les annonces">{error instanceof Error ? error.message : "Erreur"}</EmptyState></Page>,
  notFoundComponent: () => <Page><EmptyState title="Page introuvable" /></Page>,
});

function ListingsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(listingsQuery(search));
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const [q, setQ] = useState(search.q ?? "");
  const [min, setMin] = useState(search.min?.toString() ?? "");
  const [max, setMax] = useState(search.max?.toString() ?? "");

  function update(patch: Record<string, string | number | undefined>) {
    void navigate({
      to: ".",
      search: (prev) => {
        const next: Record<string, unknown> = { ...prev, ...patch, page: patch["page"] ?? undefined };
        for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
        return next as Search;
      },
    });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    update({ q: q.trim(), min: min ? Number(min) : undefined, max: max ? Number(max) : undefined });
  }

  const hasFilters = Object.keys(search).some((k) => k !== "page" && k !== "tri");

  return (
    <Page>
      <PageTitle title="Annonces" subtitle="Biens et services proposés par des vendeurs à l'identité vérifiée." action={<Button asChild className="bg-gold text-gold-foreground hover:bg-gold/90"><Link to="/publier">Publier une annonce</Link></Button>} />
      <form onSubmit={onSubmit} className="rounded-xl border bg-card p-3 shadow-card">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Rechercher une annonce" placeholder="Que recherchez-vous ?" className="h-10 pl-9" value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} />
          </div>
          <Button type="submit" className="h-10">Rechercher</Button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-6">
          <select aria-label="Catégorie" className={selectClass} value={search.categorie ?? ""} onChange={(e) => update({ categorie: e.target.value })}>
            <option value="">Toutes catégories</option>
            {categories.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="Ville" className={selectClass} value={search.ville ?? ""} onChange={(e) => update({ ville: e.target.value })}>
            <option value="">Toutes les villes</option>
            {CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Type" className={selectClass} value={search.type ?? ""} onChange={(e) => update({ type: e.target.value })}>
            <option value="">Biens et services</option>
            <option value="bien">Biens</option>
            <option value="service">Services</option>
          </select>
          <Input aria-label="Prix minimum en FCFA" inputMode="numeric" placeholder="Prix min" className="h-10" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} onBlur={onSubmit} />
          <Input aria-label="Prix maximum en FCFA" inputMode="numeric" placeholder="Prix max" className="h-10" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} onBlur={onSubmit} />
          <select aria-label="Tri" className={selectClass} value={search.tri ?? ""} onChange={(e) => update({ tri: e.target.value })}>
            <option value="">Plus récentes</option>
            <option value="prix_asc">Prix croissant</option>
            <option value="prix_desc">Prix décroissant</option>
          </select>
        </div>
      </form>

      <div className="mt-6">
        {data.items.length === 0 ? (
          <EmptyState title="Aucune annonce ne correspond à votre recherche">
            {hasFilters && <Link to="/annonces" className="font-medium text-primary underline" onClick={() => { setQ(""); setMin(""); setMax(""); }}>Réinitialiser les filtres</Link>}
          </EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {data.items.map((l, i) => <ListingCard key={l.id} item={l} eager={i < 4} />)}
          </div>
        )}
        <Pager page={data.page} hasMore={data.hasMore} onPage={(p) => update({ page: p })} />
      </div>
    </Page>
  );
}
