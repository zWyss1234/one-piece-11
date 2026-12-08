# Audit du projet (décembre 2026, avant la refonte)

Point de restauration : tag Git `avant-refonte` (commit `2abc107`, version en ligne à ce moment). Travaux sur la branche `refonte`.

## Technologies

| Élément | Choix | Remarque |
|---|---|---|
| Site | Vite 8, React 19, TypeScript 7, CSS maison | Aucune dépendance d'exécution en dehors de React. |
| Qualité | `tsc -b`, oxlint ; **Vitest** ajouté dans la refonte | Il n'y avait aucun test automatisé. |
| Hébergement | GitHub Pages (`.github/workflows/deploy.yml`, à chaque envoi sur `main`) | Statique : aucun calcul serveur possible pour le site lui-même. |
| Multijoueur | Cloudflare Worker + Durable Object `Room` (`server/`), simple relais WebSocket | L'hôte applique les règles et envoie l'état à l'invité. |
| Données joueurs | `localStorage` uniquement (pseudo, niveau, parties du jour) | Pas de compte, pas de synchronisation. |
| Personnages | `src/data/characters.ts` (283 saisis à la main) + `src/data/generated/characters.json` (pipeline) | 381 personnages jouables. |
| Pipeline | `scripts/characters/` (AniList, One Piece Wiki, World Top 100), cache 7 jours, simulation par défaut | Voir README. |
| PWA | manifeste, icônes, service worker réseau d'abord | Ajouté juste avant l'audit. |

## Modes existants

- Grille solo (du jour, au hasard, 3 niveaux, indice payant).
- Morpion à critères (à deux, en ligne ou même écran, chrono 45 s).
- Devine le personnage (solo du jour / au hasard, à deux).
- Bingo (solo du jour / au hasard, à deux).

## Problèmes trouvés

| # | Gravité | Problème | État |
|---|---|---|---|
| 1 | Bug | La génération des grilles vérifiait chaque case séparément : deux cases pouvaient n'avoir que la même réponse, rendant la grille impossible à finir avec des personnages différents. | **Corrigé** : couplage biparti (`src/core/matching.ts`), testé sur 450 grilles. |
| 2 | Sécurité | Le relais acceptait les connexions de n'importe quel site. | **Corrigé** : liste d'origines autorisées (`ALLOWED_ORIGINS`). |
| 3 | Sécurité | Aucune limite de débit ni validation des messages sur le relais. | **Corrigé** : seau de jetons par connexion, messages validés et nettoyés (`server/src/validate.ts`). |
| 4 | Sécurité | L'hôte appliquait les actions de l'invité sans vérifier leur forme ; pseudo et chat de l'ami non bornés. | **Corrigé** : `src/net/validate.ts`. |
| 5 | Triche | L'hôte fait foi : il peut tricher dans une partie entre amis. | Accepté pour les parties amicales. Le mode classé devra être arbitré par le serveur (phase 6). |
| 6 | Cohérence | Les défis du jour utilisent la date locale de l'appareil : deux joueurs dans des fuseaux différents peuvent avoir des défis différents au même moment. | À faire (phase 3, système de défis quotidiens). |
| 7 | Performance | Un seul fichier JS de 514 Ko (123 Ko compressé) : tous les modes et toute la base sont chargés à l'ouverture. | À faire (phase 7, découpage par mode). |
| 8 | Code | Critères, hasard et mélange définis dans le moteur du morpion et importés par les autres modes. | **Corrigé** : `src/core/criteria.ts`, `src/core/random.ts`. |
| 9 | Recherche | Pas de tolérance aux fautes de frappe ; index recalculé à chaque frappe. | **Corrigé** : index précalculé, tolérance d'une ou deux lettres. |
| 10 | Accessibilité | Les verdicts de Devine reposent sur la couleur mais ont aussi un texte (aria-label) ; les cases de grille n'ont pas d'état « erreur » autre que la couleur et l'animation. | À revoir pendant la refonte visuelle (phase 2). |
| 11 | Données | Haki et prime connus pour environ un tiers des personnages seulement (sinon « inconnu »). | Limite des sources ; documentée. |
| 12 | Textes | Textes en français codés en dur dans les composants. | À faire (phase 7, internationalisation). |

## Ce qui est sain

- Les moteurs de jeu sont des fonctions pures (état, action → état), sans lien avec l'affichage ni le réseau : faciles à tester et à réutiliser côté serveur plus tard.
- Rien n'est inventé dans la base : une information inconnue vaut `null`.
- React échappe tous les textes : pas de `dangerouslySetInnerHTML` dans le projet.
- Aucun secret dans le code du site (seule l'adresse publique du relais est dans `.env.production`).
