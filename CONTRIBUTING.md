# Contribuer à One Piece 11

Merci de vouloir aider ! Ce guide explique comment lancer le projet, où se trouve chaque chose et les règles à respecter. Le site, le code et les messages de commit sont en français.

## Lancer le projet

```bash
npm install
npm run dev                                   # le site : http://localhost:5173
cd server && npm install && npx wrangler dev  # le serveur (relais, comptes, parties classées) : port 8787
```

Pour tester la page des signalements en local, crée `server/.dev.vars` avec une ligne `ADMIN_TOKEN=` suivie d'au moins 32 caractères (ex. `openssl rand -hex 32`). Ce fichier n'est jamais envoyé sur GitHub.

## Avant d'envoyer une modification

```bash
npm run check   # types, lint et tests unitaires
npm run e2e     # parcours de bout en bout (Chrome installé, relais local lancé tout seul)
npm run build   # la version publiée
cd server && npx tsc -p .   # types du serveur
```

Les quatre doivent passer. Ne désactive pas un test pour le faire passer : corrige la cause, ou explique dans la demande pourquoi le test était faux.

## Où se trouve quoi

| Dossier | Contenu |
|---|---|
| `src/games/<mode>/` | Un dossier par mode : `engine.ts` (règles, sans React, testées) et le composant d'écran. |
| `src/games/duo.ts` | Règles communes des parties à deux, utilisées aussi par le serveur pour les parties classées. |
| `src/core/` | Critères, profil et progression, jours et périodes, vérification des scores (`verify.ts`). |
| `src/data/` | Base de personnages (`characters.ts`, `generated/`) et corrections manuelles (`fixes.ts`). |
| `src/pages/`, `src/components/` | Pages et composants partagés. |
| `src/net/` | Appels à l'API (`api.ts`) et connexion temps réel (`room.ts`). |
| `server/src/` | Worker Cloudflare : relais des parties entre amis (`index.ts`), comptes et classements (`accounts.ts`), parties classées (`ranked.ts`). |
| `scripts/characters/` | Collecte de la base (`npm run persos`) et audit contre les wikis (`npm run audit`). |
| `tests/`, `e2e/` | Tests unitaires (Vitest) et de bout en bout (Playwright, fichiers `*.e2e.ts`). |

## Corriger un personnage

1. Vérifie l'information sur le wiki anglais **et** le wiki français (fiche et catégories).
2. Ajoute la correction dans `src/data/fixes.ts`, avec en commentaire ce qui la justifie (chapitre, page du wiki).
3. Lance `npm run audit` puis `npm run check`.
4. Les défis du jour déjà publiés ne doivent pas changer : les grilles passées sont figées dans `PUBLISHED` (`src/games/grille/engine.ts`) et les indices gardent leur ancienne valeur avant `HINT_FIXES_FROM`.

## Ajouter un mode de jeu

- Mets les règles dans un `engine.ts` pur (pas de React, pas d'accès au réseau), avec ses tests dans `tests/`.
- Un défi du jour doit être le même pour tout le monde : utilise `dailySeed(mode, jour)` pour le hasard.
- Un défi du jour classé doit pouvoir être rejoué par le serveur : ajoute le mode dans `src/core/verify.ts`, qui recalcule le score à partir des coups joués.
- Pense au mobile (375 px de large), au thème clair et sombre, et à `prefers-reduced-motion`.

## Règles du projet

- **Rien d'inventé** : pas de faux bouton, de fausse statistique ni de donnée fictive présentée comme réelle. Une information inconnue reste inconnue (`null`).
- **Ne jamais faire confiance au navigateur** : scores, résultats et identifiants sont vérifiés ou calculés par le serveur.
- **Vie privée** : seuls le pseudo et les scores vérifiés sont publics. Aucune autre donnée de joueur n'est affichée ni exposée.
- **Aucun secret dans le site** : les secrets vivent dans Cloudflare (`npx wrangler secret put`) ou dans des fichiers ignorés par Git.
- **Accessibilité** : juste ou faux ne se lit jamais seulement à la couleur (ajoute ✓, ✗ ou un texte) ; chaque bouton a un nom lisible.
- **Animations** : courtes (moins de 300 ms), sur `transform` et `opacity`, et adoucies avec `prefers-reduced-motion`.
- **Mise en ligne** : seul le propriétaire du projet décide. Le serveur se déploie avant le site quand l'API change (voir `README.md`).

## Signaler une erreur sans coder

Dans le jeu, sous une réponse refusée, le lien « Signaler une erreur » envoie le signalement au propriétaire du site, sans rien sur toi.
