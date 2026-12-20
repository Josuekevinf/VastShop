import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/cards";
import { EmptyState, Notice, Page, PageTitle, Pager, selectClass } from "@/components/site";
import { projectsQuery, sectorsQuery } from "@/lib/queries";
import { AMOUNT_RANGES, CITIES, DISCLAIMER, STAGE_LABELS } from "@/lib/format";
import { pickNumbers, pickStrings } from "@/lib/search";

type Search = { secteur?: string; ville?: string; stade?: string; montant?: string; page?: number };

export const Route = createFileRoute("/projets/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...pickStrings(s, ["secteur", "ville", "stade", "montant"] as const),
    ...pickNumbers(s, ["page"] as const),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(projectsQuery(deps)),
      context.queryClient.ensureQueryData(sectorsQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Projets d'entrepreneurs à financer au Cameroun — VastShop" },
      { name: "description", content: "Découvrez des projets d'entrepreneurs camerounais en recherche de financement : agro-industrie, énergie, logistique, numérique. VastShop ne collecte aucun fonds." },
      { property: "og:title", content: "Projets à financer — VastShop" },
      { property: "og:description", content: "Vitrine de projets d'entrepreneurs en zone CEMAC, validés avant publication." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProjectsPage,
  errorComponent: ({ error }: ErrorComponentProps) => <Page><EmptyState title="Impossible de charger les projets">{error instanceof Error ? error.message : "Erreur"}</EmptyState></Page>,
  notFoundComponent: () => <Page><EmptyState title="Page introuvable" /></Page>,
});

function ProjectsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(projectsQuery(search));
  const { data: sectors } = useSuspenseQuery(sectorsQuery);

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

  return (
    <Page>
      <PageTitle title="Projets à financer" subtitle="Des entrepreneurs présentent leur activité et leurs besoins. Chaque projet est validé avant publication." action={<Button asChild><Link to="/soumettre-projet">Soumettre un projet</Link></Button>} />
      <div className="grid grid-cols-2 gap-2 rounded-xl border bg-card p-3 shadow-card md:grid-cols-4">
        <select aria-label="Secteur" className={selectClass} value={search.secteur ?? ""} onChange={(e) => update({ secteur: e.target.value })}>
          <option value="">Tous les secteurs</option>
          {sectors.filter((s) => s.is_active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select aria-label="Ville" className={selectClass} value={search.ville ?? ""} onChange={(e) => update({ ville: e.target.value })}>
          <option value="">Toutes les villes</option>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Stade" className={selectClass} value={search.stade ?? ""} onChange={(e) => update({ stade: e.target.value })}>
          <option value="">Tous les stades</option>
          {Object.entries(STAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Montant recherché" className={selectClass} value={search.montant ?? ""} onChange={(e) => update({ montant: e.target.value })}>
          <option value="">Tous les montants</option>
          {AMOUNT_RANGES.map((r) => <option key={r.id} value={r.id}>{r.label} FCFA</option>)}
        </select>
      </div>
      <div className="mt-4"><Notice>{DISCLAIMER}</Notice></div>
      <div className="mt-6">
        {data.items.length === 0 ? (
          <EmptyState title="Aucun projet ne correspond à ces critères">
            <Link to="/projets" className="font-medium text-primary underline">Réinitialiser les filtres</Link>
          </EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((p, i) => <ProjectCard key={p.id} item={p} eager={i < 2} />)}
          </div>
        )}
        <Pager page={data.page} hasMore={data.hasMore} onPage={(p) => update({ page: p })} />
      </div>
    </Page>
  );
}
