# ULIS ÉCHECS

Jeu d'échecs scolaire sans compte, avec :
- pseudo local au démarrage ;
- mode solo contre une IA réglable de 1 à 10 ;
- mode multijoueur en direct avec code de salle ;
- leçons simples sur les six pièces ;
- musique jazz originale synthétisée par le navigateur, avec bouton marche/arrêt et volume.

## Lancer le site sur son ordinateur

1. Installer Node.js (version 18 ou plus récente).
2. Décompresser le dossier.
3. Ouvrir un terminal dans le dossier du projet.
4. Lancer `npm install`.
5. Lancer `npm start`.
6. Ouvrir http://localhost:3000 dans un navigateur.

## Mettre le site en ligne

Déployer le dossier sur un hébergeur Node.js qui accepte les connexions WebSocket (par exemple un service d'hébergement Node). La commande de démarrage est `npm start`. Le port est fourni par la variable d'environnement `PORT`.

## À savoir

- Les parties multijoueurs sont conservées en mémoire sur le serveur : elles disparaissent lorsque le serveur redémarre ou que les deux joueurs quittent la partie.
- Aucun compte élève n'est créé. Les pseudos sont temporaires.
- Le navigateur doit être connecté à Internet pour charger la bibliothèque d'échecs, Socket.IO et la police web.
- La musique est créée en direct par synthèse audio dans le navigateur ; elle ne télécharge ni ne diffuse de morceau commercial.
- Cette version est une première version fonctionnelle. Pour une utilisation régulière en établissement, faire valider l'hébergement et les règles de confidentialité par un adulte responsable.
