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

- [ ] **API et webhooks** : connecter Barthely à d'autres applications

## Technique

- [ ] Accepter les URL de plus de 255 caractères
- [ ] Installer la police dans le projet, au lieu de la charger depuis un autre site

## Déjà fait

- [x] Liens courts et QR codes, avec ou sans compte
- [x] Historique : copier, modifier et supprimer ses liens
- [x] Statistiques de clics : visites par lien et par jour, avec un graphique
- [x] QR codes personnalisés : couleurs et logo au centre
- [x] Page d'administration : chiffres du site, recherche et blocage des liens
- [x] Recherche, tri et pagination dans « Mes liens »
- [x] Liens qui expirent ou protégés par un mot de passe
- [x] Comptes, mot de passe oublié et connexion avec Google
- [x] Adresse email confirmée par un code à l'inscription
- [x] Validation, protection CSRF et limites de requêtes
- [x] Passage à AdonisJS 7 : `npm audit` ne signale plus aucune vulnérabilité
- [x] Tests automatiques, lancés par GitHub à chaque envoi
