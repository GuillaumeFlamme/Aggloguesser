// FICHIER DES OUTILS : calculs (distance, score), préparation des photos et fabrication de l'image de score.
// Rien ici ne dépend de l'affichage du jeu.

import { COLORS, FONT_FAMILY } from './theme' // couleurs et police partagées
import { type Translate } from './textes' // fonction qui donne les textes (modifiables dans les réglages)

// Description d'une manche (un lieu à deviner).
export interface Round {
  objectId: number // identifiant technique du point dans la couche
  order: number // numéro d'ordre de la manche (champ "ordre")
  name: string // nom du lieu (champ "nom")
  anecdote: string // anecdote affichée à la révélation (champ "anecdote")
  /** Photo allégée (max 1 600 px) affichée en grand */
  photoUrl: string // adresse de la grande photo
  /** Miniature (max 480 px) affichée dans le coin */
  thumbUrl: string // adresse de la miniature
  /** Vrai point en WGS84 : x = longitude, y = latitude (le service reprojette depuis le Lambert 93) */
  x: number // longitude du vrai lieu
  y: number // latitude du vrai lieu
  /** true pour la manche bonus (photo floue qui se défloute) */
  bonus?: boolean // vrai seulement pour la dernière manche, s'il y en a une
}

// Résultat d'une manche jouée.
export interface RoundResult {
  /** Distance entre le pari et le vrai point, en mètres (null si le temps est écoulé sans point posé) */
  distance: number | null // distance en mètres
  score: number // points gagnés sur la manche
  timedOut: boolean // true si la manche s'est terminée parce que le temps était écoulé
  /** true pour la manche bonus */
  isBonus?: boolean // vrai seulement pour la manche bonus
  /** Points de bonus de défloutage (manche bonus seulement), en plus du score classique */
  bonus?: number // points de bonus
}

// Score maximum d'une manche (5 manches donnent donc 25 000 points au maximum).
export const MAX_ROUND_SCORE = 5000

// Pixelisation de la photo de la manche bonus : liste de paliers, du plus pixelisé au plus net.
// Chaque palier = nombre de gros pixels sur le plus grand côté de la photo (1 = un seul pixel géant, 4 = 4 pixels, 8...).
// La liste est réglable dans le panneau du widget (Manche bonus > Paliers de pixelisation).
export const DEFAULT_PIXEL_STEPS = '1, 4, 8, 16, 32, 64, 128, 256' // valeur par défaut

// Transforme le texte des réglages ("1, 4, 8, 16") en liste de nombres triés, sans doublons.
export function parsePixelSteps (text: string | undefined): number[] {
  const nums = String(text ?? '').split(/[^0-9]+/) // sépare sur tout ce qui n'est pas un chiffre
    .map((x) => parseInt(x, 10)) // en nombres
    .filter((n) => Number.isFinite(n) && n >= 1) // au moins 1 pixel
    .map((n) => Math.min(n, 4000)) // plafond raisonnable
  const unique = Array.from(new Set(nums)).sort((x, y) => x - y).slice(0, 64) // sans doublon, du plus gros pixel au plus fin, 64 paliers max
  return unique.length > 0 ? unique : parsePixelSteps(DEFAULT_PIXEL_STEPS) // liste vide : valeurs par défaut
}

// Palier affiché selon l'avancement (0 = premier palier, juste avant 1 = dernier palier). Le temps est réparti à égalité entre les paliers.
export function bonusCells (progress: number, steps: number[]): number {
  const p = Math.max(0, Math.min(1, progress)) // avancement borné entre 0 et 1
  const i = Math.min(steps.length - 1, Math.floor(p * steps.length)) // numéro du palier
  return steps[i] // nombre de gros pixels sur le plus grand côté
}

// Dessine la photo pixelisée sur un canvas. progress : 0 = premier palier, 1 = photo nette.
// Le canvas doit avoir la taille réelle d'affichage : ainsi le navigateur ne le redimensionne pas (sinon les carrés deviennent flous).
export function drawPixelated (img: HTMLImageElement, canvas: HTMLCanvasElement, progress: number, steps: number[]): void {
  const ctx = canvas.getContext('2d') // outil de dessin
  if (!ctx) return // navigateur sans dessin : on abandonne
  const W = canvas.width // largeur du canvas
  const H = canvas.height // hauteur du canvas
  if (progress >= 1) { // fin : photo d'origine, lissée
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, W, H)
    return
  }
  const cells = bonusCells(progress, steps) // nombre de gros pixels sur le plus grand côté
  const longSide = Math.max(W, H) // plus grand côté
  const cw = Math.max(1, Math.round(W * cells / longSide)) // gros pixels en largeur
  const ch = Math.max(1, Math.round(H * cells / longSide)) // gros pixels en hauteur

  // Réduction par paliers (moitié par moitié) : donne la vraie couleur moyenne de chaque gros pixel
  let source: CanvasImageSource = img // image de départ
  let sw = img.naturalWidth // largeur actuelle de la source
  let sh = img.naturalHeight // hauteur actuelle de la source
  while (sw / 2 > cw && sh / 2 > ch) { // tant qu'on peut encore diviser par deux
    const step = document.createElement('canvas') // canvas intermédiaire
    step.width = Math.round(sw / 2)
    step.height = Math.round(sh / 2)
    const sctx = step.getContext('2d')
    if (sctx) {
      sctx.imageSmoothingEnabled = true
      sctx.imageSmoothingQuality = 'high'
      sctx.drawImage(source, 0, 0, step.width, step.height) // version réduite
    }
    source = step
    sw = step.width
    sh = step.height
  }
  const small = document.createElement('canvas') // minuscule image : un point par gros pixel
  small.width = cw
  small.height = ch
  const smctx = small.getContext('2d')
  if (smctx) {
    smctx.imageSmoothingEnabled = true
    smctx.imageSmoothingQuality = 'high'
    smctx.drawImage(source, 0, 0, cw, ch) // réduction finale
  }

  ctx.imageSmoothingEnabled = false // pas de lissage : on garde des carrés nets
  ctx.drawImage(small, 0, 0, cw, ch, 0, 0, W, H) // agrandit chaque point en carré
}

// Points d'une manche, bonus compris.
export function roundTotal (r: RoundResult): number {
  return r.score + (r.bonus ?? 0) // score classique + bonus éventuel
}

// Points de bonus de la manche bonus : plus la photo était encore floue au moment du pari, plus le bonus est grand.
// Le bonus est aussi proportionnel à la précision du pari (un point au hasard ne rapporte pas de bonus).
// progress : avancement du défloutage (0 = très flou, 1 = net). maxBonus : bonus maximum réglé dans le panneau.
export function computeBonus (progress: number, score: number, maxBonus: number): number {
  const clarity = Math.max(0, Math.min(1, progress)) // avancement borné entre 0 et 1
  const accuracy = Math.max(0, Math.min(1, score / MAX_ROUND_SCORE)) // précision du pari entre 0 et 1
  return Math.round(maxBonus * (1 - clarity) * accuracy) // bonus final arrondi
}

/** Rejette la promesse si elle ne répond pas dans le délai (évite un chargement infini). */
export function withTimeout<T> (promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => { // on crée une nouvelle promesse qui surveille l'ancienne
    const id = setTimeout(() => reject(new Error(message)), ms) // au bout du délai, on déclenche l'erreur
    promise.then(
      (v) => { clearTimeout(id); resolve(v) }, // réponse reçue à temps : on annule l'alarme et on transmet le résultat
      (e) => { clearTimeout(id); reject(e) } // erreur reçue à temps : on annule l'alarme et on transmet l'erreur
    )
  })
}

// ---------------------------------------------------------------
// GÉOMÉTRIE sans module ArcGIS : fonctionne avec toutes les versions de l'API.
// ---------------------------------------------------------------
const EARTH_R = 6378137 // rayon de la Terre en mètres (valeur utilisée par le Web Mercator)
const RAD = Math.PI / 180 // facteur de conversion des degrés en radians

/** Coordonnées de la carte vers longitude et latitude (Web Mercator ou WGS84 uniquement). */
export function viewToLonLat (x: number, y: number, sr: any): { lon: number, lat: number } | null {
  if (sr?.isWebMercator) { // si la carte est en Web Mercator
    return {
      lon: (x / EARTH_R) / RAD, // conversion de x en longitude (degrés)
      lat: (2 * Math.atan(Math.exp(y / EARTH_R)) - Math.PI / 2) / RAD // conversion de y en latitude (degrés)
    }
  }
  if (sr?.isWGS84 || sr?.wkid === 4326) return { lon: x, lat: y } // si la carte est déjà en WGS84, rien à convertir
  return null // autre système de coordonnées : non pris en charge
}

/** Longitude et latitude vers coordonnées de la carte (Web Mercator ou WGS84 uniquement). */
export function lonLatToView (lon: number, lat: number, sr: any): { x: number, y: number } | null {
  if (sr?.isWebMercator) { // si la carte est en Web Mercator
    return {
      x: lon * RAD * EARTH_R, // conversion de la longitude en x
      y: Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) * EARTH_R // conversion de la latitude en y
    }
  }
  if (sr?.isWGS84 || sr?.wkid === 4326) return { x: lon, y: lat } // si la carte est en WGS84, rien à convertir
  return null // autre système de coordonnées : non pris en charge
}

/** Distance en mètres entre deux points en longitude et latitude (précise à quelques centimètres sur quelques kilomètres). */
export function distanceMeters (lon1: number, lat1: number, lon2: number, lat2: number): number {
  const phi = ((lat1 + lat2) / 2) * RAD // latitude moyenne des deux points, en radians
  const metersPerDegLat = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi) // longueur d'un degré de latitude en mètres
  const metersPerDegLon = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi) // longueur d'un degré de longitude en mètres
  return Math.hypot((lon2 - lon1) * metersPerDegLon, (lat2 - lat1) * metersPerDegLat) // distance en ligne droite (théorème de Pythagore)
}

// ---------------------------------------------------------------
// SCORE ET FORMATS D'AFFICHAGE
// ---------------------------------------------------------------

/**
 * Barème : score maximum en dessous de "perfect" mètres, 0 au-delà de "max",
 * décroissance quadratique entre les deux (on récompense la précision).
 */
export function computeScore (distance: number, perfect: number, max: number): number {
  if (distance <= perfect) return MAX_ROUND_SCORE // assez proche : score maximum
  if (max <= perfect || distance >= max) return 0 // trop loin (ou réglages incohérents) : zéro point
  const t = (distance - perfect) / (max - perfect) // position entre distance parfaite (0) et distance maximale (1)
  return Math.round(MAX_ROUND_SCORE * (1 - t) * (1 - t)) // le score baisse de plus en plus vite (carré)
}

// Met une distance en mètres sous forme lisible : "850 m" ou "1,3 km". Sans distance (temps écoulé), renvoie un tiret.
export function formatDistance (meters: number | null): string {
  if (meters === null) return '—' // pas de point posé : pas de distance
  if (meters < 1000) return `${Math.round(meters).toLocaleString('fr-FR')} m` // moins d'un kilomètre : en mètres
  return `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` // sinon en kilomètres avec une décimale
}

// Met un nombre de secondes sous forme de chronomètre : 75 donne "1:15".
export function formatTime (seconds: number): string {
  const s = Math.max(0, Math.round(seconds)) // jamais négatif
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` // minutes, deux points, secondes sur deux chiffres
}

// Met un nombre sous forme française avec séparateur de milliers : "12 500".
export function formatPoints (n: number): string {
  return n.toLocaleString('fr-FR') // formatage selon les habitudes françaises
}

// Choisit le message de félicitations selon le pourcentage du score maximum.
export function finalMessage (total: number, maxTotal: number, t: Translate): string {
  const ratio = maxTotal > 0 ? total / maxTotal : 0 // part du score maximum obtenue (de 0 à 1)
  if (ratio >= 0.8) return t('finalGreat') // 80 pour cent ou plus
  if (ratio >= 0.5) return t('finalGood') // de 50 à 79 pour cent
  if (ratio >= 0.25) return t('finalOk') // de 25 à 49 pour cent
  return t('finalLow') // moins de 25 pour cent
}

// ---------------------------------------------------------------
// PHOTOS : réduction du poids pour garder le jeu fluide
// ---------------------------------------------------------------

// Télécharge une image et attend qu'elle soit prête.
function loadImage (url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => { // promesse : résolue quand l'image est chargée
    const img = new Image() // crée un élément image en mémoire
    img.crossOrigin = 'anonymous' // autorise la lecture des pixels (nécessaire pour la réduire)
    img.onload = () => resolve(img) // image chargée : on la transmet
    img.onerror = () => reject(new Error('Image illisible')) // échec du chargement : on signale l'erreur
    img.src = url // lance le téléchargement
  })
}

// Réduit une image pour que son plus grand côté fasse au plus maxSide pixels, et renvoie une adresse temporaire.
function resizeToUrl (img: HTMLImageElement, maxSide: number, quality: number): Promise<string> {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight)) // facteur de réduction (jamais d'agrandissement)
  const canvas = document.createElement('canvas') // zone de dessin invisible
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)) // largeur après réduction
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale)) // hauteur après réduction
  const ctx = canvas.getContext('2d') // outil de dessin
  if (!ctx) return Promise.reject(new Error('Canvas indisponible')) // navigateur sans dessin : on abandonne
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height) // dessine l'image à la taille réduite
  return new Promise((resolve, reject) => { // convertit le dessin en fichier JPEG
    canvas.toBlob((blob) => {
      if (blob) resolve(URL.createObjectURL(blob)) // fichier créé : on renvoie son adresse temporaire
      else reject(new Error('Réduction impossible')) // échec de la conversion
    }, 'image/jpeg', quality) // format JPEG avec le niveau de qualité demandé (0 à 1)
  })
}

/**
 * Télécharge la photo une seule fois et en fabrique deux versions légères (grande et miniature).
 * En cas d'échec (CORS, etc.), on garde l'adresse d'origine.
 */
export async function prepareImages (url: string): Promise<{ photoUrl: string, thumbUrl: string }> {
  try {
    const img = await loadImage(url) // télécharge la photo d'origine
    const photoUrl = await resizeToUrl(img, 1600, 0.85) // grande version : 1 600 pixels maximum, qualité 85 pour cent
    const thumbUrl = await resizeToUrl(img, 480, 0.8) // miniature : 480 pixels maximum, qualité 80 pour cent
    return { photoUrl, thumbUrl } // renvoie les deux versions
  } catch (e) {
    return { photoUrl: url, thumbUrl: url } // en cas de problème, on utilise la photo d'origine pour les deux
  }
}

// Charge le logo pour l'image de score. Essaie d'abord de télécharger le fichier (le plus fiable, même avec des adresses de type blob ou data),
// puis le chargement classique. Renvoie null si le logo est illisible.
async function loadLogo (url: string): Promise<HTMLImageElement | null> {
  try {
    const resp = await fetch(url) // télécharge le fichier du logo
    if (resp.ok) {
      const blob = await resp.blob() // contenu du fichier
      const objectUrl = URL.createObjectURL(blob) // adresse locale (aucun problème d'accès pour le dessin)
      try { return await loadImage(objectUrl) } catch (e) { /* on essaie la méthode suivante */ }
    }
  } catch (e) { /* téléchargement refusé : on essaie la méthode suivante */ }
  try { return await loadImage(url) } catch (e) { return null } // méthode classique, sinon pas de logo
}

// ---------------------------------------------------------------
// IMAGE DE SCORE À PARTAGER (format 1080 x 1350 pixels, ratio 4:5)
// Composition : fond dégradé bleu, grand logo centré (sans titre écrit), carte du score,
// une ligne par manche (distance et points), puis message de félicitations.
// Les couleurs viennent de theme.ts, les textes de textes.ts.
// ---------------------------------------------------------------

// Trace un rectangle aux coins arrondis (r est le rayon des coins).
function roundedRect (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2) // le rayon ne dépasse jamais la moitié du côté
  ctx.beginPath() // commence un nouveau tracé
  ctx.moveTo(x + rr, y) // départ en haut à gauche, après le coin
  ctx.arcTo(x + w, y, x + w, y + h, rr) // côté haut puis coin haut droit
  ctx.arcTo(x + w, y + h, x, y + h, rr) // côté droit puis coin bas droit
  ctx.arcTo(x, y + h, x, y, rr) // côté bas puis coin bas gauche
  ctx.arcTo(x, y, x + w, y, rr) // côté gauche puis coin haut gauche
  ctx.closePath() // ferme le tracé
}

// Découpe un texte en lignes qui tiennent dans une largeur donnée.
function wrapText (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ') // sépare le texte en mots
  const lines: string[] = [] // lignes terminées
  let current = '' // ligne en cours de construction
  words.forEach((word) => { // pour chaque mot
    const test = current ? `${current} ${word}` : word // essaie d'ajouter le mot à la ligne en cours
    if (ctx.measureText(test).width > maxWidth && current) { // si la ligne devient trop large
      lines.push(current) // on termine la ligne précédente
      current = word // le mot commence une nouvelle ligne
    } else {
      current = test // sinon le mot reste sur la même ligne
    }
  })
  if (current) lines.push(current) // ajoute la dernière ligne
  return lines // renvoie toutes les lignes
}

// Réduit la taille de police jusqu'à ce que le texte tienne dans la largeur donnée, et renvoie cette taille.
function fitFontSize (ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number): number {
  let s = size // taille de départ
  ctx.font = `${weight} ${s}px ${FONT_FAMILY}` // applique la police
  while (ctx.measureText(text).width > maxWidth && s > 24) { // tant que le texte déborde (et que la police reste lisible)
    s -= 4 // on réduit un peu
    ctx.font = `${weight} ${s}px ${FONT_FAMILY}` // applique la nouvelle taille
  }
  return s // taille retenue
}

/** Fabrique une image "carte de score" (PNG) prête à être partagée. logoUrl est optionnel (image du réglage). */
export async function buildScoreCard (results: RoundResult[], total: number, maxTotal: number, t: Translate, logoUrl: string = ''): Promise<Blob> {
  const W = 1080 // largeur de l'image en pixels
  const H = 1350 // hauteur de l'image en pixels
  const MARGIN = 90 // marge gauche et droite
  const canvas = document.createElement('canvas') // zone de dessin invisible
  canvas.width = W // applique la largeur
  canvas.height = H // applique la hauteur
  const ctx = canvas.getContext('2d') // outil de dessin
  if (!ctx) throw new Error('Canvas indisponible') // navigateur sans dessin : on abandonne

  // Logo optionnel : s'il ne peut pas être lu, l'image est fabriquée sans lui
  const logo = logoUrl ? await loadLogo(logoUrl) : null // image du logo, ou rien

  // 1. Fond : dégradé vertical du bleu foncé (haut) vers le bleu principal (bas)
  const bg = ctx.createLinearGradient(0, 0, 0, H) // dégradé de haut en bas
  bg.addColorStop(0, COLORS.dark) // bleu foncé en haut
  bg.addColorStop(1, COLORS.main) // bleu principal en bas
  ctx.fillStyle = bg // utilise le dégradé
  ctx.fillRect(0, 0, W, H) // remplit toute l'image

  // 2. Logo centré en haut, grand, sans fond ni bordure (il remplace le titre écrit)
  ctx.textAlign = 'center' // texte centré
  ctx.fillStyle = COLORS.white // texte blanc
  let subtitleY = 284 // position du sous-titre
  if (logo) {
    const lw0 = logo.naturalWidth || 300 // largeur d'origine (300 si le logo est un SVG sans taille)
    const lh0 = logo.naturalHeight || 100 // hauteur d'origine
    const k = Math.min(620 / lw0, 220 / lh0) // facteur d'agrandissement ou de réduction (620 de large et 220 de haut au maximum)
    const lw = Math.round(lw0 * k) // largeur du logo
    const lh = Math.round(lh0 * k) // hauteur du logo
    ctx.drawImage(logo, Math.round((W - lw) / 2), 44, lw, lh) // dessine le logo seul, centré
    subtitleY = 44 + lh + 56 // sous-titre sous le logo
  } else {
    // Sans logo (image non renseignée ou illisible), on garde le titre écrit pour ne pas laisser un trou
    const titleSize = fitFontSize(ctx, t('title'), 800, 104, W - MARGIN * 2) // police du titre, réduite si le titre est long
    ctx.fillText(t('title'), W / 2, 226) // titre
    subtitleY = 226 + Math.round(titleSize * 0.1) + 48 // sous-titre sous le titre
  }

  // 3. Sous-titre centré
  ctx.fillStyle = COLORS.white // texte blanc
  ctx.font = `400 40px ${FONT_FAMILY}` // police du sous-titre
  ctx.globalAlpha = 0.9 // légère transparence du sous-titre
  ctx.fillText(t('cardSubtitle'), W / 2, subtitleY) // sous-titre sous le logo
  ctx.globalAlpha = 1 // retour à l'opacité normale

  // 4. Carte du score (blanc transparent)
  const CARD_Y = 330 // haut de la carte
  const CARD_H = 350 // hauteur de la carte
  ctx.fillStyle = 'rgba(255,255,255,0.16)' // blanc transparent
  roundedRect(ctx, MARGIN, CARD_Y, W - MARGIN * 2, CARD_H, 40) // forme de la carte
  ctx.fill() // remplit la carte
  ctx.fillStyle = COLORS.white // texte blanc
  ctx.font = `500 46px ${FONT_FAMILY}` // police du libellé
  ctx.fillText(t('myScore'), W / 2, CARD_Y + 76) // "Mon score"
  const scoreText = total.toLocaleString('fr-FR') // score total formaté
  fitFontSize(ctx, scoreText, 800, 170, W - MARGIN * 2 - 80) // police du score, réduite si besoin
  ctx.fillStyle = COLORS.gold // score doré
  ctx.fillText(scoreText, W / 2, CARD_Y + 236) // score total
  ctx.fillStyle = COLORS.white // texte blanc
  ctx.font = `400 40px ${FONT_FAMILY}` // police du maximum possible
  ctx.globalAlpha = 0.9 // légère transparence
  ctx.fillText(t('outOf', { max: maxTotal.toLocaleString('fr-FR') }), W / 2, CARD_Y + 310) // "sur 25 000 points"
  ctx.globalAlpha = 1 // retour à l'opacité normale

  // 5. Une ligne par manche : libellé, distance au centre, points en doré
  const LIST_Y = CARD_Y + CARD_H + 38 // haut de la liste
  const LIST_BOTTOM = 1160 // bas de la zone de la liste
  const rowH = Math.min(88, (LIST_BOTTOM - LIST_Y) / Math.max(results.length, 1)) // hauteur d'une ligne (réduite s'il y a beaucoup de manches)
  const boxH = rowH - 12 // hauteur du rectangle de la ligne
  const base = Math.round(boxH * 0.19) // décalage de la ligne de base du texte sous le milieu de la ligne
  const fs = boxH < 70 ? 34 : 38 // police des lignes, un peu plus petite quand il y en a six
  let y = LIST_Y // position verticale de la ligne en cours
  results.forEach((r, i) => { // pour chaque manche jouée
    const mid = y + boxH / 2 // milieu vertical de la ligne
    ctx.fillStyle = 'rgba(255,255,255,0.16)' // blanc transparent
    roundedRect(ctx, MARGIN, y, W - MARGIN * 2, boxH, 26) // rectangle arrondi
    ctx.fill() // remplit la ligne
    ctx.fillStyle = COLORS.white // texte blanc
    ctx.textAlign = 'left' // libellé aligné à gauche
    ctx.font = `700 ${fs}px ${FONT_FAMILY}` // police du libellé
    ctx.fillText(r.isBonus ? t('bonusRecap') : t('roundRecap', { index: i + 1 }), MARGIN + 34, mid + base) // "Manche 1" (ou "Bonus")
    ctx.textAlign = 'center' // distance centrée
    ctx.font = `400 ${fs}px ${FONT_FAMILY}` // police de la distance
    ctx.fillText(formatDistance(r.distance), W / 2 + 20, mid + base) // distance de la manche
    ctx.textAlign = 'right' // points alignés à droite
    ctx.fillStyle = COLORS.gold // points dorés
    ctx.font = `800 ${fs}px ${FONT_FAMILY}` // police des points
    ctx.fillText(`${roundTotal(r).toLocaleString('fr-FR')} ${t('pointsSuffix')}`, W - MARGIN - 34, mid + base) // points de la manche
    y += rowH // descend à la ligne suivante
  })

  // 6. Message de félicitations en bas
  ctx.textAlign = 'center' // texte centré
  ctx.fillStyle = COLORS.white // texte blanc
  ctx.font = `800 56px ${FONT_FAMILY}` // police du titre "Bravo"
  ctx.fillText(t('finalTitle'), W / 2, 1222) // "Bravo !"
  ctx.font = `400 38px ${FONT_FAMILY}` // police du message
  ctx.globalAlpha = 0.9 // légère transparence
  wrapText(ctx, finalMessage(total, maxTotal, t), W - 200).slice(0, 2).forEach((line, i) => { // au plus deux lignes
    ctx.fillText(line, W / 2, 1282 + i * 46) // chaque ligne 46 pixels sous la précédente
  })
  ctx.globalAlpha = 1 // retour à l'opacité normale

  return await new Promise<Blob>((resolve, reject) => { // convertit le dessin en fichier PNG
    canvas.toBlob((blob) => {
      if (blob) resolve(blob) // fichier créé : on le renvoie
      else reject(new Error('Impossible de créer l’image')) // échec de la conversion
    }, 'image/png') // format PNG
  })
}
