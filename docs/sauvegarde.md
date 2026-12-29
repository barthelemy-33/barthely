# Sauvegarder et restaurer la base

Tout Barthely est dans la base PostgreSQL : comptes, liens, QR codes et statistiques.
Neon permet de revenir quelques heures en arrière, mais pas plus loin sur l'offre gratuite. Il faut
donc garder ses propres copies.

**Quand ?** Une fois par semaine, et avant chaque mise en ligne qui contient une migration.

Il faut `pg_dump` et `pg_restore` sur ton ordinateur, dans une version égale ou supérieure à celle
de la base Neon (`pg_dump --version`).

## 1. Sauvegarder

Dans Neon, clique sur **Connect**, désactive **Connection pooling**, puis copie l'adresse qui
commence par `postgresql://`. Elle contient le mot de passe : ne l'écris dans aucun fichier.

```bash
mkdir -p -m 700 ~/sauvegardes-barthely
read -rsp "Adresse de la base : " BASE; echo
FICHIER=~/sauvegardes-barthely/barthely-$(date +%F-%Hh%M).dump
pg_dump "$BASE" --format=custom --no-owner --no-privileges --file="$FICHIER"
chmod 600 "$FICHIER"
unset BASE
ls -lh ~/sauvegardes-barthely
```

`read` attend que tu colles l'adresse : rien ne s'affiche, et elle ne reste pas dans l'historique.

- Garde une deuxième copie ailleurs, par exemple sur une clé USB.
- Le fichier contient les emails des inscrits : jamais sur GitHub, ni dans un message.
- Garde aussi la variable `APP_KEY` de Render dans un gestionnaire de mots de passe. Sans elle, les
  secrets des webhooks de la sauvegarde ne se lisent plus.

## 2. Essayer la sauvegarde sur son ordinateur

Une sauvegarde jamais essayée n'est pas sûre. À faire une première fois, puis chaque mois.

```bash
FICHIER=$(ls -t ~/sauvegardes-barthely/*.dump | head -1)
createdb barthely_essai
pg_restore --no-owner --no-privileges --exit-on-error --dbname=barthely_essai "$FICHIER"
psql barthely_essai -c "SELECT (SELECT count(*) FROM users) AS inscrits, (SELECT count(*) FROM urls) AS liens, (SELECT coalesce(sum(clicks), 0) FROM url_clicks) AS visites"
dropdb barthely_essai
```

Compare les trois nombres avec ceux de la page Administration (« liens » compte aussi les QR codes).

## 3. Restaurer le site en ligne

On restaure dans une base **neuve** : l'ancienne reste intacte, et on peut revenir en arrière.

1. Dans Neon, crée une base vide, par exemple `barthely_restauree`.
2. Copie son adresse, toujours sans **Connection pooling**, puis :

   ```bash
   read -rsp "Adresse de la base neuve : " BASE; echo
   FICHIER=~/sauvegardes-barthely/le-fichier-choisi.dump
   pg_restore --no-owner --no-privileges --exit-on-error --dbname="$BASE" "$FICHIER"
   unset BASE
   ```

3. Dans Render, ouvre **Environment** et mets `barthely_restauree` dans `DB_DATABASE`. Si la base est
   dans un autre projet Neon, change aussi `DB_HOST`, `DB_USER` et `DB_PASSWORD`.
4. Render redémarre le site. Suis la partie « Essais » de la [liste de vérification](lancement.md).
5. Garde l'ancienne base quelques jours avant de la supprimer.

Ce qui a été créé après la sauvegarde n'est pas dans la base restaurée.

**Erreur faite il y a moins de quelques heures ?** Regarde d'abord la page **Backup & Restore** de
Neon : revenir juste avant l'erreur perd moins de données.
