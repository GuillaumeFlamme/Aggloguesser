// FICHIER DES TEXTES
// Tous les textes visibles par le joueur sont ici, avec leur valeur PAR DÉFAUT.
// Chacun peut être modifié sans toucher au code : panneau de réglages du widget > section "Textes".
// Un texte laissé vide dans le panneau retrouve sa valeur par défaut (celle de ce fichier).
//
// Variables : certains textes contiennent des mots entre accolades, par exemple {count}.
// Le jeu les remplace par la vraie valeur. Ne les supprimez pas (sauf si vous voulez volontairement ne pas les afficher).

// Valeurs par défaut de tous les textes.
const DEFAULTS = {
  // --- Accueil ---
  title: 'GéoAgglo', // titre du jeu (accueil, image de score)
  loading: 'Chargement de GéoAgglo en cours', // message pendant le chargement des photos et des points
  introText: '{count} lieux de l’agglomération montargoise à retrouver. Observez la photo, placez votre point sur la carte et gagnez des points selon votre précision.', // texte d'accueil, {count} = nombre de manches
  introTimer: 'Vous avez {seconds} secondes par manche.', // ligne ajoutée à l'accueil si le chronomètre est actif, {seconds} = durée
  playButton: 'Jouer', // bouton de l'accueil
  mapNotConfigured: 'Carte non configurée', // bouton d'accueil quand aucune carte n'est choisie dans les réglages
  mapLoading: 'Chargement de la carte en cours', // bouton d'accueil tant que la carte n'est pas prête
  logoAlt: 'Logo', // description de l'image d'accueil et du coin haut gauche (lecteurs d'écran)

  // --- Pendant une manche ---
  roundLabel: 'Manche {index} sur {count}', // bandeau du haut, {index} = manche en cours, {count} = nombre de manches
  scoreLabel: 'Score : {points} pts', // bandeau du haut, {points} = score cumulé
  photoAlt: 'Où cette photo a-t-elle été prise ?', // description de la photo en grand (lecteurs d'écran)
  photoHint: 'Touchez pour afficher la carte', // invitation sous la photo en grand
  thumbAlt: 'Photo à retrouver', // description de la vignette (lecteurs d'écran)
  thumbLabel: 'Agrandir', // libellé sous la vignette
  thumbAria: 'Agrandir la photo', // description du bouton vignette (lecteurs d'écran)
  hintNoGuess: 'Touchez la carte pour placer votre point.', // aide quand aucun point n'est posé
  hintGuess: 'Vous pouvez déplacer votre point.', // aide quand un point est posé
  guessButton: 'Deviner', // bouton de validation

  // --- Manche bonus ---
  introBonus: 'Une manche bonus avec une photo floue vous attend à la fin.', // ligne ajoutée à l'accueil s'il y a une manche bonus
  bonusLabel: 'Manche bonus', // bandeau du haut pendant la manche bonus
  bonusModalTitle: 'MANCHE BONUS', // grand titre de la fenêtre d'annonce
  bonusModalText: 'La photo est floue et se défloute peu à peu. Plus vous la trouvez tôt, plus vous gagnez de points bonus !', // explication dans la fenêtre d'annonce
  bonusModalButton: 'C’est parti !', // bouton de la fenêtre d'annonce
  bonusNextButton: 'Manche bonus', // bouton après la dernière manche classique
  bonusPill: 'Bonus jusqu’à +{points}', // pastille sous le chronomètre, {points} = bonus encore possible
  bonusHintNoGuess: 'Défloutage en pause. Touchez la carte pour placer votre point.', // aide quand aucun point n'est posé (manche bonus)
  bonusThumbLabel: 'Revoir la photo', // libellé de la vignette masquée (manche bonus)
  bonusThumbAria: 'Réafficher la photo et reprendre le défloutage', // description du bouton vignette (lecteurs d'écran)
  bonusResult: 'Bonus de rapidité : +{points} pts', // carte de résultat de la manche bonus, {points} = bonus gagné
  bonusRecap: 'Bonus', // libellé de la manche bonus dans le récapitulatif et l'image de score

  // --- Révélation ---
  placeWas: 'C’était :', // texte devant le nom du lieu
  legendGuess: 'Votre point', // légende du marqueur du joueur
  legendTruth: 'Le vrai lieu', // légende du marqueur du vrai lieu
  pointsSuffix: 'pts', // abréviation de "points"
  timeUp: 'Temps écoulé', // affiché à la place de la distance si le temps est écoulé sans point posé
  nextRound: 'Manche suivante', // bouton pour passer à la manche suivante
  seeScore: 'Voir mon score', // bouton après la dernière manche

  // --- Écran final ---
  finalTitle: 'Bravo !', // titre de l'écran final
  finalGreat: 'Impressionnant', // score de 80 % ou plus
  finalGood: 'Beau parcours', // score de 50 à 79 %
  finalOk: 'Pas mal du tout', // score de 25 à 49 %
  finalLow: 'Merci d’avoir joué', // score de moins de 25 %
  outOf: 'sur {max} points', // sous le score, {max} = score maximum possible
  roundRecap: 'Manche {index}', // ligne du récapitulatif, {index} = numéro de manche
  shareButton: 'Partager mon score', // bouton de partage
  shareBusy: 'Création de l’image en cours', // bouton de partage pendant la création de l'image
  replayButton: 'Rejouer', // bouton pour recommencer
  shareSaved: 'Image enregistrée dans vos téléchargements.', // message après un téléchargement sur ordinateur
  shareFailed: 'Impossible de créer l’image de score.', // message si la création de l'image échoue
  shareText: 'J’ai fait {points} points sur GéoAgglo !', // texte joint au partage sur mobile, {points} = score

  // --- Image de score partagée ---
  cardSubtitle: 'Agglomération montargoise', // sous-titre de l'image
  myScore: 'Mon score', // libellé au-dessus du score dans l'image

  // --- Messages d'erreur ---
  errNeedLayerUrl: 'Renseignez l’URL de la couche dans les paramètres du widget.', // aucune URL de couche dans les réglages
  errModules: 'Impossible de charger les modules ArcGIS (version de l’API incompatible ?).', // échec du chargement des modules
  errLayerTimeout: 'La couche ne répond pas : vérifiez l’URL et le partage de la couche.', // la couche ne se charge pas
  errQueryTimeout: 'La couche ne renvoie pas ses points : vérifiez son partage.', // la requête des points ne répond pas
  errNoRounds: 'Aucune manche trouvée : vérifiez que la couche contient des points avec une photo jointe.', // aucun point exploitable
  errBadProjection: 'Système de coordonnées de la carte non pris en charge (utilisez une carte en Web Mercator ou WGS84).', // carte dans un autre système
  errComputeFailed: 'Calcul impossible : ', // début du message si le calcul de distance échoue

  // --- Encart de diagnostic (visible uniquement dans le builder) ---
  builderTitle: 'GéoAgglo', // titre de l'encart
  builderMapLinked: 'Carte liée', // la carte est choisie
  builderMapNotLinked: 'Choisissez une carte dans les paramètres.', // aucune carte choisie
  builderLoading: 'Chargement des données en cours', // les points se chargent
  builderRounds: 'Manches chargées : {count}', // {count} = nombre de manches chargées
  builderHint: 'Le jeu s’affiche en mode Aperçu ou une fois publié.' // rappel pour tester le jeu
}

/** Nom d'un texte (clé de l'objet ci-dessus). */
export type TextKey = keyof typeof DEFAULTS

/** Valeurs par défaut de tous les textes. */
export const TEXT_DEFAULTS: Record<TextKey, string> = DEFAULTS

/** Variables que l'on peut insérer dans un texte : { count: 5 } remplace {count}. */
export type TextVars = Record<string, string | number>

/** Fonction qui renvoie un texte (modifié ou par défaut) avec ses variables remplacées. */
export type Translate = (key: TextKey, vars?: TextVars) => string

/**
 * Fabrique la fonction qui donne les textes.
 * "custom" contient les textes modifiés dans le panneau de réglages (peut être vide ou absent).
 */
export function makeTranslate (custom?: { [key: string]: string } | null): Translate {
  return (key, vars) => {
    const own = custom?.[key] // texte modifié par l'utilisateur, s'il existe
    const raw = typeof own === 'string' && own.trim() !== '' ? own : TEXT_DEFAULTS[key] // texte vide ou absent : valeur par défaut
    if (!vars) return raw // pas de variables à remplacer
    return raw.replace(/\{(\w+)\}/g, (match: string, name: string) => // remplace chaque {nom} par sa valeur
      name in vars ? String(vars[name]) : match // variable inconnue : on laisse le texte tel quel
    )
  }
}

// ---------------------------------------------------------------
// LISTE DES CHAMPS DU PANNEAU DE RÉGLAGES (groupes, libellés, variables disponibles)
// ---------------------------------------------------------------
export interface TextField {
  key: TextKey // nom du texte
  label: string // libellé dans le panneau de réglages
  vars?: string // variables utilisables dans ce texte (affichées en aide)
  long?: boolean // true : champ sur plusieurs lignes
}

export interface TextGroup {
  title: string // titre du groupe dans le panneau
  fields: TextField[] // champs du groupe
}

export const TEXT_GROUPS: TextGroup[] = [
  {
    title: 'Accueil',
    fields: [
      { key: 'title', label: 'Titre du jeu' },
      { key: 'introText', label: 'Texte d’accueil', vars: '{count}', long: true },
      { key: 'introTimer', label: 'Phrase du chronomètre (si actif)', vars: '{seconds}' },
      { key: 'playButton', label: 'Bouton Jouer' },
      { key: 'mapNotConfigured', label: 'Bouton : carte non configurée' },
      { key: 'mapLoading', label: 'Bouton : carte en chargement' },
      { key: 'loading', label: 'Message de chargement' },
      { key: 'logoAlt', label: 'Description de l’image (accessibilité)' }
    ]
  },
  {
    title: 'Pendant une manche',
    fields: [
      { key: 'roundLabel', label: 'Numéro de manche', vars: '{index} {count}' },
      { key: 'scoreLabel', label: 'Score en cours', vars: '{points}' },
      { key: 'photoAlt', label: 'Description de la photo (accessibilité)' },
      { key: 'photoHint', label: 'Invitation sous la photo' },
      { key: 'thumbAlt', label: 'Description de la vignette (accessibilité)' },
      { key: 'thumbLabel', label: 'Libellé de la vignette' },
      { key: 'thumbAria', label: 'Bouton de la vignette (accessibilité)' },
      { key: 'hintNoGuess', label: 'Aide : aucun point posé' },
      { key: 'hintGuess', label: 'Aide : point posé' },
      { key: 'guessButton', label: 'Bouton Deviner' }
    ]
  },
  {
    title: 'Manche bonus',
    fields: [
      { key: 'introBonus', label: 'Phrase ajoutée à l’accueil', long: true },
      { key: 'bonusLabel', label: 'Bandeau du haut' },
      { key: 'bonusModalTitle', label: 'Fenêtre d’annonce : titre' },
      { key: 'bonusModalText', label: 'Fenêtre d’annonce : texte', long: true },
      { key: 'bonusModalButton', label: 'Fenêtre d’annonce : bouton' },
      { key: 'bonusNextButton', label: 'Bouton après la dernière manche' },
      { key: 'bonusPill', label: 'Pastille du bonus possible', vars: '{points}' },
      { key: 'bonusHintNoGuess', label: 'Aide : aucun point posé', long: true },
      { key: 'bonusThumbLabel', label: 'Libellé de la vignette masquée' },
      { key: 'bonusThumbAria', label: 'Vignette masquée (accessibilité)' },
      { key: 'bonusResult', label: 'Résultat : bonus gagné', vars: '{points}' },
      { key: 'bonusRecap', label: 'Ligne du récapitulatif' }
    ]
  },
  {
    title: 'Révélation',
    fields: [
      { key: 'placeWas', label: 'Devant le nom du lieu' },
      { key: 'legendGuess', label: 'Légende : point du joueur' },
      { key: 'legendTruth', label: 'Légende : vrai lieu' },
      { key: 'pointsSuffix', label: 'Abréviation de « points »' },
      { key: 'timeUp', label: 'Temps écoulé (sans point posé)' },
      { key: 'nextRound', label: 'Bouton manche suivante' },
      { key: 'seeScore', label: 'Bouton après la dernière manche' }
    ]
  },
  {
    title: 'Écran final',
    fields: [
      { key: 'finalTitle', label: 'Titre' },
      { key: 'finalGreat', label: 'Message : 80 % ou plus' },
      { key: 'finalGood', label: 'Message : 50 à 79 %' },
      { key: 'finalOk', label: 'Message : 25 à 49 %' },
      { key: 'finalLow', label: 'Message : moins de 25 %' },
      { key: 'outOf', label: 'Sous le score', vars: '{max}' },
      { key: 'roundRecap', label: 'Ligne du récapitulatif', vars: '{index}' },
      { key: 'shareButton', label: 'Bouton Partager' },
      { key: 'shareBusy', label: 'Bouton Partager : en cours' },
      { key: 'replayButton', label: 'Bouton Rejouer' },
      { key: 'shareSaved', label: 'Message : image enregistrée' },
      { key: 'shareFailed', label: 'Message : échec du partage' },
      { key: 'shareText', label: 'Texte joint au partage (mobile)', vars: '{points}' }
    ]
  },
  {
    title: 'Image de score partagée',
    fields: [
      { key: 'cardSubtitle', label: 'Sous-titre' },
      { key: 'myScore', label: 'Libellé du score' }
    ]
  },
  {
    title: 'Messages d’erreur',
    fields: [
      { key: 'errNeedLayerUrl', label: 'URL de la couche manquante', long: true },
      { key: 'errModules', label: 'Modules ArcGIS', long: true },
      { key: 'errLayerTimeout', label: 'Couche qui ne répond pas', long: true },
      { key: 'errQueryTimeout', label: 'Points non renvoyés', long: true },
      { key: 'errNoRounds', label: 'Aucune manche trouvée', long: true },
      { key: 'errBadProjection', label: 'Système de coordonnées', long: true },
      { key: 'errComputeFailed', label: 'Début du message d’échec du calcul' }
    ]
  },
  {
    title: 'Encart du builder',
    fields: [
      { key: 'builderTitle', label: 'Titre' },
      { key: 'builderMapLinked', label: 'Carte liée' },
      { key: 'builderMapNotLinked', label: 'Carte non liée' },
      { key: 'builderLoading', label: 'Chargement' },
      { key: 'builderRounds', label: 'Manches chargées', vars: '{count}' },
      { key: 'builderHint', label: 'Rappel du mode Aperçu', long: true }
    ]
  }
]
