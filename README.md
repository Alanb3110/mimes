# Mime à la carte

[Jouer sur GitHub Pages](https://alanb3110.github.io/mimes/)

Ouvre `index.html` dans un navigateur. Tire une carte, puis cache-la pour faire deviner le mime. Le chrono facultatif masque aussi la carte. Touche **Suivante** et passe le téléphone. Le prochain joueur touche **Voir ma carte**.

Ouvre **Thèmes et catégories** en haut de l’écran. Coche un thème entier ou touche son nom pour déplier ses catégories. Tu peux par exemple mélanger **Naïm** et **En vadrouille** pour jouer avec 200 cartes. La case d’un thème partiellement sélectionné affiche un tiret.

**Tout mélanger** réactive toutes les catégories des thèmes cochés. Les thèmes laissés de côté restent exclus. Le bouton **Valider** affiche le nombre de cartes disponibles avec le filtre actuel. Fermer la fenêtre sans valider annule les changements.

Le filtre 7 ans écarte les catégories sans carte adaptée. Si la sélection ne contient aucune carte compatible, le jeu propose les cartes adaptées des mêmes thèmes. Désactiver le filtre rétablit la sélection initiale si elle n’a pas été modifiée.

Pour jouer uniquement avec **Naïm**, désactive le filtre 7 ans, décoche les thèmes sélectionnés, ouvre **Expressions absurdes** et coche **Naïm**. Les 100 cartes associent chacune deux expressions. Fais deviner la phrase en gros, par exemple « Tirer à la courte échelle ». Les deux expressions d’origine sont visibles en dessous jusqu’à ce que tu caches la carte.

Sur une carte spéciale, **Trouvé** donne un gage au mime et **Pas trouvé** donne un gage au groupe. Cacher le gage masque aussi la réponse.

Les cartes à gage arrivent tous les 4 à 6 tirages. Par défaut, une étoile les signale. Dans les réglages, active **Gages surprises** pour découvrir après chaque résultat s’il y a un gage. Le changement s’applique au prochain tirage. **Passer** saute le tour sans attribuer de gage.

Les 13 catégories comptent chacune 100 cartes. En cochant les trois thèmes hors Halloween, tu peux jouer avec 1 000 cartes, dont 440 dans la sélection 7 ans.

| Thème | Cartes | Sélection 7 ans |
| --- | ---: | ---: |
| Expressions absurdes | 400 | 80 |
| Halloween | 300 | 165 |
| Animaux décalés | 300 | 180 |
| Petites galères | 300 | 180 |
| **Total** | **1 300** | **605** |

Les réglages sont conservés dans le navigateur si le stockage local est disponible. La sélection 7 ans est indicative. Vérifie le filtre avant une partie en famille. Les tirages restent en mémoire pendant la partie, même en changeant de filtre. Le bouton **Nouvelle partie** ou un rechargement efface cet historique.

## Jouer en équipes

Choisis tes thèmes et tes réglages, puis touche **Jouer en équipes** sur l’accueil. Donne un nom à chacune des 2 à 4 équipes ou garde les noms proposés. Choisis 1, 3, 5 ou 10 manches. Par défaut, deux équipes jouent trois manches, soit six tours.

Chaque équipe joue une carte par manche. Le mime fait deviner la carte à ses coéquipiers. **Trouvé** rapporte un point. **Pas trouvé** et **Passer** terminent le tour sans point. Le chrono reste facultatif. À zéro, les joueurs valident eux-mêmes le résultat. Les gages conservent leurs règles et ne changent pas le score.

Touche le bandeau de l’équipe pour voir les scores ou quitter la partie. Le classement final affiche aussi les égalités. **Rejouer** conserve les noms et remet les compteurs à zéro. Un rechargement de la page efface la partie en cours.

## Emporter le jeu

Dans Safari sur iPhone, ouvre **Partager**, puis **Sur l’écran d’accueil**. Active **Ouvrir comme app web** si proposé, puis choisis **Ajouter**. Sur les navigateurs compatibles, le bouton **Installer le jeu** peut aussi apparaître dans les réglages.

Ouvre une première fois le jeu depuis son icône avec Internet et attends **Prêt à jouer hors connexion** dans les réglages. Vérifie les thèmes et le filtre enfant dans cette fenêtre. Le navigateur peut gérer un stockage distinct pour l’application installée. Une suppression des données du site nécessite une nouvelle ouverture en ligne.

Le maintien de l’écran allumé pendant le mime et la double vibration en fin de chrono sont facultatifs. Les réglages correspondants apparaissent uniquement si le navigateur expose ces fonctions. Le système peut les refuser, notamment pour économiser la batterie.

## Ajouter des cartes

Dans `themes`, donne à chaque carte un identifiant unique et stable et un texte. Ajoute `"kidFriendly": true` uniquement après avoir vérifié son accessibilité aux enfants. Mets à jour les compteurs du catalogue et les tests associés.

## Tests

Depuis la racine du dépôt avec Node.js 20 ou plus récent, sans dépendance externe.

```sh
node --test tests/*.test.cjs
```

Les tests exécutent le script de la page avec une horloge et des contrôles simulés. Pour vérifier le rendu, ouvre aussi la page en portrait et en paysage, puis teste le passage du téléphone, le masquage du gage et la restauration des réglages.

Pour les contrôles de mise en page, ouvrir [le banc d’essai](https://alanb3110.github.io/mimes/tests/layout.html) et choisir **Tester tous les formats**. Les cadres simulent des dimensions de fenêtres en pixels CSS. Ils ne reproduisent pas les particularités de Safari sur iPhone.

Les tests hors connexion utilisent un réseau et un cache simulés. Pour un essai sur appareil, charge le jeu en ligne, attends le statut de disponibilité, ferme le jeu, passe en mode avion puis rouvre-le depuis son icône. Vérifie le tirage et les réglages.

Pour une nouvelle version, actualiser la version du cache et de l’URL de préchargement dans `sw.js`, la balise `mimes-app` dans `index.html` et le lien du cadre dans `tests/layout.html`. Le jeu privilégie le réseau à l’ouverture pour récupérer les mises à jour.

## Feuille de route

- [x] V1.1 — Passage du téléphone, réglages mémorisés, chronomètre et suivi des tirages.
- [x] V1.2 — Gages surprises facultatifs, nouveaux thèmes et sélection 7 ans élargie.
- [x] V1.3 — **Refonte esthétique**. Illustrations originales, cartes par thème, commandes adaptées à chaque tour et mise en page paysage.
- [x] V1.4 — Sélection de plusieurs thèmes, compteur de cartes et mémorisation du mélange.
- [x] V1.5 — Installation, jeu hors connexion, maintien de l’écran allumé et vibrations facultatives.
- [x] V2.0 — Équipes, manches, scores et classement facultatifs.
- [x] V2.1 — Naïm, 30 mélanges de deux expressions.
- [x] V2.2 — Choix des catégories par thème et mélange des thèmes cochés.
- [x] V2.3 — 770 nouveaux mimes pour atteindre 100 cartes dans chacune des 13 catégories.
