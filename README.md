# One Piece 11

Jeu de quiz de fans sur l'univers de One Piece, seul ou à deux en ligne. Non officiel, sans but commercial.

## Modes de jeu

- **Grille solo** (`src/games/grille/`) : 9 cases à remplir ; seules les mauvaises réponses coûtent un essai (9 au total). Il y a une grille du jour, la même pour tout le monde, et des grilles au hasard.
- **Morpion à critères** (`src/games/morpion/`) : à deux, en ligne ou sur le même écran, avec 45 s par tour, ou contre l'ordinateur (`ai.ts`, 3 niveaux : il ne connaît que les persos de son niveau et ne triche jamais).
- **Morpion conquête** : variante où chacun peut prendre 2 cases à l'autre en citant un autre personnage valable ; une case prise est verrouillée.
- **Fruits du démon** (`src/games/fruits/`) : un fruit, quatre personnages, qui l'a mangé ? Liste des fruits : `src/data/generated/fruits.json`, écrite par le pipeline des personnages.
- **Chronologie** (`src/games/chrono/`) : remettre 4 personnages dans l'ordre de leur première apparition (5 manches).
- **Survie** (`src/games/survie/`) : deux critères par question, trois vies, chaque personnage une seule fois.
- **Qui se cache ?** (`src/games/silhouette/`) : une photo zoomée et floue qui se précise à chaque essai (5 personnages, 4 essais).
- **Draft de primes** (`src/games/draft/`) : 6 tours de 3 pirates, recruter la plus grosse prime (cachée).
- **Bingo 4×4 et 5×5** : en solo au hasard (le bingo du jour reste en 3×3).
- **Anti-spoiler** (`src/core/spoiler.ts`, page Paramètres) : dernier chapitre lu ; les parties au hasard écartent les personnages apparus après. Les défis du jour ne sont pas filtrés.
- **Plus ou moins** (`src/games/hol/`) : deux personnages, lequel a la plus grosse prime, la plus grande taille ou la première apparition ? Une série par catégorie, avec record ; un défi du jour.
- **Devine le personnage** (`src/games/devine/`) : un personnage mystère à trouver.
  - Chaque proposition donne des indices : genre, groupe, fruit, Haki, prime, taille, mer d'origine et arc d'apparition.
  - Chaque indice est vert (identique), orange (proche), rouge (différent) ou gris (inconnu). Une flèche indique si le mystère est au-dessus ou en dessous.
  - En solo, on a 8 essais, avec un perso du jour ou au hasard. À deux, on joue chacun son tour : le premier qui trouve gagne, et après 20 propositions c'est match nul.
- **Bingo** (`src/games/bingo/`) : une carte de 9 critères et un paquet de personnages tirés un par un.
  - On pose chaque personnage sur une case dont il remplit le critère, ou on passe. Une erreur coûte la carte et la suivante.
  - En solo : remplir la carte avec un paquet de 16 cartes (bingo du jour ou au hasard).
  - À deux : chacun sa carte (mêmes critères), un paquet commun de 30 cartes, chacun son tour. Le premier qui remplit sa carte gagne ; sinon, celui qui a le plus de cases quand le paquet est vide.
  - Chaque paquet permet de remplir toute la carte en jouant parfaitement.
- **Indice** (grille solo) : montre les deux premières lettres d'une bonne réponse, pour un essai.
- **Critères** : équipages, organisations, fruits, Haki, primes, origines, races, personnage féminin, mort dans l'histoire, apparu après l'ellipse. La famille Vinsmoke (7 personnes) ne sort pas dans les grilles.
- **Niveau** (Facile, Normal ou Expert), choisi dans le menu. Il vaut pour les parties au hasard et à deux ; le jour reste toujours en Normal.
  - **Grilles en Facile** : chaque case a au moins 2 réponses parmi les persos connus.
  - **Grilles en Expert** : chaque case a au plus 4 réponses.
  - **Devine le personnage** : le mystère est un perso connu en Facile et un perso pointu en Expert.

## Infrastructure (gratuite)

- **Appli** : le site s'installe sur l'écran d'accueil (`public/manifest.webmanifest`, icônes dans `public/`). Le service worker (`public/sw.js`) garde une copie de tous les fichiers du site pour l'ouvrir sans réseau. Chaque construction produit `asset-manifest.json` avec un numéro de version : quand une nouvelle version est en ligne, le joueur voit « Une nouvelle version du jeu est prête » et choisit quand mettre à jour.
- **Chargement** : chaque mode et chaque page secondaire est un fichier à part, chargé quand on l'ouvre ; React et la base de personnages sont dans deux fichiers séparés qui restent en cache.
- **Partage et référencement** : image d'aperçu `public/og-image.png`, balises Open Graph et Twitter dans `index.html`, `robots.txt`, `sitemap.xml`. Changer les adresses de ces fichiers si le site passe sur un nom de domaine.

- **Hébergement** : GitHub Pages. Chaque envoi sur `main` relance la mise en ligne (`.github/workflows/deploy.yml`).
- **Jeu à deux** : relais Cloudflare Workers + Durable Objects (offre gratuite), dans `server/`. L'hôte crée une partie avec un code, l'ami la rejoint par ce code ou par le lien `?join=CODE`. Côté site : `src/net/room.ts`.
- **Adresse du relais** : `.env.production` (site en ligne) ; en local le site utilise `ws://localhost:8787`.
- **Personnages** : `src/data/characters.ts` (fiches et critères).
- **Photos** : affichées depuis le wiki One Piece (onepiece.fandom.com), rien n'est copié dans le dépôt. Les adresses sont dans `src/data/images.json`, générées par `npx tsx scripts/fetch-images.ts` pour les personnages saisis à la main (à relancer après avoir ajouté des personnages). Une image locale dans `public/images/personnages/` peut remplacer une photo via le champ `image` d'une fiche.

## Polices

Les titres utilisent Roboto Slab (licence Apache 2.0), hébergée avec le site dans `public/fonts/` (voir `public/fonts/LICENSE.txt`) : mêmes titres sur tous les appareils, et mise en cache pour le mode hors ligne (`public/sw.js`).

## Lancer en local

```bash
npm install
npm run dev            # le site, sur http://localhost:5173
npm run check          # types, lint et tests (à lancer avant chaque envoi)
npm run e2e            # parcours de bout en bout (Playwright, avec le Chrome installé et le relais local)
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
  - Un critère qui a moins de 10 personnages est complété par les membres canon du groupe (`TAG_POOLS`), en plus des 300.
  - La version allégée contient aussi les indices de « Devine le personnage ».
  - Les réglages sont dans `scripts/characters/config.ts`.

## Tester l'écran de jeu avec des données extrêmes

En local seulement : ouvre `http://localhost:5173/?data=worst` (pseudos très longs, critères et noms les plus longs) ou `?data=fin` (fin de partie). Les données sont dans `src/dev/worstCase.ts` et ne sont pas incluses dans le site en ligne.

## Mettre à jour le relais

```bash
cd server && npx wrangler deploy
```

## Parties classées

Arbitrées par le serveur (`server/src/ranked.ts`, un Durable Object par partie, migration `v3`) : le navigateur n'envoie que ses actions. Le résultat met à jour l'Elo dans l'objet des comptes. Rien à configurer en plus : `npx wrangler deploy` crée la nouvelle classe (offre gratuite).

- **Devine le perso** : le serveur garde le personnage mystère ; il envoie aux joueurs l'état « public » (`publicDuo`, mystère vide et indices déjà calculés) jusqu'à la fin de la manche.
- **Journaux** : `observability` est activé dans `wrangler.jsonc` (onglet Logs du tableau de bord Cloudflare, inclus dans l'offre gratuite). Chaque fin de partie classée écrit une ligne avec le code de partie, le jeu et l'issue, sans pseudo.
- **Tester à deux comptes** : voir `docs/TEST-CLASSE.md`.

## Signalements d'erreurs

Les joueurs signalent une réponse refusée à tort. La liste est sur `#/signalements`, avec le jeton administrateur (secret `ADMIN_TOKEN` du relais, créé par `npx wrangler secret put ADMIN_TOKEN` dans `server/`). Pour corriger : `src/data/fixes.ts`, puis `npm run audit` et `npm run check`.
