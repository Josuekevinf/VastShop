import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/cgu")({
  head: () => legalHead("Conditions générales d'utilisation", "Règles d'utilisation de la plateforme VastShop."),
  component: () => (
    <LegalPage title="Conditions générales d'utilisation">
      <h2>1. Objet</h2>
      <p>VastShop est une plateforme de mise en relation entre vendeurs et clients d'une part, porteurs de projet et investisseurs d'autre part. Elle n'intervient pas dans les transactions, n'encaisse aucun paiement et ne collecte aucun fonds.</p>
      <h2>2. Compte et vérification d'identité</h2>
      <ul>
        <li>Chaque personne dispose d'un seul compte, sur lequel elle peut activer plusieurs rôles.</li>
        <li>Publier une annonce, soumettre un projet ou consulter un dossier complet exige une identité vérifiée.</li>
        <li>L'utilisateur garantit l'exactitude des informations et des pièces qu'il fournit.</li>
      </ul>
      <h2>3. Contenus interdits</h2>
      <p>Produits illégaux ou contrefaits, armes, médicaments, promesses de gains garantis, schémas pyramidaux, annonces trompeuses ou en double. VastShop peut masquer tout contenu signalé et suspendre ou bannir un compte.</p>
      <h2>4. Responsabilité</h2>
      <p>Les utilisateurs sont seuls responsables de leurs annonces, projets et échanges. La validation d'un projet atteste que le dossier est complet, pas que le projet est rentable.</p>
      <h2>5. Gratuité et évolution des services</h2>
      <p>L'utilisation de VastShop est actuellement gratuite. Certains services (mise en avant, abonnements) pourront devenir payants ; les utilisateurs en seront informés avec un préavis avant leur activation.</p>
    </LegalPage>
  ),
});
