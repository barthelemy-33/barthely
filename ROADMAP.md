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

- [ ] **Statistiques de clics** : visites par lien et par jour, avec un graphique
- [ ] **QR codes personnalisés** : couleurs et logo au centre
- [ ] **Page d'administration** : voir tous les liens et bloquer un lien dangereux
- [ ] **Recherche et pagination** dans « Mes liens »
- [ ] **Liens qui expirent** ou protégés par un mot de passe

## Technique

- [ ] Lancer les tests sur GitHub à chaque envoi, avec un badge dans le README
- [ ] Vérifier l'adresse email à l'inscription
- [ ] Accepter les URL de plus de 255 caractères
- [ ] Installer la police dans le projet, au lieu de la charger depuis un autre site
- [ ] Passer à AdonisJS 7, pour corriger les dernières vulnérabilités signalées par `npm audit`

## Déjà fait

- [x] Liens courts et QR codes, avec ou sans compte
- [x] Historique : copier, modifier et supprimer ses liens
- [x] Comptes, mot de passe oublié et connexion avec Google
- [x] Validation, protection CSRF et limites de requêtes
- [x] Tests automatiques
