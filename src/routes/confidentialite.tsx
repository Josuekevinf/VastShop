import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/confidentialite")({
  head: () => legalHead("Politique de confidentialité", "Comment VastShop traite et protège vos données personnelles."),
  component: () => (
    <LegalPage title="Politique de confidentialité">
      <p>VastShop traite vos données dans le respect de la loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun.</p>
      <h2>Données collectées</h2>
      <ul>
        <li>Compte : nom, prénom, e-mail, téléphone, ville, pays, numéro WhatsApp (affiché seulement si vous le choisissez).</li>
        <li>Vérification d'identité : CNI ou passeport, plan de localisation, selfie.</li>
        <li>Activité : annonces, projets, messages, favoris, signalements.</li>
      </ul>
      <h2>Finalités</h2>
      <p>Créer et sécuriser votre compte, vérifier votre identité, permettre la mise en relation et lutter contre la fraude.</p>
      <h2>Conservation et sécurité</h2>
      <p>Les pièces d'identité et les business plans sont conservés dans un espace privé, accessible uniquement à leur propriétaire et aux administrateurs ; chaque consultation par un administrateur est journalisée. Durée de conservation : à préciser.</p>
      <h2>Vos droits</h2>
      <p>Vous pouvez accéder à vos données, les rectifier ou demander leur suppression en écrivant à l'adresse de contact indiquée dans les mentions légales.</p>
    </LegalPage>
  ),
});
