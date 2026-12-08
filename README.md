# One Piece 11

Jeu de quiz de fans sur l'univers de One Piece, à deux en ligne. Non officiel, sans but commercial.

## Infrastructure (gratuite)

- **Hébergement** : GitHub Pages. Chaque envoi sur `main` relance la mise en ligne (`.github/workflows/deploy.yml`).
- **Jeu à deux** : relais Cloudflare Workers + Durable Objects (offre gratuite), dans `server/`. L'hôte crée une partie avec un code, l'ami la rejoint par ce code ou par le lien `?join=CODE`. Côté site : `src/net/room.ts`.
- **Adresse du relais** : `.env.production` (site en ligne) ; en local le site utilise `ws://localhost:8787`.
- **Personnages** : `src/data/characters.ts`. Les images vont dans `public/images/personnages/`.

## Lancer en local

```bash
npm install
npm run dev            # le site, sur http://localhost:5173
cd server && npm install && npx wrangler dev   # le relais, sur le port 8787
```

## Mettre à jour le relais

```bash
cd server && npx wrangler deploy
```
