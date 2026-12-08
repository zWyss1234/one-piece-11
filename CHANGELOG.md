# Journal des modifications

## [Refonte] — branche `refonte` (pas encore en ligne)

### Nouveaux modes et morpion conquête
- **Fruits du démon** : le nom d'un fruit et quatre personnages qui ont tous mangé un fruit ; retrouver le bon. 10 fruits par partie, défi du jour. Un fruit mangé par deux personnages (Mera Mera : Ace et Sabo) accepte les deux ; les fruits artificiels ne sont pas proposés.
- **Chronologie** : remettre 4 personnages dans l'ordre de leur première apparition dans le manga ; 5 manches, correction avec les chapitres, défi du jour.
- **Survie** : citer un personnage qui remplit deux critères, encore et encore ; trois vies, chaque personnage une seule fois.
- **Morpion conquête** : prendre une case de l'adversaire en citant un autre personnage valable (2 prises par partie, case prise verrouillée). En ligne, sur le même écran et contre l'ordinateur, qui sait aussi prendre une case pour gagner ou casser une ligne.
- 4 succès de plus, records des modes à score sur la page Classements. 20 tests de plus (94 au total).

### Phase 7 (en partie) — Chargement, appli, partage
- **Plus rapide** : chaque mode et chaque page secondaire se charge à la demande. Le fichier principal passe de 514 Ko (123 Ko compressé) à 53 Ko (18 Ko compressé) ; React et la base de personnages sont dans deux fichiers séparés, gardés en cache.
- **Appli** : le site garde une copie de tous ses fichiers pour marcher sans réseau ; une bannière annonce les nouvelles versions et propose de mettre à jour ; une autre signale quand on est hors ligne. Raccourcis « Défis » et « Multijoueur » sur l'icône.
- **Partage** : image d'aperçu, balises Open Graph et Twitter, `robots.txt`, `sitemap.xml`.

### Phases 4 et 5 (en partie) — Morpion contre l'ordinateur, Plus ou moins
- **Morpion contre l'ordinateur**, 3 niveaux. L'ordinateur ne connaît que les personnages de son niveau, cherche à gagner puis à bloquer, et n'utilise jamais un personnage déjà pris ou faux.
- **Nouveau mode Plus ou moins** : prime, taille ou première apparition ; jamais deux valeurs égales ; record par catégorie ; défi du jour.
- 10 tests de plus (74 au total).

### Phases 2 et 3 — Nouvelle interface et progression
- **Nouvelle interface** : en-tête (logo, prime, réglages), navigation par pages (barre en bas sur mobile), page d'accueil avec les défis du jour, compte à rebours, série, prime, cartes des modes, multijoueur, statistiques et nouveautés.
- **Pages** : Jouer, Défis, Multijoueur, Classements (records personnels ; classements en ligne pas encore ouverts), Collection, Statistiques, Profil, Paramètres.
- **Thèmes** clair et sombre, animations désactivables, effets sonores (coupés par défaut). Les préférences de l'appareil sont respectées.
- **Primes et rangs** : de Rookie (0 ฿) à Roi des pirates (5 Md ฿). Gains selon les bonnes réponses, la victoire, le niveau, le sans-faute, les défis du jour et la série. Les gains baissent au-delà de 20 parties au hasard par jour ; pas de prime de victoire sur le même écran ; une partie n'est comptée qu'une fois.
- **20 succès** (commun, rare, épique, légendaire) avec titres à débloquer ; **collection** des personnages découverts ; **avis de recherche** partageable en image.
- **Défis du jour** : même référence pour tout le monde (minuit UTC) ; série quotidienne avec jours de repos.
- **Données** : profil versionné sur l'appareil, export / import d'une sauvegarde, effacement.
- 13 tests de plus (64 au total).

### Phase 1 — Consolidation
- **Corrigé** : une grille pouvait être impossible à finir, car deux cases n'avaient que la même réponse. La génération vérifie maintenant qu'une solution complète existe avec 9 personnages différents (couplage biparti).
- **Ajouté** : moteur commun dans `src/core/` (critères, couplage, hasard reproductible).
- **Ajouté** : recherche tolérante aux fautes de frappe (une lettre à partir de 4, deux à partir de 8) et sans tenir compte des espaces ; index calculé une seule fois.
- **Ajouté** : 51 tests automatisés (Vitest) : base de personnages, recherche, critères, génération des grilles, morpion, Devine, bingo, relais. Commandes `npm test` et `npm run check`.
- **Sécurité** : le relais n'accepte que le site du jeu (et le local), limite le débit de chaque joueur, valide et nettoie chaque message. L'hôte vérifie la forme des actions de son ami ; pseudo et messages sont bornés.
- **Documentation** : `docs/AUDIT.md`, `ROADMAP.md`.

## 2026-12-08 — en ligne
- Bingo (solo et à deux), nouveaux critères, indice dans la grille, site installable comme une appli.
