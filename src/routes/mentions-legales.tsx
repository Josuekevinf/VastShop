import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/mentions-legales")({
  head: () => legalHead("Mentions légales", "Éditeur, hébergeur et contact de la plateforme VastShop."),
  component: () => (
    <LegalPage title="Mentions légales">
      <ul>
        <li>Éditeur : à compléter (raison sociale, adresse, numéro RCCM).</li>
        <li>Responsable de la publication : à compléter.</li>
        <li>Contact : à compléter.</li>
        <li>Hébergement du site : GitHub Pages (GitHub, Inc.). Hébergement des données : Supabase (région à préciser).</li>
      </ul>
    </LegalPage>
  ),
});
