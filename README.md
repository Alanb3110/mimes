# Mime à la carte

[Jouer sur GitHub Pages](https://alanb3110.github.io/mimes/)

Ouvre `index.html` dans un navigateur. Tire une carte, puis cache-la pour faire deviner le mime. Le chrono facultatif masque aussi la carte. Touche **Suivante** et passe le téléphone. Le prochain joueur touche **Voir ma carte**.

Sur une carte spéciale, **Trouvé** donne un gage au mime et **Pas trouvé** donne un gage au groupe. Cacher le gage masque aussi la réponse.

Les réglages sont conservés dans le navigateur si le stockage local est disponible. La sélection 7 ans est indicative. Vérifie le filtre avant une partie en famille. Les tirages restent en mémoire pendant la partie, même en changeant de filtre. Le bouton **Nouvelle partie** ou un rechargement efface cet historique.

## Ajouter des cartes

Dans `themes`, donne à chaque carte un identifiant unique et stable et un texte. Ajoute `"kidFriendly": true` uniquement après avoir vérifié son accessibilité aux enfants. Mets à jour les compteurs du catalogue et les tests associés.

## Tests

Depuis la racine du dépôt avec Node.js 20 ou plus récent, sans dépendance externe.

```sh
node --test tests/game.test.cjs
```

Les tests exécutent le script de la page avec une horloge et des contrôles simulés. Pour vérifier le rendu, ouvre aussi la page en portrait et en paysage, puis teste le passage du téléphone, le masquage du gage et la restauration des réglages.
