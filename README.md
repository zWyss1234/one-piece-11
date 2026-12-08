# One Piece 11

Jeu de quiz de fans sur l'univers de One Piece, à deux en ligne. Non officiel, sans but commercial.

## Infrastructure (gratuite)

- **Hébergement** : GitHub Pages. Chaque envoi sur `main` relance la mise en ligne (`.github/workflows/deploy.yml`).
- **Jeu à deux** : PeerJS (WebRTC). L'hôte crée une partie avec un code, l'ami la rejoint par ce code ou par le lien `?join=CODE`. Code dans `src/net/room.ts`.
- **Personnages** : `src/data/characters.ts`. Les images vont dans `public/images/personnages/`.

## Lancer en local

```bash
npm install
npm run dev
```
