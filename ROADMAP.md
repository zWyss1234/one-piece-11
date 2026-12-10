# Roadmap de la refonte One Piece 11

Branche de travail : `refonte`. Point de restauration : tag `avant-refonte`.
Rien n'est mis en ligne sans accord. La refonte a été mise en ligne le 8 décembre 2026 (`main` = `refonte`, commit `6f89e3e`) ; retour arrière possible avec le tag `avant-refonte`.

Légende : ✅ fait et testé · 🟡 en partie · ⬜ à faire · 🔒 attend une configuration externe ou ton accord (compte Cloudflare, déploiement).

## Reprise (à lire en premier dans une nouvelle session)

- **Où on en est** : voir la colonne d'état ci-dessous et `CHANGELOG.md`.
- **Vérifier que tout marche** : `npm run check` (types, lint, tests), `npm run e2e` (parcours de bout en bout, relais local lancé tout seul), puis `npm run build`.
- **Tester en local** : `npm run dev` (site, port 5173) et `cd server && npx wrangler dev --port 8787` (relais).
- **Prochaine étape** : la première ligne ⬜ de la phase en cours. Au 10 décembre 2026, il ne reste que l'anti-spoiler par épisode d'anime (pas de donnée fiable).
- **État au 8 décembre 2026** : phases 1 à 3 faites ; phase 4 : IA et conquête du morpion, Bingo 4×4 / 5×5, anti-spoiler ; phase 5 : tous les modes ; phase 7 : découpage, appli, partage. En ligne depuis le 8 décembre 2026, relais sécurisé compris (déployé le même jour).
- **Mise à jour du 8 décembre 2026 (soir, en ligne le même jour, relais puis site ; parcours de bout en bout vérifiés sur le site en ligne)** : 1v1 (abandon, reconnexion, adversaire déconnecté), confrontations, Devine (race, âge, statut, indices bonus), Grille (thèmes, chrono, grilles précédentes), Bingo (thèmes, chrono, prime par ligne), Plus ou moins (âge), défis de la semaine et missions, accessibilité, tests de bout en bout, Lighthouse.
- **Suite possible, sans compte en ligne** : guide de contribution, épisodes d'anime pour l'anti-spoiler (pas de donnée fiable). La version anglaise est abandonnée (décision du 8 décembre 2026).
- **Bloqué en attendant ton accord** : tout ce qui est marqué 🔒 (base D1, déploiement du Worker, mise en ligne).

## Décisions techniques

| Sujet | Décision | Pourquoi |
|---|---|---|
| Framework | On garde React + CSS maison, sans nouveau framework. | Le projet est léger ; rien ne justifie une migration. |
| Pages | Routeur maison par hash (`#/profil`…), sans dépendance. | GitHub Pages ne sait pas renvoyer `index.html` pour une adresse inconnue ; le hash marche partout. |
| Logique commune | `src/core/` : critères, couplage, hasard, recherche, récompenses, progression, défis. | Un seul endroit par règle, réutilisable côté serveur. |
| Données du joueur | Stockage local versionné (`op11-profile`), avec migrations et export / import. Mode invité par défaut. | Marche sans compte et hors ligne ; la synchronisation viendra par-dessus. |
| Comptes, classements | Routes `/api/*` dans le Worker existant (`server/`), données dans un **Durable Object SQLite** (`Accounts`, offre gratuite, comme le relais). | Aucune ressource de plus à créer (pas de D1) : un seul `wrangler deploy`. Un seul objet garde les pseudos uniques et les classements cohérents ; largement assez à cette échelle. |
| Authentification | Pseudo + mot de passe haché (PBKDF2-SHA256, 100 000 tours, sel aléatoire) dans le Worker ; jeton de session aléatoire, stocké haché en base, envoyé en en-tête `Authorization`. | Les cookies tiers (github.io → workers.dev) sont bloqués par Safari ; aucun secret dans le site. |
| Classements | Seuls les défis du jour comptent. Le client envoie les **coups joués** ; le serveur rejoue la partie du jour avec le même code (`src/core/verify.ts`) et calcule lui-même le score. Un essai par défi et par jour. | Impossible de faire confiance à un score envoyé par le navigateur. Limite : les réponses sont dans les données du jeu ; on bloque les scores impossibles, pas la recherche des réponses. |
| Défis du jour | Date de référence commune : minuit UTC. Graine versionnée (`v1:mode:date`). | Même défi pour tout le monde au même moment, quel que soit le fuseau. |
| Prime et rangs | Tables dans `src/core/rewards.ts` ; récompenses cosmétiques uniquement. | Facile à rééquilibrer ; aucun avantage en jeu. |

## Configuration externe nécessaire (🔒)

1. ~~Base D1~~ : remplacée par un Durable Object SQLite (migration `v2` dans `server/wrangler.jsonc`), créé par `npx wrangler deploy`.
2. Déployer le relais **avant** le site à chaque changement de l'API : `cd server && npx wrangler deploy`.
5. Jeton administrateur des signalements (gratuit) : `cd server && npx wrangler secret put ADMIN_TOKEN` (au moins 32 caractères, ex. `openssl rand -hex 32`). En local : `server/.dev.vars` (`ADMIN_TOKEN=…`, jamais committé).
3. ~~Déployer le Worker : `npx wrangler deploy`.~~ Relais sécurisé déployé le 8 décembre 2026 (sans D1 pour l'instant).
4. ~~Mettre en ligne le site : fusionner `refonte` dans `main`.~~ Fait le 8 décembre 2026.

Ces étapes demandent ton accord : elles créent une ressource sur ton compte Cloudflare (gratuite) et changent le site public.

## Phase 1 — Consolidation

| Tâche | État | Notes |
|---|---|---|
| Audit du projet | ✅ | `docs/AUDIT.md` |
| Point de restauration | ✅ | tag `avant-refonte`, branche `refonte` |
| Correction des bugs | ✅ | grilles impossibles (couplage biparti) |
| Moteur de critères centralisé | ✅ | `src/core/criteria.ts`, `matching.ts`, `random.ts` |
| Recherche commune (accents, tirets, fautes de frappe, index) | ✅ | `searchCharacters` dans `src/data/characters.ts` |
| Tests automatisés (Vitest) | ✅ | `tests/`, `npm test` |
| Sécurité du relais (origine, débit, validation) | ✅ | `server/src/validate.ts`, `src/net/validate.ts` |
| Fiabilisation de la base de personnages | 🟡 | tests de cohérence ; âge au décès lu sur le wiki (30 personnages de plus) ; 64 âges restent inconnus sur le wiki lui-même |
| Sauvegarde des données des joueurs | ✅ | export / import du profil (page Profil) |

## Phase 2 — Refonte visuelle

| Tâche | État | Notes |
|---|---|---|
| Identité graphique (marine, or, rouge, parchemin, cartes marines) | ✅ | quadrillage de carte marine, parchemin, écussons de rang |
| Thème clair et sombre | ✅ | réglage + préférence de l'appareil |
| Page d'accueil (défi du jour, compte à rebours, cartes de modes, multijoueur, stats, série, rang) | ✅ | `src/pages/Home.tsx` |
| Navigation (barre du bas sur mobile) | ✅ | routeur par hash, `src/app/Shell.tsx` |
| Paramètres : animations, sons, thème | ✅ | sons synthétisés, coupés par défaut |
| Notifications discrètes (toasts) | ✅ | |
| Animations réussite / échec / victoire | ✅ | cases, cartes de quiz, récapitulatifs, fin de partie ; versions adoucies avec « réduire les animations » |
| Accessibilité : jamais la couleur seule | ✅ | ✓ / ✗ / ≈ en plus de la couleur partout (Devine, Plus ou moins, Draft, Qui se cache ?, récapitulatifs) |
| Refonte des écrans de jeu existants | ✅ | tous dans le nouveau cadre ; consignes de Chronologie et Draft réparées sur mobile |

## Phase 3 — Progression

| Tâche | État | Notes |
|---|---|---|
| Prime (0 Berry au départ), règles de gain centralisées | ✅ | `src/core/rewards.ts`, anti-farming, pas de prime de victoire sur le même écran |
| Rangs (Rookie → Roi des pirates), barre, badge, animation | ✅ | |
| Historique des gains | ✅ | page Statistiques |
| Avis de recherche personnalisé + partage | ✅ | image PNG (partage natif ou téléchargement) |
| Titres cosmétiques | ✅ | rangs + succès |
| Succès (commun, rare, épique, légendaire) | ✅ | 22 succès, `src/core/achievements.ts` |
| Collection (encyclopédie des personnages découverts) | ✅ | par saga, équipage, catégorie |
| Statistiques par mode, série quotidienne | ✅ | jours de repos : un jour manqué rattrapé tous les 7 jours |
| Défis quotidiens centralisés (UTC, versionnés, compte à rebours, historique) | ✅ | UTC, compte à rebours, série, page Défis ; défis de la semaine (grille expert à thème) et 4 missions hebdomadaires calculées sur les vraies parties |
| Profil local, export / import | ✅ | `src/core/profile.ts`, migration des anciennes données |
| Comptes (création, connexion, pseudo unique, suppression, synchronisation, reprise du profil invité) | ✅ | pseudo + mot de passe (PBKDF2), sans e-mail ; profil sauvegardé et repris sur un autre appareil, choix en cas de conflit ; suppression avec mot de passe ; blocage après 8 essais ratés |

## Phase 4 — Modes existants

| Tâche | État | Notes |
|---|---|---|
| Grille : thématiques, historique, chrono facultatif, partage sans spoiler | ✅ | 4 thèmes, grilles des 14 jours précédents, chrono et meilleur temps |
| Grille : score de rareté (statistiques réelles par case) | ✅ | à partir des scores vérifiés ; « pas encore de données » sans joueur ; en ligne le 9 décembre 2026 |
| Morpion : IA (3 niveaux) | ✅ | `src/games/morpion/ai.ts` ; ne connaît que les persos de son niveau |
| Morpion : mode conquête (vol de case, nombre de vols limité) | ✅ | 2 prises par joueur, case prise verrouillée ; en ligne, même écran et contre l'ordinateur |
| Morpion : abandon, reconnexion, indicateur de connexion adverse | ✅ | pour les 4 jeux à deux ; clé secrète par joueur sur le relais, reprise après rechargement, chrono en pause |
| Devine : nouveaux critères (race, âge, statut, type de fruit), indices progressifs | ✅ | race, âge, statut ; le type de fruit était déjà là ; indices bonus à 3, 5 et 7 erreurs |
| Bingo : 4×4 et 5×5, chrono, thématique, récompenses de lignes | ✅ | 4×4 et 5×5, thèmes, chrono et meilleur temps par taille, 400 000 ฿ par ligne |
| Anti-spoiler (dernier chapitre / épisode vu) | ✅ | dernier chapitre lu ; parties au hasard filtrées, défis du jour non filtrés ; épisode d'anime ⬜ (pas de donnée fiable) |

## Phase 5 — Nouveaux modes

| Mode | État | Notes |
|---|---|---|
| Higher or Lower (prime, taille, âge, première apparition) | ✅ | « Plus ou moins » ; l'âge (le plus récent connu) hors défi du jour |
| Fruits du démon | ✅ | `src/games/fruits/`, liste `fruits.json` produite par le pipeline (fruits artificiels écartés) |
| Silhouette | ✅ | « Qui se cache ? » : photo zoomée et floue qui se précise (les photos ont un décor : pas de vraie silhouette noire) |
| Chronologie | ✅ | `src/games/chrono/`, 5 manches de 4 personnages |
| Survie | ✅ | `src/games/survie/`, 3 vies ; pas de défi du jour |
| Draft | ✅ | « Draft de primes » : 6 tours de 3 pirates, primes cachées |

## Phase 6 — Communauté

| Tâche | État | Notes |
|---|---|---|
| Matchmaking public, salons publics | ✅ | partie rapide et salons publics, sans chat avec un inconnu |
| Amis, demandes, invitations | ✅ | amis par pseudo avec acceptation ; invitation d'un ami à une partie (10 min) |
| Classements (mondial, amis, hebdo, mensuel, saisons, Elo par mode) | ✅ | défis du jour, semaine, mois, saison (3 mois), amis, Elo du morpion, du bingo et de Devine classés ; badges de fin de saison (top 10) |
| Historique des confrontations | ✅ | bilan par ami (pseudo) et contre l'ordinateur par niveau, sur l'appareil |
| Mode classé arbitré par le serveur | ✅ | Durable Object `Ranked` : grille, réponses, chrono et abandon décidés par le serveur ; Devine : le mystère reste sur le serveur, les joueurs ne reçoivent que les indices |

## Phase 7 — Finalisation

| Tâche | État | Notes |
|---|---|---|
| Découpage du code par mode, chargement progressif | ✅ | principal 53 Ko (18 Ko compressé) au lieu de 514 Ko |
| PWA : message de nouvelle version, versionnement du cache | ✅ | `asset-manifest.json`, bannière de mise à jour, bannière hors ligne ; à vérifier sur un vrai téléphone |
| Internationalisation (français, anglais) | — | abandonnée à ta demande (8 décembre 2026) |
| SEO : Open Graph, Twitter Cards, sitemap, robots.txt | ✅ | |
| Tests end-to-end | ✅ | `npm run e2e` (Playwright, Chrome installé) : 5 parcours, dont une partie en ligne avec rechargements |
| Mesures Lighthouse avant / après | ✅ | build local, mobile simulé : performance 95, accessibilité 96 → 100, bonnes pratiques 100, SEO 100 (FCP 2,0 s, LCP 2,6 s, TBT 0 ms, CLS 0) |
| Documentation | ✅ | README, CHANGELOG, AUDIT, ROADMAP, CONTRIBUTING |
