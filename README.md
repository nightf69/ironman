# Gerfaut

Jeu d'action en 3D, à la troisième personne, dans le navigateur. Tu pilotes une armure volante dans une ville inspirée de New York et tu donnes des ordres à la voix à Octave, ton intelligence de bord : lancer des missiles, lever le bouclier, monter, faire demi-tour.

Le téléphone sert de télécommande : il te filme et l'armure suit tes gestes, ou il reste dans ta main et tu l'inclines pour voler.

Tout est écrit en code : la ville, l'armure, les monstres, les bruitages, la musique. Le dépôt ne contient ni image, ni modèle 3D, ni fichier son.

L'univers est original. Le jeu part de l'idée d'un héros en armure qui défend une ville contre une invasion, avec ses propres personnages, ses propres monstres et ses propres morceaux.

## Lancer le jeu

```
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000 dans Chrome ou Edge. Ouvrir `index.html` d'un double-clic ne marche pas : le navigateur bloque alors les modules.

La musique est calculée au chargement, dans deux tâches de fond. Le premier morceau arrive quelques secondes après l'ouverture de la page.

## Jouer avec le téléphone

1. Ouvre le jeu sur le PC et choisis « Jouer avec le téléphone ».
2. Scanne le code affiché avec l'appareil photo du téléphone.
3. Sur le téléphone, choisis « Avec mes mouvements » ou « Téléphone en main ».

Avec tes mouvements : pose le téléphone debout, face à toi, à deux ou trois mètres. Il doit te voir de la tête aux hanches, avec la lumière devant toi. Le jeu fait d'abord répéter six gestes ; lever les deux bras passe à la suite. Sans téléphone, la caméra du PC fait le même travail.

| Geste | Action |
| --- | --- |
| Bras écartés | avancer ; à l'horizontale, plein gaz |
| Buste penché | tourner, ou se décaler quand une cible est suivie |
| Bras levés | décoller, monter |
| Genoux pliés | descendre |
| Une main tendue vers la caméra | canon, avec visée automatique |
| Deux mains tendues, puis ramenées | verrouiller, puis lancer les missiles |
| Poings près du visage | bouclier |
| Taper une fois dans ses mains | Larsen |
| Pas de côté vif | esquive |
| Main sur le cœur, une seconde | réparer |

Pour choisir une pièce entre deux vagues : bras gauche tendu sur le côté pour la première, les deux bras levés pour celle du milieu, bras droit pour la troisième. Lever les deux bras sort aussi de la pause.

Téléphone en main : incline-le vers l'avant pour avancer, sur le côté pour tourner. Les armes, le bouclier et les gaz sont des boutons. « Recentrer » prend la position actuelle comme point neutre, un coup sec sur le côté esquive, et « Parler » transmet un ordre à Octave tant que tu gardes le doigt dessus.

L'image reste dans l'appareil qui filme. Seules les positions de treize points du corps partent vers le PC, en liaison directe. Le service public de PeerJS met les deux appareils en relation au départ. La caméra et les capteurs du téléphone exigent une adresse en https : ils marchent sur GitHub Pages, pas sur une adresse locale en http.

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

Une manette fonctionne. Si tu ouvres le jeu lui-même sur le téléphone, les commandes sont à l'écran.

## Ce qui a été essayé

La lecture des gestes a été réglée et vérifiée avec un personnage virtuel filmé par une caméra virtuelle, lu par MediaPipe : 10 989 images, trois personnages, les deux tailles de modèle. Les poses tenues sont reconnues sur 97 à 100 % des images. Sur 69 gestes brefs, 67 sont vus et aucun n'est inventé. La liaison entre une page « téléphone » et une page « PC » a été jouée dans un navigateur de test. Personne n'a encore joué devant une vraie caméra, ni avec un vrai téléphone en main.

## Ordres à la voix

Pas besoin de dire « Octave » avant. Les ordres s'enchaînent : « monte et lance six missiles ».

- Armes : « lance les missiles », « trois missiles sur les frelons », « feu », « cessez le feu », « larsen », « bouclier », « baisse le bouclier ».
- Vol : « décolle », « monte », « descends », « avance », « recule », « à gauche », « décale à droite », « demi-tour », « plein gaz », « stop », « atterris », « rentre à l'atelier », « va sur la place ».
- Combat : « verrouille le bourdon », « cible suivante », « esquive », « répare-moi », « pilote automatique », « je reprends les commandes ».
- Le reste : « rapport », « musique suivante », « monte le son », « coupe la musique », « pause », « reprends ».

La reconnaissance vient du navigateur. Chrome et Edge envoient le son du micro à leur propre service de transcription ; le jeu, lui, n'enregistre rien. Firefox ne propose pas cette fonction : la touche T sert à écrire les mêmes ordres. Brave et Opera affichent un micro ouvert, mais leur service ne répond pas : le jeu le dit et renvoie vers Chrome ou Edge.

Sur l'écran titre, « Essayer le micro » montre le niveau du son, la liste des micros et la phrase comprise. En jeu, le point à côté de « J'écoute » grossit quand un son arrive, et la musique baisse dès que tu parles. Avec des haut-parleurs forts, un casque aide encore.

## Fichiers

- `js/main.js` : écrans, boucle de jeu, ordres traduits en actions.
- `js/voix.js`, `js/oreille.js` : reconnaissance, compréhension des phrases, voix d'Octave, choix et niveau du micro.
- `js/joueur.js`, `js/armure.js` : vol, caméra, modèle et animation de l'armure.
- `js/ville.js`, `js/facades.js`, `js/ciel.js` : la ville, ses matières, la lumière.
- `js/essaim.js`, `js/betes.js`, `js/armes.js` : monstres, boss, armes.
- `js/missions.js` : prise en main, vagues, pièces à choisir, tournée sans fin.
- `js/musique.js`, `js/son.js` : le groupe de rock synthétisé et les bruitages.
- `telephone.html` : la page que le téléphone ouvre.
- `js/telecommande.js`, `js/corps.js`, `js/lien.js` : répétition des gestes, lecture du corps, liaison entre les deux appareils.
- `js/pose.js`, `js/pose-travail.js`, `modeles/` : caméra et repérage du corps par MediaPipe.
- `js/fx.js`, `js/image.js`, `js/hud.js`, `js/entrees.js` : effets, rendu final, affichage, commandes.

`?qualite=basse`, `moyenne` ou `haute` force la qualité d'image.

## Si l'image est noire

Le jeu contrôle son image au chargement, puis toutes les trois secondes en partie. S'il la trouve noire, il retire les reflets, puis le halo, puis passe en rendu simple, et le dit sur l'écran titre. Si la carte graphique décroche, il recharge la page en image légère. En bas de « Commandes et ordres », une ligne donne la carte, la qualité et l'état du micro : c'est elle qu'il faut recopier pour signaler un problème.

## Licences

Three.js (MIT, `vendor/three/LICENSE`), MediaPipe et ses modèles de pose (Apache 2.0, `vendor/mediapipe/LICENSE`), PeerJS (MIT, `vendor/LICENSE-peerjs.txt`), qrcode-generator (MIT, `vendor/qrcode.mjs`) et la police Saira (OFL, `polices/LICENSE-Saira.txt`).
