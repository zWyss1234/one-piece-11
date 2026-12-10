# Tester une partie classée en vrai (deux comptes)

Les parties classées ont été testées automatiquement en local. Pour les essayer sur le vrai site, il faut deux comptes qui cherchent un adversaire **au même moment**.

1. **Deux appareils** (ou un ordinateur avec une fenêtre normale et une fenêtre de navigation privée), sur https://zwyss1234.github.io/one-piece-11/.
2. Sur chacun : **Profil → Créer un compte** (deux pseudos différents).
3. Sur chacun : **Multijoueur → Partie classée**, puis **Chercher un adversaire** sur le **même jeu** (Morpion, Bingo ou Devine le perso), à moins de 3 minutes d'écart.
4. La partie s'ouvre des deux côtés avec « Partie classée · … · Elo 1000 contre 1000 ».
5. À vérifier :
   - un joueur ne peut jouer que pendant son tour, et le chrono (45 s) avance des deux côtés ;
   - en **Devine**, les indices s'affichent sans que le nom du mystère apparaisse avant la fin ;
   - à la fin : « Classement Elo : 1016 (+16) » pour le gagnant, « 984 (−16) » pour le perdant, et le bouton « Partager » ;
   - **Classements → Elo** montre les deux joueurs.
6. Côté serveur : tableau de bord Cloudflare → Workers → `one-piece-11-relais` → **Logs**. Chaque fin de partie écrit une ligne `{"ranked":"CODE","mode":"…","winner":"X|O|draw|void","elo":"ok"}`. `"elo":"non enregistré"` signale un problème.

Les deux comptes de test peuvent ensuite être supprimés depuis **Profil → Supprimer mon compte** (pseudo et scores effacés du serveur).
