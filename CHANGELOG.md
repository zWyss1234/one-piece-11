# Journal des modifications

## [Refonte] — branche `refonte` (pas encore en ligne)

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
