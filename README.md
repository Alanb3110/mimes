# Mime à la carte

[Jouer sur GitHub Pages](https://alanb3110.github.io/mimes/)

Ouvre `index.html` dans un navigateur. Tire une carte, puis cache-la pour faire deviner le mime. Le chrono facultatif masque aussi la carte. Touche **Suivante** et passe le téléphone. Le prochain joueur touche **Voir ma carte**.

Touche le menu des thèmes, coche un ou plusieurs thèmes et valide. Le total indiqué tient compte du filtre 7 ans. Avec plusieurs thèmes, le jeu mélange toutes leurs catégories et chaque carte a la même probabilité d’être tirée. Avec un seul thème, tu peux choisir une catégorie. Le navigateur mémorise les thèmes sélectionnés.

Sur une carte spéciale, **Trouvé** donne un gage au mime et **Pas trouvé** donne un gage au groupe. Cacher le gage masque aussi la réponse.

Les cartes à gage arrivent tous les 4 à 6 tirages. Par défaut, une étoile les signale. Dans les réglages, active **Gages surprises** pour découvrir après chaque résultat s’il y a un gage. Le changement s’applique au prochain tirage. **Passer** saute le tour sans attribuer de gage.

| Thème | Cartes | Sélection 7 ans |
| --- | ---: | ---: |
| Expressions absurdes | 170 | 50 |
| Halloween | 210 | 105 |
| Animaux décalés | 60 | 40 |
| Petites galères | 60 | 40 |
| **Total** | **500** | **235** |

Les réglages sont conservés dans le navigateur si le stockage local est disponible. La sélection 7 ans est indicative. Vérifie le filtre avant une partie en famille. Les tirages restent en mémoire pendant la partie, même en changeant de filtre. Le bouton **Nouvelle partie** ou un rechargement efface cet historique.

## Ajouter des cartes

Dans `themes`, donne à chaque carte un identifiant unique et stable et un texte. Ajoute `"kidFriendly": true` uniquement après avoir vérifié son accessibilité aux enfants. Mets à jour les compteurs du catalogue et les tests associés.

## Tests

Depuis la racine du dépôt avec Node.js 20 ou plus récent, sans dépendance externe.

```sh
node --test tests/game.test.cjs
```

Les tests exécutent le script de la page avec une horloge et des contrôles simulés. Pour vérifier le rendu, ouvre aussi la page en portrait et en paysage, puis teste le passage du téléphone, le masquage du gage et la restauration des réglages.

Pour les contrôles de mise en page, ouvrir [le banc d’essai](https://alanb3110.github.io/mimes/tests/layout.html) et choisir **Tester tous les formats**. Les cadres simulent des dimensions de fenêtres en pixels CSS. Ils ne reproduisent pas les particularités de Safari sur iPhone.

## Feuille de route

- [x] V1.1 — Passage du téléphone, réglages mémorisés, chronomètre et suivi des tirages.
- [x] V1.2 — Gages surprises facultatifs, nouveaux thèmes et sélection 7 ans élargie.
- [x] V1.3 — **Refonte esthétique**. Illustrations originales, cartes par thème, commandes adaptées à chaque tour et mise en page paysage.
- [x] V1.4 — Sélection de plusieurs thèmes, compteur de cartes et mémorisation du mélange.
- [ ] Ajouter le jeu hors connexion et le maintien de l’écran allumé, avec vibrations facultatives si disponibles.
- [ ] V2.0 — Proposer des équipes, des manches et des points en option, tout en conservant le jeu immédiat.
