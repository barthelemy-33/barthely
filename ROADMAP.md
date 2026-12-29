# Feuille de route

Ce qui est prévu pour Barthely, par ordre de priorité.

## Mise en ligne

- [x] Base de données sur Neon
- [x] Emails avec Brevo
- [x] Site sur Render
- [x] Connexion avec Google : identifiants, adresses de redirection et publication
- [x] Vérifier que la limite par adresse IP distingue bien les visiteurs (`TRUST_PROXY_HOPS`)
- [x] Refaire les captures du README avec l'adresse du site en ligne

## Prochaines fonctionnalités

- [ ] **File d'attente pour les webhooks** : aujourd'hui, un message peut se perdre si le serveur
      redémarre pendant l'envoi

## Déjà fait

- [x] Guides de lancement, de changement de domaine et de sauvegarde
- [x] Inscrits revenus la semaine suivante, dans l'administration
- [x] Une seule variable pour l'adresse du site, et anciens liens gardés après un changement
- [x] Accueil lisible sans JavaScript et fichiers gardés en mémoire pour les réseaux lents
- [x] Avertissement avant de télécharger un QR code sans compte
- [x] Liens WhatsApp avec un message déjà écrit
- [x] Pages Confidentialité, Conditions et Contact, et signalement des liens dangereux
- [x] Mots de passe de 8 caractères minimum, sans bloquer les anciens comptes
- [x] Codes courts jamais réattribués, codes réservés et liens vers Barthely refusés
- [x] Test de vulnérabilité : sessions, fichiers, essais de mot de passe et en-têtes de sécurité
- [x] Liens courts et QR codes, avec ou sans compte
- [x] Historique : copier, modifier et supprimer ses liens
- [x] Statistiques de clics : visites par lien et par jour, avec un graphique
- [x] QR codes personnalisés : motifs, coins, couleurs, cadres et logo, icône ou texte au centre
- [x] Liens et QR codes séparés, avec un accueil après la connexion
- [x] Page « Analyses » : clics et scans par période, comparaison et liens les plus visités
- [x] Page de détails pour chaque lien et chaque QR code
- [x] Fenêtre de félicitations après la création d'un lien ou d'un QR code
- [x] Appareils et sources des visites, sans adresse IP ni cookie
- [x] Étiquettes pour ranger ses liens et ses QR codes, avec un filtre
- [x] Titres pour les liens et les QR codes, sur le site et dans l'API
- [x] Emails aux couleurs de Barthely, avec une version en texte simple
- [x] Nouvelles pages d'inscription, de connexion, de profil et d'erreur
- [x] Nouvelle page d'accueil publique, avec des animations
- [x] Page d'administration : chiffres du site, recherche et blocage des liens
- [x] Recherche, tri et pagination dans les listes
- [x] Liens qui expirent ou protégés par un mot de passe
- [x] Comptes, mot de passe oublié et connexion avec Google
- [x] Adresse email confirmée par un code à l'inscription
- [x] URL longues, jusqu'à 2 048 caractères
- [x] Police installée dans le projet, au lieu d'être chargée depuis un autre site
- [x] API avec clés, webhooks signés et page de documentation
- [x] Validation, protection CSRF et limites de requêtes
- [x] Passage à AdonisJS 7 : `npm audit` ne signale plus aucune vulnérabilité
- [x] Tests automatiques, lancés par GitHub à chaque envoi
