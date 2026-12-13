# Journal des modifications

## 2026-12-13 — Test de bout en bout d'une partie classée jouée jusqu'au bout
- Le test des parties classées enchaîne maintenant, avec les deux mêmes comptes, un abandon puis une vraie partie de morpion jouée jusqu'à une ligne gagnante : le serveur arbitre, l'Elo des deux joueurs bouge d'autant (somme nulle) et le classement Elo garde les nouveaux scores. Aucun changement du site ni du serveur.

## 2026-12-10 (suite) — Devine classé, badges de saison, partage, âges au décès
- **Devine le perso en partie classée** : le serveur garde le personnage mystère ; les navigateurs ne reçoivent que les indices de chaque proposition et les indices bonus, jamais le nom avant la fin. Vérifié par un test de bout en bout qui lit les messages reçus.
- **Badges de fin de saison** (page Profil, avec un compte) : le top 10 de chaque saison terminée, calculé par le serveur. La première saison se termine le 28 février 2027.
- **Partager un résultat classé** : bouton « Partager » sous le nouvel Elo.
- **Âges** : 30 personnages morts avaient un âge inconnu alors que le wiki donne leur âge au décès (Roger 53 ans, Oden 39…). Ajoutés à partir du défi du 11 décembre ; les défis déjà publiés ne changent pas.
- **Plusieurs joueurs sur le même wifi** : la limite de requêtes par adresse passe de 120 à 240 par minute, et la recherche classée interroge le serveur toutes les 3 s au lieu de 2.
- **Journaux du serveur** activés (Cloudflare, offre gratuite), sans donnée personnelle.

## 2026-12-10 — Parties classées, invitations, salons publics, classements du mois et des saisons, finitions
- **Parties classées** (Multijoueur, avec un compte) : Morpion ou Bingo contre un joueur au hasard. Le serveur fait l'arbitre : il tire la grille ou le paquet, vérifie chaque réponse, tient le chrono (45 s) et décide de l'abandon (quitter, ou rester déconnecté plus d'une minute). Une partie dont l'adversaire n'arrive pas est annulée sans effet. Devine n'est pas proposé en classé : le personnage mystère serait lisible dans les données de la partie.
- **Elo** : un classement par jeu, départ à 1000, affiché après chaque partie classée et dans Classements → Elo.
- **Inviter un ami** : en créant une partie, la liste de tes amis s'affiche ; l'invitation apparaît en haut de leur page pendant 10 minutes.
- **Salons publics** : l'hôte peut afficher sa partie dans la liste publique ; n'importe qui la rejoint d'un appui, sans chat.
- **Classements du mois et des saisons** (saisons de 3 mois : hiver = décembre à février…), aussi entre amis.
- **Finitions** : signes ✓ / ✗ / ≈ en plus des couleurs (Devine, Plus ou moins, Draft, Qui se cache ?), animations de bonne et mauvaise réponse dans les quiz et récapitulatif qui arrive ligne par ligne (adoucies si « réduire les animations » est activé), consignes de Chronologie et Draft qui ne s'éclatent plus en colonnes sur mobile, onglets des classements qui passent à la ligne.
- **Guide de contribution** : `CONTRIBUTING.md`.

## 2026-12-09 — Signalements, rareté de la grille, amis, partie rapide
- **Signaler une erreur** : sous une réponse refusée (Grille, Morpion, Bingo, Survie), un lien permet de dire « ce personnage remplit pourtant ce critère », avec une précision facultative. Anonyme. Les signalements identiques sont regroupés et comptés. Liste privée : `#/signalements`, protégée par le jeton `ADMIN_TOKEN` (secret Cloudflare, jamais dans le site).
- **Outil d'audit** : `npm run audit` refait la comparaison avec les wikis anglais et français et écrit `reports/audit-wikis.md` ; il échoue si les deux wikis contredisent le jeu.
- **Rareté de la grille** : après la grille du jour (ou d'un jour passé), la part des joueurs classés qui ont donné la même réponse, case par case, et un score de rareté (plus il est bas, plus c'est original). Calculé à partir des scores vérifiés par le serveur ; pour le défi encore ouvert, visible seulement après l'avoir fini avec un compte.
- **Amis** (page Profil) : ajout par pseudo, la personne doit accepter. Classement « Amis » pour les défis du jour et la semaine (page Classements). Supprimer son compte retire aussi ses amis.
- **Partie rapide** (Multijoueur) : le serveur réunit deux joueurs qui cherchent en même temps. Pas de chat ni de lien d'invitation avec un inconnu.

## 2026-12-09 — Audit complet de la base de personnages
- Chaque personnage (381) et chaque critère (43) croisés entre le wiki anglais et le wiki français (fiches et catégories). Les corrections sont dans `src/data/fixes.ts`, avec leur justification ; elles restent appliquées si la base est régénérée.
- **Sans fruit du démon** : 161 personnages qu'aucun des deux wikis ne dote d'un fruit comptent maintenant (ex. Garp, Crocus, Kaya, Makino). Écartés : Dragon, Rocks D. Xebec, Scopper Gaban, Figarland Shamrock (pouvoirs encore inconnus).
- **Épéistes** ajoutés : Orochi, Ryuboshi, Manboshi, Kuroobi, Chaka, Lola, Holdem et 9 autres.
- **Équipages** : Orochi et Fukurokuju (anciens Cent Bêtes), Streusen (Rocks) ; Stussy retirée de Rocks (c'est un clone de l'originale).
- **Fruits** : Blamenco, Wolf, Vasco Shot, Captain John, S-Snake (Paramecia, plus Zoan), Luffy accepté aussi en Paramecia, Tamago et Onigumo en Zoan.
- **Haki** : Yasopp, Speed, Loki, Aphelandra (armement) ; Beckman, Lucky Roux, Helmeppo, Kyros (observation) ; Douglas Bullet.
- **Primes** : Garp et les amiraux Akainu, Kizaru, Fujitora, Ryokugyu (≥ 1 milliard) ; Jango (9 M).
- **Autres** : Ryuma apparaît au chapitre 448 (pas après l'ellipse) ; Captain John, Victoria Cindry, Oars, Kumacy et Shaka sont morts ; Ain et Isuka sont des personnages féminins ; Charlotte Praline et Chimney comptent comme sirènes.
- Les défis du jour déjà publiés ne changent pas : grilles passées figées, et le Draft et Plus ou moins d'aujourd'hui gardent les anciennes primes. Les corrections d'indices comptent à partir du défi du 10 décembre.

## 2026-12-09 — Correctif : Loki et Harald sont des géants
- Le wiki ne range pas encore Loki et Harald dans la catégorie des géants : ils ne comptaient donc pas pour le critère « Géant ». Corrigé dans la base (et dans la collecte, `RACE_FIXES` dans `scripts/characters/config.ts`).
- Les grilles du jour déjà publiées (aujourd'hui et quelques jours rejouables dans l'historique) sont figées, pour que la correction ne les change pas.

## 2026-12-09 — Comptes et classements en ligne
- **Compte** (page Profil) : pseudo unique et mot de passe, sans e-mail. La progression (prime, collection, statistiques) est sauvegardée en ligne et retrouvée sur un autre appareil ; si les deux ont déjà une progression, tu choisis laquelle garder. Suppression du compte à tout moment.
- **Classements** : les 8 défis du jour, par mode (aujourd'hui et hier), et le classement de la semaine (jusqu'à 100 points par défi). Un défi fini sans compte est envoyé si tu crées ton compte dans la journée.
- **Scores vérifiés** : le jeu envoie les coups joués, pas le score. Le serveur rejoue la partie du jour avec les mêmes règles et calcule le score lui-même ; une partie impossible est refusée.
- **Sécurité** : mots de passe jamais stockés (empreinte PBKDF2-SHA256 salée), jetons de session stockés hachés, seul le site du jeu peut appeler l'API, limites de débit et blocage après 8 essais ratés.
- **Vie privée** : public = pseudo et scores des défis du jour. La prime, la collection et les statistiques restent privées.
- Nouvelle icône et nouvelle image de partage aux couleurs du site.

## 2026-12-09 — QR code pour le jeu à deux
- En créant une partie en ligne, un QR code s'affiche sous le lien d'invitation : l'ami le scanne avec l'appareil photo de son téléphone et rejoint la partie directement. Le code est dessiné sur l'appareil (bibliothèque `uqr`), rien n'est envoyé à un service extérieur.

## 2026-12-08 (nuit) — Nouvelles couleurs
- Fini le bleu marine à dégradés : le site prend les couleurs d'une page de manga imprimée. Fond encre chaude (ou papier en thème clair), trame de points, aplats de rouge et de jaune paille, bords et ombres d'encre, coins moins arrondis.
- Bandeau d'accueil rouge, couvertures de modes et en-têtes de pages en aplats tramés.
- Contrastes vérifiés (Lighthouse accessibilité 100).

## 2026-12-08 (nuit) — Nouvelle interface illustrée
- **Accueil** : grand bandeau avec cinq avis de recherche (Zoro, Nami, Luffy, Law, Shanks), accès direct à la grille du jour.
- **Défis du jour** en tuiles, avec la barre d'avancement de la journée.
- **Modes de jeu** : chaque mode a sa couverture illustrée (sa couleur, son icône et trois personnages).
- **Pages Jouer, Défis, Multijoueur, Collection et Classements** : en-tête illustré.
- Les images sont les photos du wiki déjà utilisées dans les jeux ; les vagues et le décor sont dessinés pour le site.

## 2026-12-08 (soir) — Multijoueur, nouveaux indices, défis de la semaine

### Jeu à deux
- **Abandon** : bouton « Abandonner » (avec confirmation) dans les 4 jeux à deux ; l'adversaire gagne la manche.
- **Reconnexion** : après une coupure réseau ou une mise en veille, le jeu se reconnecte tout seul (jusqu'à 90 s). Recharger la page en pleine partie la reprend, côté hôte comme côté invité ; rouvrir le lien d'invitation reprend sa place.
- **Adversaire déconnecté** : message à l'écran et chrono en pause jusqu'à son retour. Quand il quitte vraiment, on est prévenu.
- **Confrontations** : bilan contre chaque ami et contre l'ordinateur (page Multijoueur, et pendant la partie).
- Relais : chaque joueur a une clé secrète pour reprendre sa place ; une place n'est libérée que si le joueur quitte ; partie oubliée après 2 h sans joueur.

### Modes
- **Devine** : trois nouveaux indices (race, âge, statut) et des indices bonus sur le mystère après 3, 5 et 7 erreurs (saga d'apparition, fruit du démon, initiale).
- **Grille** : grilles au hasard à thème (Équipages, Pouvoirs, Origines, Titres et primes), chrono facultatif avec meilleur temps, grilles des 14 jours précédents à rejouer.
- **Bingo** : cartes à thème, chrono facultatif, 400 000 ฿ par ligne complète.
- **Plus ou moins** : catégorie âge (hors défi du jour, dont la rotation ne change pas).
- **Défis de la semaine** : une grille expert à thème, la même pour tous, et 4 missions hebdomadaires avec prime à réclamer, calculées sur les parties vraiment jouées.

### Qualité
- Messages de jeu annoncés aux lecteurs d'écran ; animations de fin de partie (fondus seulement en mouvement réduit).
- Tests de bout en bout (`npm run e2e`) et mesures Lighthouse : accessibilité 100. 146 tests unitaires.

## 2026-12-08 — Correctif Chronologie
- **Corrigé** : une seule erreur d'ordre faisait perdre presque toute la manche (ex. Robin, Amande, Augur, Hattori comptait 1/4). Chaque personnage qui reste dans le bon ordre par rapport aux autres rapporte maintenant un point (3/4 dans cet exemple). Victoire à partir de 16/20.
- Fond de page étendu sous les barres du navigateur.

## 2026-12-08 — Refonte, en ligne

Relais multijoueur sécurisé déployé le même jour : seul le site du jeu peut s'y connecter, débit limité, messages vérifiés.

### Qui se cache ?, Draft, Bingo 4×4 / 5×5, anti-spoiler
- **Qui se cache ?** (mode Silhouette) : une photo très zoomée et floue qui se précise à chaque essai ; 5 personnages, 4 essais chacun, défi du jour. Les photos du wiki ont un décor, d'où ce dévoilement plutôt qu'une silhouette noire.
- **Draft de primes** : 6 tours, 3 pirates par tour, recruter la plus grosse prime (cachée) ; score en % du meilleur équipage possible, défi du jour.
- **Bingo 4×4 et 5×5** en solo au hasard, avec le nombre de lignes complètes. Le bingo du jour reste en 3×3.
- **Anti-spoiler** (Paramètres) : indique ton dernier chapitre lu ; les parties au hasard ne montrent plus les personnages apparus après. Les défis du jour ne sont pas filtrés (mêmes pour tout le monde).
- **Corrigé** : une photo pouvait rester affichée un instant sous le nom du personnage suivant.
- 2 succès de plus, 21 tests de plus (115 au total).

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
