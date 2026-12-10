import { type ImmutableObject } from 'seamless-immutable' // type spécial d'Experience Builder pour des données non modifiables directement

// Liste des réglages du widget (les valeurs par défaut sont dans config.json).
export interface Config {
  /** URL de la couche d'entités hébergée (se termine par /FeatureServer/0) */
  layerUrl: string // adresse de la couche qui contient les points et les photos
  /** Champ numérique qui donne l'ordre des manches (1 à 5) */
  orderField: string // nom du champ "ordre" de la couche
  /** Champ texte : nom du lieu, affiché à la révélation */
  nameField: string // nom du champ "nom" de la couche
  /** Champ texte optionnel : anecdote affichée à la révélation */
  anecdoteField: string // nom du champ "anecdote" de la couche
  /** Nombre maximum de manches jouées */
  maxRounds: number // nombre de manches maximum (5 par défaut)
  /** Distance (m) en dessous de laquelle on obtient le score maximum */
  perfectDistance: number // distance parfaite en mètres (5 000 points en dessous)
  /** Distance (m) au-delà de laquelle on obtient 0 point */
  maxDistance: number // distance maximale en mètres (0 point au-delà)

  /** Chronomètre : activé ou non */
  timerEnabled: boolean // true : chaque manche a un temps limité
  /** Chronomètre : durée d'une manche en secondes */
  timerSeconds: number // durée d'une manche en secondes (60 par défaut)

  /** Manche bonus : activée ou non (le lieu qui suit les maxRounds premiers de la couche sert de manche bonus) */
  bonusEnabled: boolean // true : une dernière manche avec une photo floue qui se défloute peu à peu
  /** Manche bonus : durée du défloutage complet, en secondes */
  bonusSeconds: number // la photo est nette au bout de ce temps (30 par défaut)
  /** Manche bonus : points de bonus maximum (photo encore très floue et pari parfait) */
  bonusMaxPoints: number // 2500 par défaut
  /** Manche bonus : paliers de pixelisation, nombre de gros pixels sur le plus grand côté, séparés par des virgules (ex. "1, 4, 8, 16, 32") */
  bonusPixelSteps?: string // "1, 4, 8, 16, 32, 64, 128, 256" par défaut

  /** Limitation de la vue de la carte : activée ou non */
  lockView: boolean // true : la carte ne peut pas s'éloigner de la vue initiale
  /** Marge de déplacement autorisée autour de la vue initiale, en pourcentage */
  lockMargin: number // 25 = on peut aller jusqu'à 25 % de la taille de la vue au-delà de chaque bord
  /** Dézoom maximal, en multiple de l'échelle initiale */
  lockMaxZoomOut: number // 1,5 = on peut dézoomer jusqu'à 1,5 fois l'échelle de départ

  /** Image de la fenêtre d'accueil, choisie dans le panneau de réglages (sélecteur d'image du builder) */
  introImage?: any // paramètres de l'image choisie (adresse, nom du fichier...)
  /** Adresse d'une image pour la fenêtre d'accueil (prioritaire sur l'image choisie) */
  introImageUrl?: string // adresse web optionnelle
  /** Image du coin haut gauche pendant la partie (si vide, l'image d'accueil est reprise) */
  cornerImage?: any // paramètres de l'image choisie
  /** Adresse d'une image pour le coin haut gauche (prioritaire sur l'image choisie) */
  cornerImageUrl?: string // adresse web optionnelle

  /** Textes modifiés dans le panneau de réglages (clé du texte -> nouveau texte). Un texte absent garde sa valeur par défaut. */
  texts?: { [key: string]: string } // voir textes.ts pour la liste des clés
}

// Version "immuable" de la configuration, c'est ce que reçoit le widget.
export type IMConfig = ImmutableObject<Config>
