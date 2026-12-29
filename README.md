# Barthely — raccourcisseur d'URL et QR codes

[![Tests](https://github.com/barthelemy-33/barthely/actions/workflows/tests.yml/badge.svg)](https://github.com/barthelemy-33/barthely/actions/workflows/tests.yml)

Colle une URL longue, obtiens un lien court ou un QR code, sans créer de compte.
Avec un compte, tu suis les clics et les scans, et tu peux changer la destination
**sans réimprimer le QR code**.

**Site en ligne : <https://barthely.onrender.com>** (hébergement gratuit : après une période sans
visite, la première page peut mettre une minute à s'ouvrir)

![Page d'accueil](docs/accueil.png)

## Fonctionnalités

- **Liens courts** avec un code automatique de 6 caractères ou un code au choix
- **Titres et étiquettes** pour reconnaître et ranger ses liens, avec un filtre par étiquette
- **Adresses longues** acceptées, jusqu'à 2 048 caractères
- **QR codes** à télécharger en PNG, rangés à part des liens courts
- **QR codes personnalisés** : motifs, formes des coins, couleurs, cadre avec un texte, et logo, icône
  ou mot au centre, avec aperçu immédiat
- **Utilisable sans compte** : les liens créés avant l'inscription rejoignent ensuite l'historique
- **Espace personnel** : un accueil après la connexion, une page « Liens » et une page « QR codes »
- **Historique** : rechercher, trier, copier, modifier et supprimer ses liens
- **Liens temporaires ou protégés** : une date de fin et un mot de passe, au choix, pour les liens
  créés avec un compte
- **Analyses** : clics et scans sur 7, 30 ou 90 jours, comparés à la période d'avant, avec les
  liens les plus visités
- **Liens WhatsApp** : un numéro et un message déjà écrit, avec un lien court et un QR code
- **Signalement** d'un lien dangereux par tout le monde, traité dans l'administration
- **Appareils et sources** : mobile, tablette ou ordinateur, et Facebook, Google, QR code…
- **Page de détails** pour chaque lien et chaque QR code : réglages, partage et ses propres analyses
- **Comptes** : inscription confirmée par un code envoyé par email, connexion par mot de passe ou avec Google, profil, mot de passe
  oublié par email
- **API et webhooks** : gérer ses liens depuis un autre programme, et être prévenu quand ils
  changent ([documentation](https://barthely.onrender.com/api))
- **Administration** (`/admin`) : clients, liens, QR codes, clics et scans avec leur date,
  disponibilité du site, recherche dans tous les liens et blocage de ceux qui sont dangereux
- Interface adaptée au mobile

| Liens                                 | QR codes                                |
| ------------------------------------- | --------------------------------------- |
| ![Page des liens](docs/mes-liens.png) | ![Page des QR codes](docs/qr-codes.png) |

| Analyses                                | Inscription                                 |
| --------------------------------------- | ------------------------------------------- |
| ![Page des analyses](docs/analyses.png) | ![Page d'inscription](docs/inscription.png) |

Les chiffres de ces captures sont des exemples.

## Technologies

| Rôle            | Outil                                                 |
| --------------- | ----------------------------------------------------- |
| Serveur         | [AdonisJS 7](https://adonisjs.com) et TypeScript      |
| Base de données | PostgreSQL avec Lucid                                 |
| Pages           | Edge, Tailwind CSS 4 et JavaScript, compilés par Vite |
| Tests           | Japa                                                  |

## Choix techniques

- **Validation côté serveur** de toutes les données, avec des messages en français. Seules les
  adresses `http(s)` sont acceptées, et les codes qui masqueraient une page (`login`, `profile`…)
  sont réservés.
- **Chaque lien appartient à son auteur** : personne d'autre ne peut le modifier ni le supprimer.
- **Mots de passe** de 8 caractères minimum, hachés avec scrypt. Le jeton de réinitialisation est haché en base, expire
  après une heure et ne sert qu'une fois.
- **Déconnexion réelle** : la base retient les connexions en cours, donc une session copiée ne marche
  plus après la déconnexion. Changer de mot de passe déconnecte les autres appareils.
- **Navigateur** : une politique de sécurité (CSP) refuse tout script étranger, et les pages privées
  ne restent pas en mémoire après la déconnexion.
- **Aucun fichier accepté** par le serveur, pour que personne ne puisse remplir son disque.
- **« Mot de passe oublié »** répond toujours la même chose, pour ne pas révéler qui a un compte.
- **Connexion avec Google** : un compte existant n'est jamais relié automatiquement par son email,
  car les plus anciens comptes n'ont pas confirmé la leur. Il faut se connecter, puis le relier.
  Un nouveau compte n'est créé que depuis la page d'inscription, jamais depuis la connexion.
- **Adresse email confirmée** : sans le code à 6 chiffres, le compte ne peut pas se connecter. Le
  code est haché, expire après 15 minutes, et 5 erreurs obligent à en demander un autre (5 envois
  par heure).
- **Statistiques sans données personnelles** : de simples compteurs par lien et par jour, sans
  adresse IP ni cookie. La source est choisie dans une liste fermée (Facebook, Google, autre site…) :
  l'adresse de la page d'origine n'est jamais gardée. Les robots connus et les aperçus de messageries ne sont pas comptés.
- **QR codes toujours lisibles** : le serveur refuse les couleurs trop proches, et le code corrige
  jusqu'à 30 % d'erreurs pour compenser la partie cachée par le logo. Le même fichier dessine
  l'aperçu et le résultat, qui sont donc toujours identiques.
- **Un code court ne sert qu'une fois** : supprimé ou changé, il n'est plus jamais redonné, même si le
  compte est effacé. Un QR code imprimé ne peut donc pas ouvrir le site d'un inconnu.
- **Un lien bloqué garde son code** : son propriétaire ne peut ni le modifier, ni le supprimer pour
  reprendre la même adresse.
- **Un lien expiré n'est pas supprimé** : il marche jusqu'à la fin du jour choisi, à l'heure de
  Kinshasa, puis garde ses statistiques. Repousser la date le rouvre.
- **Lien protégé** : son mot de passe est haché, la page qui le demande ne montre pas la destination,
  et la visite ne compte qu'après le bon mot de passe.
- **Animations discrètes** en CSS, désactivées pour les personnes qui ont réduit les animations sur
  leur appareil.
- **Aucun appel à un autre site** pour afficher les pages : la police est servie par Barthely.
- **Clés d'API** montrées une seule fois et hachées en base. L'API ne lit jamais les cookies, et le
  lien d'un autre répond « 404 », pour ne pas révéler qu'il existe.
- **Webhooks signés** (HMAC SHA-256), avec deux nouveaux essais en cas d'échec. En production, le
  serveur refuse d'appeler une adresse interne, même cachée derrière un nom de domaine.
- **Changement de domaine sans casse** : les liens et QR codes de l'ancienne adresse s'ouvrent encore
  directement, et ses autres pages mènent à la nouvelle.
- **Protection CSRF** sur tous les formulaires.
- **Limites de requêtes** : 20 liens par heure et par adresse IP sans compte, 100 par utilisateur
  connecté, 60 requêtes d'API par minute, 20 actions de compte par quart d'heure et par adresse IP, et 10 mots de passe faux par
  quart d'heure pour un même lien et une même adresse IP.

## Installation

Il faut Node.js 24 et PostgreSQL.

```bash
git clone <adresse-du-dépôt>
cd <dossier-du-dépôt>
npm ci
cp .env.example .env
node ace generate:key
```

Remplis ensuite `.env` avec les accès à ta base et à ton serveur d'email, crée la base, puis :

```bash
node ace migration:run
npm run dev
```

L'application est sur <http://localhost:3333>.

### Variables à connaître

| Variable                                        | Rôle                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `APP_URL`                                       | Seule adresse du site : liens, QR codes, emails et pages                |
| `TRUST_PROXY_HOPS`                              | Nombre de proxys devant l'app en production (`3` sur Render)            |
| `MAIL_MAILER`                                   | `smtp`, ou `brevo` pour envoyer par l'API de Brevo avec `BREVO_API_KEY` |
| `SMTP_*`                                        | Accès au serveur d'email quand `MAIL_MAILER=smtp`                       |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`      | Connexion avec Google ; sans elles, le bouton est masqué                |
| `UPTIMEROBOT_API_KEY`, `UPTIMEROBOT_MONITOR_ID` | Disponibilité affichée dans l'administration (facultatif)               |

### Devenir administrateur

Le rôle ne se donne pas depuis le site. Dans la base de données :

```sql
UPDATE users SET role = 'administrateur' WHERE email = 'ton-adresse@exemple.com';
```

## Tests

Les tests utilisent une base séparée, `barthely_test`, à créer une seule fois :

```bash
createdb barthely_test
npm test
```

Ils refusent de démarrer si le nom de la base ne finit pas par `_test`.

GitHub les lance aussi à chaque envoi sur `main` : voir [tests.yml](.github/workflows/tests.yml).

## Mise en production

```bash
npm ci
npm run build
cd build
npm ci --omit=dev
node ace migration:run --force
node bin/server.js
```

Les variables d'environnement doivent être définies sur le serveur, avec `NODE_ENV=production`.

### Render et Neon

Le fichier [render.yaml](render.yaml) décrit tout le service. Sur Render, choisis
**New > Blueprint**, sélectionne le dépôt, puis donne les accès à la base Neon et au service
d'email. L'adresse du site est détectée automatiquement et les migrations se lancent au démarrage.
La route `GET /health` répond `{"status":"ok"}` quand l'application tourne.

### Guides

- [Liste de vérification et changement de domaine](docs/lancement.md)
- [Sauvegarder et restaurer la base](docs/sauvegarde.md)

## Structure

```text
app/controllers   actions des routes
app/services      liens, webhooks, statistiques, QR codes, jetons de réinitialisation
app/validators    règles de validation
resources/views   pages et composants Edge
resources/js      JavaScript des pages
start             routes, limites, messages de validation
public            images servies telles quelles
tests             tests unitaires et fonctionnels
```

## Et après ?

Les prochaines étapes sont dans la [feuille de route](ROADMAP.md).

## Auteur

Conçu et développé par Barthe Nsiala, dans le cadre de la formation Kadea Academy.
