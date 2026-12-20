import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, Briefcase, Handshake, ShieldCheck, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingCard, ProjectCard } from "@/components/cards";
import { EmptyState } from "@/components/site";
import { homeQuery } from "@/lib/queries";
import { DISCLAIMER } from "@/lib/format";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VastShop — Annonces et projets à financer au Cameroun" },
      { name: "description", content: "Achetez, vendez et découvrez des projets d'entrepreneurs camerounais en recherche de financement. Mise en relation gratuite, profils à l'identité vérifiée." },
      { property: "og:title", content: "VastShop — Annonces et projets à financer au Cameroun" },
      { property: "og:description", content: "Petites annonces de biens et services, et vitrine de projets d'entrepreneurs en zone CEMAC." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: HomePage,
});

function HomePage() {
  const { data } = useSuspenseQuery(homeQuery);
  return (
    <div>
      <section className="bg-primary text-primary-foreground">
        <div className="motif-diamonds">
          <div className="mx-auto max-w-6xl px-4 py-10 md:py-16">
            <p className="text-sm font-medium text-gold">Cameroun · Zone CEMAC</p>
            <h1 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight md:text-5xl">
              Le bon contact, pour vendre, acheter et faire grandir vos projets.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-primary-foreground/80 md:text-base">
              VastShop met en relation acheteurs, vendeurs, entrepreneurs et investisseurs. Gratuit, sans intermédiaire, avec des profils à l'identité vérifiée.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 md:max-w-3xl">
              <Link to="/annonces" className="group rounded-xl bg-background p-4 text-foreground shadow-card transition-transform hover:-translate-y-0.5">
                <span className="grid size-10 place-items-center rounded-lg bg-secondary text-primary"><Tag className="size-5" /></span>
                <span className="mt-3 flex items-center gap-1 font-display text-lg font-bold">Annonces <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
                <span className="mt-1 block text-sm text-muted-foreground">Biens et services près de chez vous : téléphones, véhicules, mobilier, prestations…</span>
              </Link>
              <Link to="/projets" className="group rounded-xl bg-gold p-4 text-gold-foreground shadow-card transition-transform hover:-translate-y-0.5">
                <span className="grid size-10 place-items-center rounded-lg bg-background/60"><Briefcase className="size-5" /></span>
                <span className="mt-3 flex items-center gap-1 font-display text-lg font-bold">Projets à financer <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
                <span className="mt-1 block text-sm text-gold-foreground/80">Découvrez des entrepreneurs qui recherchent des partenaires financiers.</span>
              </Link>
            </div>
          </div>
        </div>
        <div className="motif-band" aria-hidden="true" />
      </section>

      <div className="mx-auto max-w-6xl px-4">
        <section className="py-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 className="text-xl font-bold md:text-2xl">Dernières annonces</h2>
            <Link to="/annonces" className="shrink-0 text-sm font-medium text-primary hover:underline">Tout voir</Link>
          </div>
          {data.listings.length === 0 ? (
            <EmptyState title="Aucune annonce pour le moment">Soyez le premier à publier.</EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              {data.listings.map((l, i) => <ListingCard key={l.id} item={l} eager={i < 2} />)}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="grid gap-6 p-6 md:grid-cols-[1.1fr_1fr] md:p-10">
            <div>
              <p className="text-sm font-semibold text-gold-foreground">Entrepreneuriat</p>
              <h2 className="mt-1 text-2xl font-bold md:text-3xl">Vous portez un projet ? Faites-le connaître à ceux qui peuvent l'accompagner.</h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Présentez votre activité, votre équipe et vos besoins. Après validation, votre projet devient visible. Le dossier complet et le business plan restent réservés aux investisseurs à l'identité vérifiée, sous engagement de confidentialité.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button asChild><Link to="/soumettre-projet">Soumettre un projet</Link></Button>
                <Button asChild variant="outline"><Link to="/projets">Parcourir les projets</Link></Button>
              </div>
            </div>
            <ol className="grid gap-3 text-sm">
              {[
                ["1", "Créez votre compte", "Un seul compte pour vendre, présenter un projet ou rechercher des opportunités."],
                ["2", "Faites vérifier votre identité", "Une seule fois, pour tous vos rôles. Le badge rassure vos interlocuteurs."],
                ["3", "Publiez et échangez", "Messagerie interne ou WhatsApp. Les transactions se font hors plateforme."],
              ].map(([n, t, d]) => (
                <li key={n} className="flex gap-3 rounded-xl bg-muted p-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-display font-bold text-primary-foreground">{n}</span>
                  <span><span className="block font-semibold">{t}</span><span className="text-muted-foreground">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="py-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 className="text-xl font-bold md:text-2xl">Derniers projets</h2>
            <Link to="/projets" className="shrink-0 text-sm font-medium text-primary hover:underline">Tout voir</Link>
          </div>
          {data.projects.length === 0 ? (
            <EmptyState title="Aucun projet publié pour le moment" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.projects.map((p) => <ProjectCard key={p.id} item={p} />)}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">{DISCLAIMER}</p>
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          {[
            [BadgeCheck, "Identités vérifiées", "Vendeurs, porteurs de projet et investisseurs font vérifier leur identité avant d'agir."],
            [Handshake, "Mise en relation uniquement", "Aucun paiement, aucune collecte de fonds : vous traitez directement entre vous."],
            [ShieldCheck, "Restez vigilant", "Ne versez jamais d'argent avant d'avoir vérifié le produit ou la personne."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof BadgeCheck;
            return (
              <div key={t as string} className="rounded-xl border bg-card p-4">
                <I className="size-6 text-primary" />
                <p className="mt-2 font-semibold">{t as string}</p>
                <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
