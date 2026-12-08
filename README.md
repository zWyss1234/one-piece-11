# One Piece 11

Jeu de quiz de fans sur l'univers de One Piece, à deux en ligne. Non officiel, sans but commercial.

## Infrastructure (gratuite)

- **Hébergement** : GitHub Pages. Chaque envoi sur `main` relance la mise en ligne (`.github/workflows/deploy.yml`).
- **Jeu à deux** : relais Cloudflare Workers + Durable Objects (offre gratuite), dans `server/`. L'hôte crée une partie avec un code, l'ami la rejoint par ce code ou par le lien `?join=CODE`. Côté site : `src/net/room.ts`.
- **Adresse du relais** : `.env.production` (site en ligne) ; en local le site utilise `ws://localhost:8787`.
- **Personnages** : `src/data/characters.ts` (fiches et critères).
- **Photos** : affichées depuis le wiki One Piece (onepiece.fandom.com), rien n'est copié dans le dépôt. Les adresses sont dans `src/data/images.json`, générées par `npx tsx scripts/fetch-images.ts` (à relancer après avoir ajouté des personnages). Une image locale dans `public/images/personnages/` peut remplacer une photo via le champ `image` d'une fiche.

## Lancer en local

```bash
npm install
npm run dev            # le site, sur http://localhost:5173
cd server && npm install && npx wrangler dev   # le relais, sur le port 8787
```

## Tester l'écran de jeu avec des données extrêmes

En local seulement : ouvre `http://localhost:5173/?data=worst` (pseudos très longs, critères et noms les plus longs) ou `?data=fin` (fin de partie). Les données sont dans `src/dev/worstCase.ts` et ne sont pas incluses dans le site en ligne.

## Mettre à jour le relais

```bash
cd server && npx wrangler deploy
```
