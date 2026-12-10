# GéoAgglo : widget personnalisé pour ArcGIS Experience Builder (Developer Edition)

Jeu de géolocalisation de l'agglomération montargoise. Un seul widget, à poser dans une expérience qui contient une carte.

## Installation

1. Copiez le dossier `agglo-guessr` dans `client/your-extensions/widgets/` de votre Experience Builder Developer Edition.
2. Dans `manifest.json`, mettez dans `exbVersion` la version de votre Experience Builder.
3. Lancez `npm start` dans `client`, puis rechargez le builder.
4. Ajoutez le widget GéoAgglo dans votre expérience. Il peut être placé n'importe où et réduit au minimum : en Aperçu ou publié, son cadre laisse passer les clics vers la carte.

## Où modifier quoi

| Je veux changer | Fichier | Remarque |
|---|---|---|
| Les images d'accueil et du coin haut gauche | Panneau de réglages du widget > Images | |
| Le chronomètre | Panneau de réglages du widget > Chronomètre | |
| La limite de la vue de la carte | Panneau de réglages du widget > Vue de la carte | |
| Les couleurs (boutons, marqueurs, image de score) | `src/runtime/theme.ts` | Chaque couleur est expliquée en commentaire |
| La police de caractères | `src/runtime/theme.ts` | Variable FONT_FAMILY |
| Les textes (titres, boutons, messages) | Panneau de réglages du widget > Textes | Valeurs par défaut dans `src/runtime/textes.ts` |
| Les tailles, positions, arrondis, ombres | `src/runtime/style.ts` | Une propriété par ligne, avec son rôle |
| La taille des marqueurs et de la ligne sur la carte | `src/runtime/widget.tsx` | Constantes GUESS_SYMBOL, TRUTH_SYMBOL, LINE_SYMBOL en haut du fichier |
| Le barème des points | Réglages du widget dans le builder | Ou la fonction computeScore dans `utils.ts` |
| La taille des photos (1 600 et 480 pixels) | `src/runtime/utils.ts` | Fonction prepareImages |
| L'image de score partagée | `src/runtime/utils.ts` | Fonction buildScoreCard (1080 x 1350, dégradé bleu, couleurs de theme.ts) |
| Le déroulement du jeu | `src/runtime/widget.tsx` | Fonctions startRound, validate, next, replay |
| Le panneau de réglages | `src/setting/setting.tsx` | |
| L'icône du widget dans le builder | `icon.svg` | Carré coloré avec les lettres AG |

## Réglages par défaut (config.json)

Le fichier JSON n'accepte pas de commentaires, voici le rôle de chaque ligne.

| Clé | Rôle | Valeur par défaut |
|---|---|---|
| layerUrl | Adresse de la couche d'entités hébergée (se termine par /FeatureServer/0) | vide |
| orderField | Champ numérique qui donne l'ordre des manches | ordre |
| nameField | Champ texte du nom du lieu | nom |
| anecdoteField | Champ texte de l'anecdote (optionnel) | anecdote |
| maxRounds | Nombre de manches maximum | 5 |
| perfectDistance | Distance en mètres sous laquelle le score est maximum | 50 |
| maxDistance | Distance en mètres au-delà de laquelle le score est nul | 4000 |
| bonusEnabled | Ajoute une manche bonus (photo floue qui se défloute) | true |
| bonusSeconds | Durée du défloutage complet en secondes | 30 |
| bonusMaxPoints | Points de bonus maximum | 2500 |
| timerEnabled | Active le chronomètre par manche | false |
| timerSeconds | Durée d'une manche en secondes | 60 |
| lockView | Limite la vue de la carte | true |
| lockMargin | Marge de déplacement autour de la vue initiale, en % | 25 |
| lockMaxZoomOut | Dézoom maximal, en multiple de l'échelle initiale | 1.5 |
| introImageUrl | Adresse d'une image pour la fenêtre d'accueil (optionnel) | vide |
| cornerImageUrl | Adresse d'une image pour le coin haut gauche (optionnel) | vide |

Ces valeurs se modifient aussi dans le panneau de réglages du widget, sans toucher au fichier.

## Textes

Tous les textes du jeu (accueil, boutons, messages, erreurs, image de score) se modifient dans le panneau de réglages, section Textes, sans toucher au code. Un champ vide reprend le texte par défaut. Certains textes contiennent des variables entre accolades que le jeu remplace : `{count}` (nombre de manches), `{index}` (numéro de manche), `{points}` (score), `{max}` (score maximum), `{seconds}` (durée du chronomètre). Le nom du lieu et l'anecdote viennent de la couche, pas des textes.

## Images

- Image d'accueil : affichée en haut de la fenêtre d'accueil.
- Image du coin : affichée en haut à gauche pendant la partie. Si elle est vide, l'image d'accueil est reprise.
- Chaque image se choisit avec le sélecteur du builder, ou avec une adresse web (prioritaire si renseignée). Pour la changer plus tard, il suffit de choisir une autre image dans le panneau.
- L'image du coin (ou à défaut celle d'accueil) apparaît aussi sur l'image de score partagée. Si elle ne peut pas être lue, l'image de score est fabriquée sans elle.

## Manche bonus

Après les manches normales, une dernière manche affiche une photo très pixelisée qui se dépixelise peu à peu (le rond du haut montre l'avancement, avec le temps avant la photo nette). Une fenêtre animée l'annonce, puis la photo apparaît.

- Le lieu de la manche bonus est celui qui suit les manches normales dans la couche : avec 5 manches, c'est le lieu dont l'ordre est 6. S'il n'existe pas, il n'y a pas de manche bonus.
- Quand le joueur réduit la photo en vignette pour cliquer sur la carte, le défloutage s'arrête et la photo disparaît complètement. Un clic sur la vignette la réaffiche et le défloutage reprend.
- Points : score classique selon la distance, plus un bonus = bonus maximum x part de flou restante au moment du pari x précision du pari (score / 5 000). Un pari au hasard ne rapporte donc pas de bonus.
- Le chronomètre normal ne s'applique pas à la manche bonus.
- Réglages : panneau du widget > Manche bonus. Textes : section Manche bonus. Couleurs de la fenêtre d'annonce : `theme.ts` (bonusFrom, bonusTo). Paliers de pixelisation : panneau du widget > Manche bonus > « Paliers de pixelisation » (par défaut `1, 4, 8, 16, 32, 64, 128, 256` : un pixel géant, puis 4, 8, etc. sur le grand côté, puis la photo nette). Code dans `utils.ts` (`parsePixelSteps`, `drawPixelated`).

## Chronomètre

Activé dans le panneau, il démarre avec chaque manche (la photo en grand compte dans le temps) et s'affiche en rond sous le bandeau du haut : l'anneau blanc se remplit de bleu au fil du temps, le temps restant est au centre, et l'anneau passe au rouge sur les 10 dernières secondes. Sa taille et ses couleurs se règlent dans `style.ts` (.ag-timer) et `theme.ts` (timerFill, timerBg). À 0, le point déjà posé est validé ; sans point posé, la manche vaut 0 point et le vrai lieu est révélé.

## Vue de la carte

La zone autorisée est la vue de l'expérience au chargement, plus tous les lieux à deviner, agrandie de la marge réglée. Le dézoom est limité à l'échelle initiale multipliée par le coefficient réglé. Les réglages d'origine de la carte sont remis quand le widget disparaît. Pour changer la zone, modifiez la vue initiale de la carte dans le builder.

## Préparer la couche

- Couche d'entités hébergée de points, avec les pièces jointes activées : une seule photo par point (JPEG ou PNG).
- Champs : ordre (entier), nom (texte), anecdote (texte, optionnel).
- Donnez aux fichiers photos des noms neutres (pas gare_montargis.jpg).
- Partagez la couche publiquement si l'expérience est publique.
- Ne pas ajouter la couche à la carte : le widget la lit directement, les points restent invisibles.

## Changer les photos

Remplacez la pièce jointe, déplacez le point, mettez à jour le nom et l'anecdote. Le widget ne change pas.

## Comment ça marche

- Les points sont demandés au service en longitude et latitude (WGS84), le service convertit lui-même depuis le Lambert 93.
- Le pari du joueur est converti en longitude et latitude et la distance est calculée en mètres, sans module ArcGIS particulier, donc compatible avec toutes les versions de l'API.
- Les photos sont réduites au chargement (grande version et miniature) pour garder le jeu fluide.
- Le bouton de partage fabrique une image PNG : menu de partage du téléphone sur mobile, téléchargement sur ordinateur.

## Si les clics ne passent toujours pas dans la zone du widget

Le widget rend son cadre traversable automatiquement. Si une version d'Experience Builder ajoute un conteneur qui bloque quand même les clics, réduisez le widget au minimum dans le builder et placez-le dans un coin de la carte.

## Limites connues

- Dans le builder, le jeu est remplacé par un encart de diagnostic. Testez en Aperçu.
- La carte doit être en Web Mercator ou en WGS84.
- L'image de partage ne contient pas de mini-carte récapitulative.
- Le dossier `dist` n'est plus fourni : le serveur de développement d'Experience Builder le reconstruit à partir de `src`.
