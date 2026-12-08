# One Piece 11

Jeu de quiz de fans sur l'univers de One Piece, à deux en ligne. Non officiel, sans but commercial.

## Infrastructure (gratuite)

- **Hébergement** : GitHub Pages. Chaque envoi sur `main` relance la mise en ligne (`.github/workflows/deploy.yml`).
- **Jeu à deux** : relais Cloudflare Workers + Durable Objects (offre gratuite), dans `server/`. L'hôte crée une partie avec un code, l'ami la rejoint par ce code ou par le lien `?join=CODE`. Côté site : `src/net/room.ts`.
- **Adresse du relais** : `.env.production` (site en ligne) ; en local le site utilise `ws://localhost:8787`.
- **Personnages** : `src/data/characters.ts` (fiches et critères).
- **Photos** : affichées depuis le wiki One Piece (onepiece.fandom.com), rien n'est copié dans le dépôt. Les adresses sont dans `src/data/images.json`, générées par `npx tsx scripts/fetch-images.ts` pour les personnages saisis à la main (à relancer après avoir ajouté des personnages). Une image locale dans `public/images/personnages/` peut remplacer une photo via le champ `image` d'une fiche.

## Lancer en local

```bash
npm install
npm run dev            # le site, sur http://localhost:5173
cd server && npm install && npx wrangler dev   # le relais, sur le port 8787
```

## Base de personnages (pipeline automatique)

`npm run persos` collecte et sélectionne environ 300 personnages canon, puis écrit un rapport sans toucher au jeu (mode simulation). `npm run persos -- --apply` écrit la base.

- **Sources** :
  - AniList : favoris des personnages du manga ;
  - One Piece Wiki : fiche, catégories, nom français via la page du wiki francophone, image ;
  - World Top 100 : le 7e sondage officiel.
- **Canon** : on ne garde que les personnages apparus dans un chapitre du manga. Sont écartés les personnages de films et de fillers, les pages de groupe, les formes zombies et les caméos (liste `EXCLUDE`).
- **Sélection** :
  - Score = 50 % popularité (AniList, WT100) + 50 % place dans l'histoire (longueur de la page du wiki, prime).
  - Chaque saga a au moins 6 personnages.
  - Niveaux selon la facilité à reconnaître le personnage : 50 faciles, 100 moyens, 100 difficiles, 50 experts.
- **Fiabilité** : rien n'est deviné, une info absente vaut `null`.
  - Pour le fruit, « aucun » n'est écrit que s'il est confirmé ; sinon c'est « inconnu ».
  - Le Haki et la prime sont « oui » ou « inconnu ».
- **Fichiers** :
  - `data/personnages.json` : base complète, avec les sources de chaque fiche.
  - `src/data/generated/characters.json` : version allégée chargée par le site.
  - `reports/personnages-simulation.md` : rapport, non versionné.
- **Contenu du rapport** :
  - la sélection, les niveaux et les sagas ;
  - les champs renseignés ;
  - les contrôles de cohérence : doublons, images, arcs ;
  - les tags saisis à la main qui diffèrent du wiki ;
  - les personnages écartés et pourquoi ;
  - les changements depuis la dernière application.
- **Mises à jour** : relancer après de nouveaux chapitres.
  - Les identifiants restent stables (clé = page du wiki) : pas de doublon.
  - Les nouveaux personnages populaires entrent dans la sélection d'eux-mêmes.
  - Les réponses des API sont en cache 7 jours dans `.cache/` (`--refresh` pour forcer, `--offline` pour n'utiliser que le cache).
  - Les requêtes respectent les limites : 30 par minute pour AniList, avec pauses et nouvelles tentatives.
- **Dans le jeu** (`src/data/characters.ts`) :
  - Les 283 personnages saisis à la main gardent leur nom et leurs tags vérifiés ; ils reçoivent en plus le niveau et les autres orthographes.
  - Les nouveaux reçoivent des tags déduits des catégories et affiliations du wiki.
  - Les réglages sont dans `scripts/characters/config.ts`.

## Tester l'écran de jeu avec des données extrêmes

En local seulement : ouvre `http://localhost:5173/?data=worst` (pseudos très longs, critères et noms les plus longs) ou `?data=fin` (fin de partie). Les données sont dans `src/dev/worstCase.ts` et ne sont pas incluses dans le site en ligne.

## Mettre à jour le relais

```bash
cd server && npx wrangler deploy
```
