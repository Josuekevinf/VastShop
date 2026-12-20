# VastShop

Plateforme de mise en relation au Cameroun et en zone CEMAC : petites annonces de biens et de services, et vitrine de projets d'entrepreneurs qui cherchent des financements. VastShop ne gère ni paiement ni collecte de fonds.

- **Site** : application React (Vite, TanStack Router, Tailwind), hébergée gratuitement sur **GitHub Pages**.
- **Données** : **Supabase** (offre gratuite) pour les comptes, la base PostgreSQL et le stockage des fichiers. Les règles d'accès sont appliquées par la base elle-même, pas par le navigateur.

---

## Mise en ligne en 4 étapes (environ 20 minutes)

### 1. Créer la base de données Supabase

1. Créez un compte sur [supabase.com](https://supabase.com), puis **New project**. Choisissez la région la plus proche (par exemple *West EU*) et notez le mot de passe de la base.
2. Ouvrez **SQL Editor** > **New query**, collez **tout** le contenu de `supabase/installation.sql`, puis cliquez sur **Run**. Le script crée les tables, les règles d'accès, les espaces de stockage et les fonctions.
3. *(Facultatif)* Pour afficher des annonces et des projets de démonstration, faites de même avec `supabase/seed_demo.sql`. Pour les retirer plus tard : `delete from public.profiles where is_demo;`
4. Dans **Project Settings** > **API**, notez :
   - l'**URL du projet** (`https://xxxx.supabase.co`) ;
   - la **clé publique** (`anon` / *publishable*). Elle peut figurer dans le site : ce sont les règles de la base qui protègent les données. N'utilisez **jamais** la clé `service_role` dans le site.

### 2. Mettre le code sur GitHub

1. Sur GitHub, créez un dépôt, par exemple `vastshop` (public, ou privé si votre offre GitHub permet Pages sur un dépôt privé).
2. Envoyez le contenu de ce dossier dans le dépôt :
   ```bash
   git init
   git add .
   git commit -m "VastShop"
   git branch -M main
   git remote add origin https://github.com/<votre-compte>/vastshop.git
   git push -u origin main
   ```
   Sans ligne de commande : sur la page du dépôt vide, **uploading an existing file**, puis glissez tous les fichiers et dossiers (y compris le dossier caché `.github`).

### 3. Configurer GitHub

1. **Settings** > **Secrets and variables** > **Actions** > **New repository secret**, créez deux secrets :
   - `VITE_SUPABASE_URL` : l'URL du projet Supabase ;
   - `VITE_SUPABASE_PUBLISHABLE_KEY` : la clé publique.
2. **Settings** > **Pages** > **Source** : choisissez **GitHub Actions**.
3. Onglet **Actions** : le déploiement démarre à chaque envoi sur `main`. Relancez-le avec **Run workflow** si besoin. Le site est publié à l'adresse `https://<votre-compte>.github.io/vastshop/`.

Le chemin du site est calculé automatiquement à partir du nom du dépôt. Avec un domaine personnalisé (par exemple `vastshop.cm`), ajoutez une **variable** (onglet *Variables*) `BASE_PATH` avec la valeur `/`.

### 4. Relier Supabase au site et créer l'administrateur

1. Dans Supabase, **Authentication** > **URL Configuration** :
   - **Site URL** : `https://<votre-compte>.github.io/vastshop/`
   - **Redirect URLs** : ajoutez `https://<votre-compte>.github.io/vastshop/**` (et `http://localhost:5173/**` pour travailler en local).
   Sans ce réglage, les liens de confirmation d'e-mail et de réinitialisation du mot de passe ne fonctionnent pas.
2. Inscrivez-vous sur le site avec votre adresse, puis confirmez l'e-mail.
3. Dans **SQL Editor**, exécutez :
   ```sql
   select public.grant_admin('votre-adresse@exemple.com');
   ```
   Le menu **Admin** apparaît après reconnexion. Pour publier vous-même une annonce, validez votre propre identité dans l'onglet **Identités** de l'administration.

*(Conseillé)* Dans **Authentication** > **Email Templates**, traduisez en français les e-mails de confirmation et de réinitialisation.

---

## Fonctionnalités

| Rôle | Ce qu'il peut faire |
| --- | --- |
| Client (par défaut) | Consulter, rechercher et filtrer, favoris, contacter un vendeur, signaler |
| Vendeur (identité vérifiée) | Publier jusqu'à 8 photos par annonce, modifier, suspendre, marquer vendu, renouveler (60 jours), voir vues et contacts |
| Porteur de projet | Préparer un brouillon ; après vérification d'identité, soumettre le projet et le business plan (PDF) ; suivre les vues, téléchargements et investisseurs intéressés |
| Investisseur (identité vérifiée) | Lire les dossiers complets, accepter l'engagement de confidentialité, télécharger le business plan, contacter le porteur, suivre un projet |
| Administrateur | Vérifier les identités (consultations journalisées), valider ou rejeter les projets, traiter les signalements, suspendre ou bannir, gérer catégories et secteurs, statistiques |

Autres points : un compte unique avec plusieurs rôles, une messagerie interne avec blocage et signalement, des boutons WhatsApp, la réinitialisation du mot de passe, des photos compressées dans le navigateur pour économiser les données mobiles, et un affichage pensé d'abord pour le téléphone.

**Préparé pour la monétisation (non actif)** : les champs `is_featured` / `featured_until` des annonces et des projets (les éléments mis en avant passent déjà en tête des listes) et le champ `subscription_tier` des profils. Seul un administrateur peut les modifier.

---

## Travailler en local

```bash
npm install
cp .env.example .env.local   # puis renseignez l'URL et la clé Supabase
npm run dev                  # http://localhost:5173
npm run build                # vérifie les types et produit le dossier dist/
```

## Structure

```
src/routes/                 pages (une page = un fichier)
  _authenticated/           pages réservées aux comptes connectés : compte, publier, soumettre-projet, messagerie, admin
src/components/             en-tête, pied de page, cartes, éléments d'interface
src/lib/                    requêtes, mise en forme, envoi de fichiers
supabase/installation.sql   base complète en un seul script (assemblage des fichiers de migrations/)
supabase/seed_demo.sql      données de démonstration facultatives
.github/workflows/          déploiement automatique sur GitHub Pages
```

## À savoir

- **Supabase gratuit** : un projet sans activité pendant 7 jours est mis en pause. On le relance d'un clic depuis le tableau de bord. Les limites gratuites sont de 500 Mo de base et 1 Go de fichiers.
- **E-mails** : le service d'envoi intégré à Supabase est limité à quelques e-mails par heure. Avant le lancement public, branchez un service SMTP (Brevo, Resend…) dans **Project Settings** > **Authentication** > **SMTP**.
- **Juridique** : les pages CGU, confidentialité, avertissement aux investisseurs et mentions légales contiennent un texte provisoire. Faites-les valider (règlement COSUMAF sur le financement participatif, loi n° 2024/017 sur les données personnelles).
