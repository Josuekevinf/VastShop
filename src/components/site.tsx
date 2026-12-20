import { Link } from "@tanstack/react-router";
import { BadgeCheck, Briefcase, Home, MessageCircle, PlusCircle, Tag, User } from "lucide-react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2 font-display text-xl font-bold tracking-tight text-primary", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary">
        <svg viewBox="0 0 64 64" className="size-5" aria-hidden="true">
          <path d="M10 16l22 34 22-34H42L32 33 22 16z" className="fill-gold" />
        </svg>
      </span>
      VastShop
    </Link>
  );
}

/** Number of unread messages, refreshed every 30 seconds while signed in. */
function useUnread() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["unread", user?.id ?? "none"],
    enabled: !!user,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("unread_count");
      if (error) throw error;
      return data ?? 0;
    },
  });
  return user ? (q.data ?? 0) : 0;
}

function UnreadDot({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span className="ml-1 inline-grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">{n > 99 ? "99+" : n}</span>;
}

const navLink = "rounded-md px-3 py-2 text-sm font-medium text-foreground/80 hover:bg-accent hover:text-foreground";
const navActive = { className: "bg-accent text-foreground" };

export function SiteHeader() {
  const { user, ready, hasRole } = useAuth();
  const unread = useUnread();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
        <Logo />
        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Navigation principale">
          <Link to="/annonces" className={navLink} activeProps={navActive}>Annonces</Link>
          <Link to="/projets" className={navLink} activeProps={navActive}>Projets à financer</Link>
          {user && <Link to="/messagerie" className={navLink} activeProps={navActive}>Messagerie<UnreadDot n={unread} /></Link>}
          {user && hasRole("admin") && <Link to="/admin" className={navLink} activeProps={navActive}>Admin</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild size="sm" className="hidden bg-gold text-gold-foreground hover:bg-gold/90 md:inline-flex">
            <Link to="/publier"><PlusCircle />Publier</Link>
          </Button>
          {ready && user ? (
            <Button asChild size="sm" variant="outline">
              <Link to="/compte"><User />Mon compte</Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to="/auth">Connexion</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

export function MobileNav() {
  const unread = useUnread();
  const item = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground";
  const active = { className: "text-primary" };
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background md:hidden" aria-label="Navigation mobile">
      <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}><Home className="size-5" />Accueil</Link>
      <Link to="/annonces" className={item} activeProps={active}><Tag className="size-5" />Annonces</Link>
      <Link to="/publier" className={cn(item, "text-gold-foreground")} activeProps={active}>
        <span className="-mt-5 grid size-10 place-items-center rounded-full bg-gold shadow-card"><PlusCircle className="size-5" /></span>Publier
      </Link>
      <Link to="/projets" className={item} activeProps={active}><Briefcase className="size-5" />Projets</Link>
      <Link to="/messagerie" className={item} activeProps={active}><span className="relative"><MessageCircle className="size-5" />{unread > 0 && <span className="absolute -right-1.5 -top-1 size-2.5 rounded-full bg-gold" />}</span>Messages</Link>
    </nav>
  );
}

export function SiteFooter() {
  const l = "hover:text-foreground hover:underline";
  return (
    <footer className="mt-16 border-t bg-card pb-20 md:pb-0">
      <div className="motif-band" aria-hidden="true" />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-muted-foreground sm:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs">
            Plateforme de mise en relation au Cameroun et en zone CEMAC. VastShop n'intervient pas dans les transactions et ne collecte aucun fonds.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="font-semibold text-foreground">Explorer</p>
          <Link to="/annonces" className={l}>Annonces</Link>
          <Link to="/projets" className={l}>Projets à financer</Link>
          <Link to="/publier" className={l}>Publier une annonce</Link>
          <Link to="/soumettre-projet" className={l}>Soumettre un projet</Link>
        </div>
        <div className="flex flex-col gap-2">
          <p className="font-semibold text-foreground">Informations</p>
          <Link to="/cgu" className={l}>Conditions générales d'utilisation</Link>
          <Link to="/confidentialite" className={l}>Politique de confidentialité</Link>
          <Link to="/avertissement-investisseurs" className={l}>Avertissement aux investisseurs</Link>
          <Link to="/mentions-legales" className={l}>Mentions légales</Link>
        </div>
      </div>
    </footer>
  );
}

export function VerifiedBadge({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground", className)}>
      <BadgeCheck className="size-3.5 text-primary" />
      {compact ? "Vérifié" : "Identité vérifiée"}
    </span>
  );
}

export function DemoBadge() {
  return <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Démonstration</span>;
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full max-w-6xl px-4 py-6 md:py-10", className)}>{children}</main>;
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  return (
    <div className={cn("rounded-lg border px-3 py-2 text-sm", tone === "warn" ? "border-gold/50 bg-gold-soft text-gold-foreground" : "bg-secondary text-secondary-foreground")}>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card px-4 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm shadow-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";

export function Field({ label, htmlFor, hint, children, className }: { label: string; htmlFor?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Pager({ page, hasMore, onPage }: { page: number; hasMore: boolean; onPage: (p: number) => void }) {
  if (page <= 1 && !hasMore) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-3">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Précédent</Button>
      <span className="text-sm text-muted-foreground">Page {page}</span>
      <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => onPage(page + 1)}>Suivant</Button>
    </div>
  );
}

export function Loading() {
  return <p className="py-10 text-center text-sm text-muted-foreground">Chargement…</p>;
}

export function TabNav<T extends string>({ items, current, onSelect }: { items: readonly { id: T; label: string }[]; current: T; onSelect: (id: T) => void }) {
  return (
    <div className="-mx-4 mb-6 overflow-x-auto px-4">
      <div role="tablist" className="flex w-max gap-1 rounded-lg bg-muted p-1">
        {items.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === current}
            onClick={() => onSelect(t.id)}
            className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium", t.id === current ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function StatusPill({ tone = "neutral", children }: { tone?: "neutral" | "ok" | "warn" | "bad"; children: ReactNode }) {
  const tones = { neutral: "bg-muted text-muted-foreground", ok: "bg-secondary text-primary", warn: "bg-gold-soft text-gold-foreground", bad: "bg-destructive/10 text-destructive" };
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

/** Shown when an action needs a role with a verified identity. */
export function RoleGate({ roleLabel, action, hasRole, verified }: { roleLabel: string; action: string; hasRole: boolean; verified: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-card">
      <p className="font-semibold">Pour {action}, deux étapes sont nécessaires :</p>
      <ol className="mt-3 grid gap-2 text-sm">
        <li>{hasRole ? "✓" : "1."} Activer le rôle « {roleLabel} » depuis votre compte.</li>
        <li>{verified ? "✓" : "2."} Faire vérifier votre identité (une seule fois par compte).</li>
      </ol>
      <Button asChild className="mt-4">
        <Link to="/compte" search={{ onglet: "verification" }}>Aller à mes rôles et à la vérification</Link>
      </Button>
    </div>
  );
}
