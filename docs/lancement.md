# Lancement et changement de domaine

## Liste de vérification

### Variables sur Render

Dans **Environment**. Ne copie jamais leurs valeurs dans un message ou une capture.

- [ ] `NODE_ENV` = `production`, `HOST` = `0.0.0.0`, `TZ` = `UTC`, `SESSION_DRIVER` = `cookie`
- [ ] `APP_KEY` est remplie, et une copie est dans un gestionnaire de mots de passe
- [ ] `TRUST_PROXY_HOPS` = `3`
- [ ] `DB_HOST` (sans `-pooler`), `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`, `DB_SSL` = `true`
- [ ] `MAIL_MAILER` = `brevo`, `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `BREVO_API_KEY`
- [ ] `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`
- [ ] `APP_URL` : absente avec l'adresse `onrender.com`, obligatoire avec ton propre domaine
- [ ] `SHORT_DOMAIN` n'existe plus : supprime-la si elle est encore là

### Base et migrations

- [ ] Une sauvegarde récente existe et a été essayée : voir [sauvegarde.md](sauvegarde.md)
- [ ] Les journaux de Render montrent les migrations sans erreur, puis le démarrage
- [ ] `/health` répond `{"status":"ok"}`

### Essais, sur un vrai téléphone

- [ ] **Inscription** : le code à 6 chiffres arrive (regarde aussi les spams)
- [ ] **Mot de passe oublié** : l'email arrive et son lien ouvre la bonne adresse
- [ ] **Google** : connexion avec un compte Google
- [ ] **Lien court** : création sans compte, puis avec un compte
- [ ] **Redirection** : le lien ouvre le bon site
- [ ] **WhatsApp** : le lien ouvre la bonne discussion, avec le message
- [ ] **QR code** : télécharge-le, imprime-le, scanne-le avec deux téléphones différents
- [ ] **Statistiques** : le clic et le scan apparaissent dans les analyses du lien
- [ ] **Modification** : change la destination, puis scanne le même QR code imprimé
- [ ] **Contact** : l'adresse email affichée est la bonne et reçoit les messages
- [ ] **Administration** : les chiffres s'affichent, et un lien de test se bloque puis se débloque

## Passer à son propre domaine

À faire de préférence **avant** que des clients impriment leurs QR codes. L'ordre est important :
changer `APP_URL` trop tôt enverrait les visiteurs vers une adresse qui ne marche pas encore.

1. Achète le domaine et active son renouvellement automatique : s'il expire, tous les QR codes qui
   l'utilisent s'arrêtent.
2. Dans Render, **Settings > Custom Domains**, ajoute le domaine et suis les réglages DNS indiqués.
3. Attends que Render affiche le domaine comme vérifié, puis ouvre `https://ton-domaine/health`.
4. Dans Google Cloud, ajoute `https://ton-domaine/auth/google/callback` aux adresses de redirection.
   Garde l'ancienne pour le moment.
5. Dans Render, **Environment**, crée `APP_URL` = `https://ton-domaine`, sans `/` à la fin.
6. Refais la partie « Essais ».
7. Change l'adresse du site dans UptimeRobot, dans le README et dans les captures d'écran.

**Laisse « Render Subdomain » activé** dans les réglages de Render. Désactivé, tous les anciens liens
et QR codes en `onrender.com` s'arrêtent.

Ce qui se passe ensuite :

- les anciens liens et QR codes s'ouvrent directement et leurs visites sont comptées ;
- les pages de l'ancienne adresse mènent à la nouvelle ;
- l'API et `/health` répondent sur les deux adresses ;
- les personnes connectées doivent se connecter une nouvelle fois ;
- les QR codes téléchargés à partir de maintenant contiennent la nouvelle adresse.

Pour revenir en arrière, supprime `APP_URL`. Les QR codes créés entre-temps contiennent ton domaine :
garde-le actif.
