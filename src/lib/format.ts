import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type KycStatus = Database["public"]["Enums"]["kyc_status"];
export type ProjectStatus = Database["public"]["Enums"]["project_status"];
export type ProjectStage = Database["public"]["Enums"]["project_stage"];
export type ListingStatus = Database["public"]["Enums"]["listing_status"];

export const DISCLAIMER =
  "Information indicative, non contractuelle. VastShop ne collecte aucun fonds.";
export const SAFETY_NOTICE =
  "Ne versez jamais d'argent avant d'avoir vérifié le produit ou la personne. VastShop n'intervient pas dans les transactions.";

export const CITIES = [
  "Yaoundé", "Douala", "Bafoussam", "Garoua", "Bamenda", "Maroua", "Ngaoundéré", "Bertoua",
  "Ebolowa", "Buea", "Limbé", "Kribi", "Kumba", "Nkongsamba", "Edéa", "Dschang", "Foumban",
];
export const COUNTRIES = ["Cameroun", "Gabon", "Congo", "Tchad", "République centrafricaine", "Guinée équatoriale"];

export function formatFCFA(n: number | null | undefined): string {
  if (n == null) return "—";
  return `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
}

export function priceLabel(price: number | null, mode: string): string {
  if (mode === "sur_devis") return "Sur devis";
  if (price == null) return "Prix à discuter";
  return formatFCFA(price);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export function ageLabel(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return "moins d'une heure";
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "1 jour" : `${d} jours`;
}

export const ROLE_LABELS: Record<AppRole, string> = {
  client: "Client",
  vendeur: "Vendeur",
  porteur_projet: "Porteur de projet",
  investisseur: "Investisseur",
  admin: "Administrateur",
};

export const KYC_LABELS: Record<KycStatus, string> = {
  non_soumis: "Non soumise",
  en_attente: "En attente de vérification",
  valide: "Identité vérifiée",
  rejete: "Rejetée",
  a_completer: "À compléter",
};

export const STAGE_LABELS: Record<ProjectStage, string> = {
  idee: "Idée",
  demarrage: "Démarrage",
  en_activite: "En activité",
  croissance: "Croissance",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  brouillon: "Brouillon",
  en_validation: "En validation",
  a_completer: "À compléter",
  publie: "Publié",
  rejete: "Rejeté",
  cloture: "Clôturé",
};

export const COUNTERPART_LABELS: Record<string, string> = {
  parts: "Parts proposées",
  pret: "Prêt",
  partenariat: "Partenariat",
  autre: "Autre contrepartie",
};

export function counterpartText(type: string, percent: number | null, note: string): string {
  if (type === "parts") return percent != null ? `${Number(percent)} %` : "À préciser";
  const base = COUNTERPART_LABELS[type] ?? "Autre";
  return note ? `${base} — ${note}` : base;
}

export const AMOUNT_RANGES = [
  { id: "1", label: "Moins de 5 millions", min: 0, max: 5_000_000 },
  { id: "2", label: "5 à 20 millions", min: 5_000_000, max: 20_000_000 },
  { id: "3", label: "20 à 50 millions", min: 20_000_000, max: 50_000_000 },
  { id: "4", label: "Plus de 50 millions", min: 50_000_000, max: null },
] as const;

/** Rule: a listing is expired once its expiry date has passed (60 days after publication or renewal). */
export function listingState(l: { status: ListingStatus; expires_at: string }, now = Date.now()):
  "active" | "suspendue" | "expiree" | "vendue" {
  if (l.status === "vendue") return "vendue";
  if (l.status === "suspendue") return "suspendue";
  return new Date(l.expires_at).getTime() <= now ? "expiree" : "active";
}

/** Rule: WhatsApp link (wa.me) with a pre-filled message; only digits are kept in the number. */
export function whatsappLink(number: string | null | undefined, message: string): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  const full = digits.length === 9 ? `237${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

export function whatsappShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e && typeof e.message === "string") return e.message;
  return "Une erreur est survenue. Veuillez réessayer.";
}

/** Demo images are stored as "demo/x.svg" and served from the site itself; uploaded images are full links. */
export function mediaUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url)) return url;
  return `${import.meta.env.BASE_URL}${url.replace(/^\//, "")}`;
}
