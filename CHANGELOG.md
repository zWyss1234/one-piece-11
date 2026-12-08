# Journal des modifications

## [Refonte] — branche `refonte` (pas encore en ligne)

### Phase 1 — Consolidation
- **Corrigé** : une grille pouvait être impossible à finir, car deux cases n'avaient que la même réponse. La génération vérifie maintenant qu'une solution complète existe avec 9 personnages différents (couplage biparti).
- **Ajouté** : moteur commun dans `src/core/` (critères, couplage, hasard reproductible).
- **Ajouté** : recherche tolérante aux fautes de frappe (une lettre à partir de 4, deux à partir de 8) et sans tenir compte des espaces ; index calculé une seule fois.
- **Ajouté** : 51 tests automatisés (Vitest) : base de personnages, recherche, critères, génération des grilles, morpion, Devine, bingo, relais. Commandes `npm test` et `npm run check`.
- **Sécurité** : le relais n'accepte que le site du jeu (et le local), limite le débit de chaque joueur, valide et nettoie chaque message. L'hôte vérifie la forme des actions de son ami ; pseudo et messages sont bornés.
- **Documentation** : `docs/AUDIT.md`, `ROADMAP.md`.

## 2026-12-08 — en ligne
- Bingo (solo et à deux), nouveaux critères, indice dans la grille, site installable comme une appli.
