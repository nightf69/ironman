# Gerfaut

Jeu d'action en 3D, à la troisième personne, dans le navigateur. Tu pilotes une armure volante dans une ville inspirée de New York et tu donnes des ordres à la voix à Octave, ton intelligence de bord : lancer des missiles, lever le bouclier, monter, faire demi-tour.

Tout est écrit en code : la ville, l'armure, les monstres, les bruitages, la musique. Le dépôt ne contient ni image, ni modèle 3D, ni fichier son.

L'univers est original. Le jeu part de l'idée d'un héros en armure qui défend une ville contre une invasion, avec ses propres personnages, ses propres monstres et ses propres morceaux.

## Lancer le jeu

```
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000 dans Chrome ou Edge. Ouvrir `index.html` d'un double-clic ne marche pas : le navigateur bloque alors les modules.

La musique est calculée au chargement, dans deux tâches de fond. Le premier morceau arrive quelques secondes après l'ouverture de la page.

## Commandes

| Touche | Action |
| --- | --- |
| Z Q S D | se déplacer |
| Espace, C | monter (ou décoller), descendre (ou se poser) |
| Maj | vol rapide, dirigé par la vue |
| Clic gauche | canons |
| Clic droit | garder pour verrouiller, relâcher pour lancer les missiles |
| E | Larsen, l'onde de choc |
| R | bouclier, il renvoie les tirs |
| A | esquive |
| Tab | suivre une cible |
| F | réparer |
| V, T | ouvrir ou couper le micro, écrire un ordre |
| M, N | morceau suivant, silence |
| Échap | pause |

Une manette fonctionne. Sur téléphone, les commandes sont à l'écran.

## Ordres à la voix

Pas besoin de dire « Octave » avant. Les ordres s'enchaînent : « monte et lance six missiles ».

- Armes : « lance les missiles », « trois missiles sur les frelons », « feu », « cessez le feu », « larsen », « bouclier », « baisse le bouclier ».
- Vol : « décolle », « monte », « descends », « avance », « recule », « à gauche », « décale à droite », « demi-tour », « plein gaz », « stop », « atterris », « rentre à l'atelier », « va sur la place ».
- Combat : « verrouille le bourdon », « cible suivante », « esquive », « répare-moi », « pilote automatique », « je reprends les commandes ».
- Le reste : « rapport », « musique suivante », « monte le son », « coupe la musique », « pause », « reprends ».

La reconnaissance vient du navigateur. Chrome et Edge envoient le son du micro à leur propre service de transcription ; le jeu, lui, n'enregistre rien. Firefox ne propose pas cette fonction : la touche T sert à écrire les mêmes ordres. Avec des haut-parleurs forts, la musique gêne le micro ; un casque règle le problème.

## Fichiers

- `js/main.js` : écrans, boucle de jeu, ordres traduits en actions.
- `js/voix.js` : reconnaissance, compréhension des phrases, voix d'Octave.
- `js/joueur.js`, `js/armure.js` : vol, caméra, modèle et animation de l'armure.
- `js/ville.js`, `js/facades.js`, `js/ciel.js` : la ville, ses matières, la lumière.
- `js/essaim.js`, `js/betes.js`, `js/armes.js` : monstres, boss, armes.
- `js/missions.js` : prise en main, vagues, pièces à choisir, tournée sans fin.
- `js/musique.js`, `js/son.js` : le groupe de rock synthétisé et les bruitages.
- `js/fx.js`, `js/image.js`, `js/hud.js`, `js/entrees.js` : effets, rendu final, affichage, commandes.

`?qualite=basse`, `moyenne` ou `haute` force la qualité d'image.

## Licences

Three.js (MIT, `vendor/three/LICENSE`) et la police Saira (OFL, `polices/LICENSE-Saira.txt`).
