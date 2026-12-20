import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/avertissement-investisseurs")({
  head: () => legalHead("Avertissement aux investisseurs", "Informations importantes avant de contacter un porteur de projet sur VastShop."),
  component: () => (
    <LegalPage title="Avertissement aux investisseurs">
      <p>Les montants recherchés et les parts proposées sont publiés par les porteurs de projet. Ce sont des informations indicatives et non contractuelles.</p>
      <ul>
        <li>VastShop ne collecte aucun fonds, ne garantit aucun projet et ne fournit aucun conseil financier.</li>
        <li>La validation d'un projet atteste seulement que le dossier est complet ; elle ne juge pas sa rentabilité.</li>
        <li>Tout engagement se négocie directement avec le porteur, hors plateforme. Investir comporte un risque de perte partielle ou totale du capital.</li>
        <li>Vérifiez l'existence légale de l'entreprise (RCCM), rencontrez le porteur et faites-vous conseiller avant tout engagement.</li>
      </ul>
    </LegalPage>
  ),
});
