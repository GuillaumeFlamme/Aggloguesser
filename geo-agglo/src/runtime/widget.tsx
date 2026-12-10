/** @jsx jsx */
// La ligne ci-dessus est obligatoire : elle permet d'écrire du HTML dans le code avec le style d'Experience Builder.

// FICHIER PRINCIPAL DU JEU : chargement des données, déroulement des manches, interaction avec la carte, affichage.
// Où modifier quoi : couleurs dans theme.ts, textes dans le panneau de réglages (valeurs par défaut dans textes.ts), tailles et formes dans style.ts, calculs dans utils.ts.

import { React, ReactDOM, jsx, type AllWidgetProps } from 'jimu-core' // outils de base d'Experience Builder
import { JimuMapViewComponent, type JimuMapView, loadArcGISJSAPIModules } from 'jimu-arcgis' // lien avec la carte et chargement des modules ArcGIS
import { type IMConfig } from '../config' // type des réglages du widget
import { styles } from './style' // feuille de style du jeu
import { COLORS } from './theme' // couleurs (utilisées ici pour les marqueurs de la carte)
import { makeTranslate } from './textes' // fabrique la fonction qui donne les textes (modifiables dans les réglages)
import {
  type Round, // description d'une manche
  type RoundResult, // résultat d'une manche
  MAX_ROUND_SCORE, // score maximum d'une manche
  bonusCells, // nombre de gros pixels de la photo bonus selon l'avancement
  parsePixelSteps, // lit la liste des paliers de pixelisation des réglages
  drawPixelated, // dessine la photo bonus pixelisée
  computeBonus, // calcul du bonus de la manche bonus
  roundTotal, // points d'une manche, bonus compris
  computeScore, // calcul des points à partir de la distance
  formatDistance, // mise en forme d'une distance
  formatPoints, // mise en forme d'un nombre de points
  formatTime, // mise en forme du chronomètre
  buildScoreCard, // fabrication de l'image de score
  finalMessage, // message de félicitations
  prepareImages, // réduction du poids des photos
  withTimeout, // limite de temps pour les chargements
  viewToLonLat, // conversion des coordonnées de la carte vers longitude et latitude
  lonLatToView, // conversion de longitude et latitude vers les coordonnées de la carte
  distanceMeters // calcul d'une distance en mètres
} from './utils'

// Les différentes étapes possibles du jeu.
type Phase = 'loading' | 'error' | 'intro' | 'bonusIntro' | 'playing' | 'result' | 'final'
// loading : chargement, error : erreur, intro : accueil, bonusIntro : annonce de la manche bonus, playing : photo et pari, result : révélation, final : écran de fin

// Apparence du marqueur du pari du joueur sur la carte.
const GUESS_SYMBOL = {
  type: 'simple-marker', // symbole de type point
  style: 'circle', // forme ronde
  color: COLORS.guess, // couleur de remplissage (theme.ts)
  size: 16, // diamètre en pixels
  outline: { color: COLORS.white, width: 2.5 } // contour blanc de 2,5 pixels
}

// Apparence du marqueur du vrai lieu sur la carte.
const TRUTH_SYMBOL = {
  type: 'simple-marker', // symbole de type point
  style: 'circle', // forme ronde
  color: COLORS.truth, // couleur de remplissage (theme.ts)
  size: 18, // diamètre en pixels
  outline: { color: COLORS.white, width: 2.5 } // contour blanc de 2,5 pixels
}

// Apparence de la ligne entre le pari et le vrai lieu.
const LINE_SYMBOL = {
  type: 'simple-line', // symbole de type ligne
  color: COLORS.line, // couleur de la ligne (theme.ts)
  width: 2.5, // épaisseur en pixels
  style: 'dash' // ligne en pointillés
}

const { useState, useEffect, useRef, useCallback, useMemo } = React // outils React : mémoire, effets, références, fonctions stables

// Adresse d'une image : l'adresse saisie dans les réglages est prioritaire, sinon l'image choisie avec le sélecteur du builder.
function imageSrc (url: string | undefined, param: any): string {
  const typed = (url ?? '').trim() // adresse saisie à la main
  if (typed) return typed // prioritaire
  return String(param?.url || param?.fileSrc || '') // image choisie dans le builder (vide si aucune) ; || et non ?? car une adresse vide ne doit pas bloquer fileSrc
}

// Photo de la manche bonus : pixelisée au départ, de moins en moins pixelisée jusqu'à la photo nette.
const PixelatedPhoto = (props: { src: string, alt: string, progress: number, stepsText?: string }): React.ReactElement => {
  const canvasRef = useRef<HTMLCanvasElement>(null) // le canvas affiché
  const imgRef = useRef<HTMLImageElement | null>(null) // la photo d'origine, gardée en mémoire
  const lastKeyRef = useRef('') // dernier dessin effectué (évite de redessiner pour rien)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading') // état du chargement de la photo
  const [viewport, setViewport] = useState(() => window.innerWidth + 'x' + window.innerHeight) // taille de la fenêtre (redessine si elle change)
  const steps = useMemo(() => parsePixelSteps(props.stepsText), [props.stepsText]) // paliers de pixelisation

  // Suit la taille de la fenêtre
  useEffect(() => {
    const onResize = (): void => setViewport(window.innerWidth + 'x' + window.innerHeight)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Charge la photo (sans option CORS : on ne lit jamais les pixels du canvas, on fait seulement de l'affichage)
  useEffect(() => {
    let cancelled = false // devient vrai si le composant disparaît avant la fin du chargement
    setStatus('loading')
    lastKeyRef.current = '' // force un nouveau dessin
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      imgRef.current = img
      setStatus('ready')
    }
    img.onerror = () => {
      if (!cancelled) setStatus('error') // chargement impossible : plan B
    }
    img.src = props.src
    return () => { cancelled = true }
  }, [props.src])

  // Redessine quand le palier change (ou quand la fenêtre change de taille)
  useEffect(() => {
    const img = imgRef.current
    const canvas = canvasRef.current
    if (status !== 'ready' || !img || !canvas) return
    const level = props.progress >= 1 ? 100000 : bonusCells(props.progress, steps) // palier actuel
    const key = level + '|' + viewport + '|' + steps.join(',')
    if (key === lastKeyRef.current) return // même palier : pas besoin de redessiner
    lastKeyRef.current = key
    try {
      // Taille réelle d'affichage : le canvas est dessiné à cette taille, le navigateur ne le redimensionne donc pas
      const maxW = Math.min(980, window.innerWidth * 0.96) - 20 // largeur max de la carte photo moins le cadre blanc
      const maxH = window.innerHeight * (window.innerWidth <= 640 ? 0.62 : 0.7) // hauteur max (même règle que style.ts)
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight) // la photo doit tenir dans l'espace dispo
      const cssW = Math.max(1, Math.round(img.naturalWidth * scale)) // taille affichée (pixels CSS)
      const cssH = Math.max(1, Math.round(img.naturalHeight * scale))
      const dpr = Math.min(2, window.devicePixelRatio || 1) // écrans haute densité : photo finale plus nette
      const w = Math.round(cssW * dpr)
      const h = Math.round(cssH * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w // taille interne
        canvas.height = h
      }
      canvas.style.width = cssW + 'px' // taille affichée = taille interne / dpr
      canvas.style.height = cssH + 'px'
      drawPixelated(img, canvas, props.progress, steps) // dessine la photo pixelisée
    } catch (e) {
      console.error('Pixelisation impossible', e)
      setStatus('error') // plan B
    }
  }, [status, props.progress, steps, viewport])

  // Plan B (chargement ou dessin impossible) : flou classique, pour que le jeu continue de fonctionner
  if (status === 'error') {
    return <img src={props.src} alt={props.alt} decoding="async" style={{ filter: `blur(${Math.round(38 * (1 - props.progress))}px)`, transform: 'scale(1.06)' }} />
  }
  return <canvas ref={canvasRef} className="ag-photo-canvas" role="img" aria-label={props.alt} />
}

// Composant principal du widget.
const Widget = (props: AllWidgetProps<IMConfig>): React.ReactElement => {
  const { config } = props // réglages du widget (couche, champs, barème, chronomètre, vue, images, textes)

  // Textes : valeurs par défaut (textes.ts) remplacées par celles modifiées dans les réglages
  const t = useMemo(() => makeTranslate(config.texts as any), [config.texts]) // refait la fonction seulement si les textes changent
  const tRef = useRef(t) // copie toujours à jour, utilisable dans les chargements asynchrones
  tRef.current = t // mise à jour à chaque affichage

  // Réglages avec valeur par défaut (un widget ajouté avant ces options n'a pas ces réglages enregistrés)
  const timerOn = (config.timerEnabled ?? false) && (config.timerSeconds ?? 60) > 0 // true si le chronomètre est actif
  const timerSeconds = Math.max(1, Math.round(config.timerSeconds ?? 60)) // durée d'une manche en secondes
  const bonusEnabled = config.bonusEnabled ?? true // true si une manche bonus est prévue
  const bonusSeconds = Math.max(5, Math.round(config.bonusSeconds ?? 30)) // durée du défloutage en secondes
  const bonusMax = Math.max(0, Math.round(config.bonusMaxPoints ?? 2500)) // points de bonus maximum
  const lockView = config.lockView ?? true // true si la vue de la carte est limitée
  const lockMargin = Math.max(0, config.lockMargin ?? 25) // marge de déplacement en pourcentage
  const lockMaxZoomOut = Math.max(1, config.lockMaxZoomOut ?? 1.5) // dézoom maximal en multiple de l'échelle initiale
  const introImg = imageSrc(config.introImageUrl, config.introImage) // image de la fenêtre d'accueil
  const cornerImg = imageSrc(config.cornerImageUrl, config.cornerImage) || introImg // image du coin (reprend celle de l'accueil si vide)

  // ---------------------------------------------------------------
  // MÉMOIRE DU WIDGET (les valeurs qui changent pendant le jeu)
  // ---------------------------------------------------------------
  const [jmv, setJmv] = useState<JimuMapView | null>(null) // la carte liée au widget
  const [ready, setReady] = useState(false) // true quand les modules ArcGIS sont chargés
  const [phase, setPhase] = useState<Phase>('loading') // étape actuelle du jeu
  const [error, setError] = useState('') // message d'erreur de chargement
  const [notice, setNotice] = useState('') // message d'erreur pendant une manche
  const [rounds, setRounds] = useState<Round[]>([]) // liste des manches (lieux à deviner)
  const [index, setIndex] = useState(0) // numéro de la manche en cours (0 pour la première)
  const [photoOpen, setPhotoOpen] = useState(true) // true : photo en grand, false : photo en vignette
  const [hasGuess, setHasGuess] = useState(false) // true quand le joueur a posé un pari
  const [results, setResults] = useState<RoundResult[]>([]) // résultats des manches déjà jouées
  const [sharing, setSharing] = useState(false) // true pendant la fabrication de l'image de score
  const [shareMsg, setShareMsg] = useState('') // message affiché après le partage
  const [timeLeft, setTimeLeft] = useState(0) // secondes restantes dans la manche (chronomètre)
  const [bonusProgress, setBonusProgress] = useState(0) // avancement du défloutage de la manche bonus (0 = très flou, 1 = net)

  // ---------------------------------------------------------------
  // RÉFÉRENCES (valeurs gardées en mémoire sans redessiner l'écran)
  // ---------------------------------------------------------------
  const rootRef = useRef<HTMLDivElement>(null) // le conteneur du widget dans la page
  const modulesRef = useRef<any>(null) // les modules ArcGIS chargés
  const guessRef = useRef<any>(null) // le point du pari (dans le système de coordonnées de la carte)
  const glRef = useRef<any>(null) // la couche temporaire où l'on dessine pari, vrai lieu et ligne
  const homeRef = useRef<any>(null) // la vue initiale de la carte, pour y revenir
  const homeExtentRef = useRef<any>(null) // le rectangle visible au départ (sert à limiter la vue)
  const homeScaleRef = useRef(0) // l'échelle de la carte au départ (sert à limiter le dézoom)
  const bonusElapsedRef = useRef(0) // temps (en millisecondes) pendant lequel la photo bonus a été visible
  const deadlineRef = useRef(0) // heure (en millisecondes) à laquelle la manche en cours se termine
  const validateRef = useRef<(timedOut: boolean) => void>(() => {}) // dernière version de validate, appelée par le chronomètre

  // ---------------------------------------------------------------
  // VALEURS CALCULÉES
  // ---------------------------------------------------------------
  const onActiveViewChange = useCallback((view: JimuMapView) => setJmv(view), []) // fonction stable appelée quand la carte est prête
  const inBuilder = !!(window as any).jimuConfig?.isInBuilder // true si on est dans l'éditeur (builder) et non en aperçu ou publié
  const mapMissing = (props.useMapWidgetIds?.length ?? 0) === 0 // true si aucune carte n'est choisie dans les réglages
  const mapReady = !!jmv?.view && ready // true quand la carte et les modules sont prêts

  // ---------------------------------------------------------------
  // CORRECTION DU BLOCAGE DES CLICS
  // Le cadre du widget reste posé sur la carte dans la mise en page et intercepte les clics.
  // On le rend traversable : les clics passent à travers et atteignent la carte.
  // ---------------------------------------------------------------
  useEffect(() => {
    const root = rootRef.current // conteneur du widget
    const mapContainer = jmv?.view?.container as HTMLElement | undefined // élément HTML de la carte
    if (!root || !mapContainer || inBuilder) return // dans le builder, on garde le cadre cliquable pour pouvoir le déplacer
    const changed: HTMLElement[] = [] // éléments que l'on a rendus traversables (pour les remettre à la fin)
    const rootRect = root.getBoundingClientRect() // position et taille du conteneur du widget
    let el: HTMLElement | null = root // on commence par le conteneur du widget
    let depth = 0 // nombre de niveaux remontés
    while (el && el !== document.body && depth < 8) { // on remonte les parents, huit niveaux au maximum
      if (el.contains(mapContainer)) break // si cet élément contient la carte, on s'arrête (sinon la carte ne serait plus cliquable)
      const r = el.getBoundingClientRect() // position et taille de cet élément
      const sameBox = Math.abs(r.width - rootRect.width) < 2 && // même largeur que le widget
        Math.abs(r.height - rootRect.height) < 2 && // même hauteur que le widget
        Math.abs(r.left - rootRect.left) < 2 && // même position horizontale
        Math.abs(r.top - rootRect.top) < 2 // même position verticale
      if (!sameBox) break // un parent plus grand est un conteneur de mise en page : on s'arrête
      el.style.pointerEvents = 'none' // les clics traversent cet élément
      changed.push(el) // on le mémorise pour le remettre à la fin
      el = el.parentElement // on passe au parent
      depth += 1 // un niveau de plus
    }
    return () => { // nettoyage quand le widget disparaît
      changed.forEach((e) => { e.style.pointerEvents = '' }) // remet le comportement normal des clics
    }
  }, [jmv, inBuilder])

  // ---------------------------------------------------------------
  // ÉTAPE 1 : chargement des modules ArcGIS, des points et des photos jointes
  // ---------------------------------------------------------------
  useEffect(() => {
    let cancelled = false // devient true si le widget est fermé ou si les réglages changent pendant le chargement
    setPhase('loading') // affiche le message de chargement
    setError('') // efface l'ancienne erreur

    if (!config.layerUrl) { // si aucune URL de couche n'est renseignée
      setPhase('error') // passe en erreur
      setError(tRef.current('errNeedLayerUrl')) // explique ce qu'il faut faire
      return // on arrête là
    }

    ;(async () => { // fonction asynchrone lancée immédiatement
      try {
        // Chargement des modules ArcGIS présents dans toutes les versions de l'API
        const [FeatureLayer, Graphic, GraphicsLayer, Point, Polyline, Extent] = await withTimeout(
          loadArcGISJSAPIModules([
            'esri/layers/FeatureLayer', // lecture de la couche d'entités
            'esri/Graphic', // objets dessinés sur la carte
            'esri/layers/GraphicsLayer', // couche temporaire de dessin
            'esri/geometry/Point', // point géographique
            'esri/geometry/Polyline', // ligne géographique
            'esri/geometry/Extent' // rectangle de zoom
          ]),
          20000, // abandon après 20 secondes
          tRef.current('errModules') // message en cas d'abandon
        )
        if (cancelled) return // si le widget a été fermé entre-temps, on arrête
        modulesRef.current = { FeatureLayer, Graphic, GraphicsLayer, Point, Polyline, Extent } // garde les modules en mémoire
        setReady(true) // signale que les modules sont prêts

        // La couche est lue directement, sans être ajoutée à la carte : les points restent invisibles pour le joueur.
        const layer = new FeatureLayer({ url: config.layerUrl }) // crée l'accès à la couche
        await withTimeout(layer.load(), 25000, tRef.current('errLayerTimeout')) // charge la description de la couche (25 secondes maximum)

        const query = layer.createQuery() // prépare une requête
        query.where = '1=1' // on demande tous les points
        query.outFields = ['*'] // avec tous les champs
        query.returnGeometry = true // avec leur position
        query.outSpatialReference = { wkid: 4326 } as any // le service convertit les positions en longitude et latitude (WGS84)
        const res = await withTimeout(layer.queryFeatures(query), 25000, tRef.current('errQueryTimeout')) // envoie la requête (25 secondes maximum)

        const oidField: string = layer.objectIdField // nom du champ d'identifiant technique
        const feats = res.features // liste des points reçus
          .filter((f: any) => !!f.geometry) // ignore les points sans position
          .sort((a: any, b: any) => (Number(a.attributes[config.orderField]) || 0) - (Number(b.attributes[config.orderField]) || 0)) // trie selon le champ d'ordre
          .slice(0, (config.maxRounds || 5) + (bonusEnabled ? 1 : 0)) // garde les manches voulues, plus le lieu suivant qui sert de manche bonus

        const ids = feats.map((f: any) => f.attributes[oidField]) // liste des identifiants des points retenus
        const attachments = ids.length > 0 ? await layer.queryAttachments({ objectIds: ids }) : {} // récupère les pièces jointes (photos) de ces points

        const found: Round[] = feats // construit la liste des manches
          .map((f: any, i: number): Round => {
            const infos: any[] = attachments[f.attributes[oidField]] ?? [] // pièces jointes de ce point
            const img = infos.find((a) => (a.contentType ?? '').startsWith('image/')) ?? infos[0] // première pièce jointe de type image
            return {
              objectId: f.attributes[oidField], // identifiant technique
              order: Number(f.attributes[config.orderField]) || 0, // numéro d'ordre
              name: String(f.attributes[config.nameField] ?? ''), // nom du lieu
              anecdote: String(f.attributes[config.anecdoteField] ?? ''), // anecdote
              photoUrl: img?.url ?? '', // adresse de la photo
              thumbUrl: '', // miniature, remplie plus bas
              x: f.geometry.x, // longitude du vrai lieu
              y: f.geometry.y, // latitude du vrai lieu
              bonus: i >= (config.maxRounds || 5) // le lieu qui suit les manches normales est la manche bonus
            }
          })
          .filter((r: Round) => r.photoUrl !== '') // ignore les points sans photo

        if (cancelled) return // si le widget a été fermé entre-temps, on arrête
        if (found.length === 0) { // si aucune manche n'est exploitable
          throw new Error(tRef.current('errNoRounds')) // signale l'erreur
        }

        // Prépare les deux versions allégées de chaque photo (grande et miniature)
        const loaded: Round[] = await Promise.all(
          found.map(async (r) => ({ ...r, ...(await prepareImages(r.photoUrl)) })) // ajoute photoUrl et thumbUrl allégées
        )
        if (cancelled) return // si le widget a été fermé entre-temps, on arrête

        setRounds(loaded) // enregistre les manches
        setResults([]) // aucun résultat pour l'instant
        setIndex(0) // on commence à la première manche
        setPhase('intro') // affiche l'écran d'accueil
      } catch (e: any) { // en cas de problème
        if (cancelled) return // si le widget a été fermé entre-temps, on ignore
        setError(String(e?.message ?? e)) // enregistre le message d'erreur
        setPhase('error') // affiche l'erreur
      }
    })()

    return () => { cancelled = true } // si les réglages changent ou si le widget se ferme, on annule ce chargement
  }, [config.layerUrl, config.orderField, config.nameField, config.anecdoteField, config.maxRounds, bonusEnabled]) // relance le chargement si un de ces réglages change

  // ---------------------------------------------------------------
  // ÉTAPE 2 : couche de dessin temporaire et mémorisation de la vue initiale
  // ---------------------------------------------------------------
  useEffect(() => {
    const view = jmv?.view // la vue de la carte
    const m = modulesRef.current // les modules ArcGIS
    if (!view || !m || !ready) return // on attend que tout soit prêt
    const gl = new m.GraphicsLayer({ listMode: 'hide' }) // couche de dessin cachée de la liste des couches
    view.map.add(gl) // ajoute la couche de dessin à la carte
    glRef.current = gl // garde la couche en mémoire
    view.when(() => { // quand la carte est prête
      homeRef.current = view.viewpoint.clone() // mémorise la vue de départ
      homeExtentRef.current = view.extent?.clone?.() ?? null // mémorise le rectangle visible au départ
      homeScaleRef.current = view.scale ?? 0 // mémorise l'échelle de départ
    })
    return () => { // nettoyage
      view.map.remove(gl) // retire la couche de dessin de la carte
      glRef.current = null // oublie la couche
    }
  }, [jmv, ready])

  // ---------------------------------------------------------------
  // LIMITATION DE LA VUE : empêche de dézoomer trop ou de s'éloigner de l'agglomération
  // Zone autorisée = vue de départ + tous les lieux à deviner, agrandie de la marge réglée dans le panneau.
  // Les réglages d'origine de la carte sont remis quand le widget disparaît.
  // ---------------------------------------------------------------
  useEffect(() => {
    const view: any = jmv?.view // la vue de la carte
    const m = modulesRef.current // les modules ArcGIS
    if (!view || !m || !ready || !lockView || rounds.length === 0 || inBuilder) return // actif seulement en jeu, avec des manches chargées
    if (!view.constraints) return // vue sans contraintes (scène 3D) : on ne fait rien
    let cancelled = false // devient true si l'effet est nettoyé avant la fin
    const c = view.constraints // contraintes de navigation de la carte
    const previous = { geometry: c.geometry, minScale: c.minScale } // réglages d'origine à remettre à la fin

    view.when(() => {
      if (cancelled) return // le widget a disparu entre-temps
      try {
        const sr = view.spatialReference // système de coordonnées de la carte
        const base = homeExtentRef.current ?? view.extent // rectangle visible au départ
        const baseScale = homeScaleRef.current || view.scale // échelle de départ
        if (!base || !baseScale) return // information manquante : on ne limite pas
        let xmin = base.xmin // limite gauche de la zone
        let xmax = base.xmax // limite droite de la zone
        let ymin = base.ymin // limite basse de la zone
        let ymax = base.ymax // limite haute de la zone
        rounds.forEach((r) => { // la zone doit toujours contenir tous les lieux à deviner
          const p = lonLatToView(r.x, r.y, sr) // lieu en coordonnées de la carte
          if (!p) return // système non pris en charge : on ignore
          xmin = Math.min(xmin, p.x)
          xmax = Math.max(xmax, p.x)
          ymin = Math.min(ymin, p.y)
          ymax = Math.max(ymax, p.y)
        })
        const mx = (xmax - xmin) * lockMargin / 100 // marge horizontale
        const my = (ymax - ymin) * lockMargin / 100 // marge verticale
        c.geometry = new m.Extent({ xmin: xmin - mx, xmax: xmax + mx, ymin: ymin - my, ymax: ymax + my, spatialReference: sr }) // zone de déplacement autorisée
        c.minScale = baseScale * lockMaxZoomOut // dézoom maximal (une échelle plus grande = plus dézoomé)
      } catch (e) {
        // si la carte refuse les contraintes, on joue simplement sans limitation
      }
    })

    return () => { // nettoyage
      cancelled = true // annule le calcul s'il n'a pas eu lieu
      try {
        c.geometry = previous.geometry ?? null // remet la zone d'origine
        c.minScale = previous.minScale ?? 0 // remet le dézoom d'origine
      } catch (e) { /* rien à remettre */ }
    }
  }, [jmv, ready, rounds, lockView, lockMargin, lockMaxZoomOut, inBuilder])

  // ---------------------------------------------------------------
  // CHRONOMÈTRE : démarre avec chaque manche, valide automatiquement à 0
  // ---------------------------------------------------------------
  useEffect(() => {
    if (phase !== 'playing' || !timerOn || rounds[index]?.bonus) return // actif seulement pendant une manche normale, si le chronomètre est activé
    deadlineRef.current = Date.now() + timerSeconds * 1000 // heure de fin de la manche
    setTimeLeft(timerSeconds) // affiche la durée complète
    const id = window.setInterval(() => { // vérifie quatre fois par seconde
      const left = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)) // secondes restantes (arrondies au-dessus)
      setTimeLeft(left) // met à jour l'affichage
      if (left <= 0) { // temps écoulé
        window.clearInterval(id) // arrête le chronomètre
        validateRef.current(true) // valide le pari posé (ou aucun pari)
      }
    }, 250)
    return () => window.clearInterval(id) // nettoyage : arrête le chronomètre à la fin de la manche
  }, [phase, index, timerOn, timerSeconds, rounds])

  // ---------------------------------------------------------------
  // DÉFLOUTAGE DE LA MANCHE BONUS : avance seulement quand la photo est affichée en grand
  // (photo réduite en vignette = photo masquée = défloutage en pause)
  // ---------------------------------------------------------------
  useEffect(() => {
    if (phase !== 'playing' || !rounds[index]?.bonus || !photoOpen) return // actif seulement pendant la manche bonus, photo visible
    let last = performance.now() // heure du dernier calcul
    const id = window.setInterval(() => { // met à jour dix fois par seconde
      const now = performance.now() // heure actuelle
      bonusElapsedRef.current += now - last // ajoute le temps écoulé depuis le dernier calcul
      last = now // mémorise cette heure
      setBonusProgress(Math.min(1, bonusElapsedRef.current / (bonusSeconds * 1000))) // avancement entre 0 et 1
    }, 100)
    return () => window.clearInterval(id) // nettoyage : arrête le défloutage quand la photo est masquée
  }, [phase, index, photoOpen, rounds, bonusSeconds])

  // ---------------------------------------------------------------
  // ÉTAPE 3 : clic sur la carte pendant la phase de pari
  // ---------------------------------------------------------------
  useEffect(() => {
    const view = jmv?.view // la vue de la carte
    const m = modulesRef.current // les modules ArcGIS
    if (!view || !m || !ready || phase !== 'playing') return // actif seulement pendant la phase de pari

    const previousPopup = view.popupEnabled // mémorise si les fenêtres d'information étaient actives
    view.popupEnabled = false // les désactive pour qu'un clic ne les ouvre pas

    // "immediate-click" réagit tout de suite (le clic normal attend environ 300 millisecondes)
    const handle = view.on('immediate-click', (event: any) => {
      event.stopPropagation() // empêche la carte de traiter ce clic autrement
      const gl = glRef.current // couche de dessin
      if (!gl) return // si elle n'existe pas, on arrête
      guessRef.current = event.mapPoint // mémorise le point cliqué
      gl.removeAll() // efface l'ancien marqueur
      gl.add(new m.Graphic({ geometry: event.mapPoint, symbol: GUESS_SYMBOL })) // dessine le nouveau marqueur de pari
      setHasGuess(true) // active le bouton "Deviner"
      setNotice('') // efface un éventuel message d'erreur
    })

    return () => { // nettoyage à la fin de la phase de pari
      handle.remove() // arrête d'écouter les clics
      view.popupEnabled = previousPopup // remet les fenêtres d'information comme avant
    }
  }, [jmv, ready, phase])

  // ---------------------------------------------------------------
  // ACTIONS DU JEU
  // ---------------------------------------------------------------

  // Revient à la vue initiale de la carte, sans animation (la carte est cachée à ce moment-là).
  const goHome = (): void => {
    const view = jmv?.view // la vue de la carte
    if (view && homeRef.current) { // si on connaît la vue de départ
      view.goTo(homeRef.current, { animate: false }).catch(() => {}) // y retourne sans animation, en ignorant les erreurs
    }
  }

  // Démarre la manche numéro i.
  const startRound = (i: number): void => {
    glRef.current?.removeAll() // efface les dessins de la manche précédente
    guessRef.current = null // oublie l'ancien pari
    setHasGuess(false) // aucun pari posé
    setNotice('') // efface les messages
    setIndex(i) // passe à la manche i
    bonusElapsedRef.current = 0 // la photo bonus repart très floue
    setBonusProgress(0) // avancement du défloutage remis à zéro
    setPhotoOpen(true) // affiche la photo en grand
    setPhase('playing') // passe à la phase de pari
    goHome() // recentre la carte sur l'agglomération
  }

  // Valide le pari : calcule la distance et le score, puis montre la réponse.
  // timedOut vaut true quand c'est le chronomètre qui valide : s'il n'y a pas de pari, la manche vaut 0 point.
  const validate = (timedOut: boolean = false): void => {
    const view = jmv?.view // la vue de la carte
    const m = modulesRef.current // les modules ArcGIS
    const gl = glRef.current // couche de dessin
    const guess = guessRef.current // point du pari (peut être vide si le temps est écoulé)
    const round = rounds[index] // manche en cours
    if (!view || !m || !gl || !round) return // si un élément manque, on arrête
    if (!guess && !timedOut) return // sans pari, on ne valide que si le temps est écoulé

    try {
      const sr = view.spatialReference // système de coordonnées de la carte
      const tr = lonLatToView(round.x, round.y, sr) // vrai lieu en coordonnées de la carte
      if (!tr) { // si la carte utilise un système non pris en charge
        throw new Error(t('errBadProjection')) // signale l'erreur
      }
      const truth = new m.Point({ x: tr.x, y: tr.y, spatialReference: sr }) // point du vrai lieu pour la carte
      const shown: Array<{ x: number, y: number }> = [{ x: truth.x, y: truth.y }] // points à montrer dans le zoom final

      let distance: number | null = null // distance en mètres (vide sans pari)
      let score = 0 // points gagnés
      if (guess) { // un pari a été posé
        const g = viewToLonLat(guess.x, guess.y, sr) // pari en longitude et latitude
        if (!g) throw new Error(t('errBadProjection')) // système non pris en charge
        distance = distanceMeters(g.lon, g.lat, round.x, round.y) // distance en mètres entre le pari et le vrai lieu
        score = computeScore(distance, config.perfectDistance, config.maxDistance) // points gagnés
        gl.add(new m.Graphic({ // ajoute la ligne entre le pari et le vrai lieu
          geometry: new m.Polyline({ paths: [[[guess.x, guess.y], [truth.x, truth.y]]], spatialReference: sr }), // tracé de la ligne
          symbol: LINE_SYMBOL // apparence de la ligne
        }))
        shown.push({ x: guess.x, y: guess.y }) // le zoom montrera aussi le pari
      }
      gl.add(new m.Graphic({ geometry: truth, symbol: TRUTH_SYMBOL })) // ajoute le marqueur du vrai lieu

      // Calcul du rectangle de zoom qui montre le pari et le vrai lieu
      const xs = shown.map((p) => p.x) // toutes les positions horizontales
      const ys = shown.map((p) => p.y) // toutes les positions verticales
      const minX = Math.min(...xs) // limite gauche
      const maxX = Math.max(...xs) // limite droite
      const minY = Math.min(...ys) // limite basse
      const maxY = Math.max(...ys) // limite haute
      const minSpan = sr.isGeographic ? 0.004 : 400 // taille minimale du rectangle (évite un zoom extrême si les points sont très proches)
      const cx = (minX + maxX) / 2 // centre horizontal
      const cy = (minY + maxY) / 2 // centre vertical
      const w = Math.max((maxX - minX) * 1.8, minSpan) // largeur du rectangle avec une marge de 80 pour cent
      const h = Math.max((maxY - minY) * 1.8, minSpan) // hauteur du rectangle avec une marge de 80 pour cent
      const extent = new m.Extent({
        xmin: cx - w / 2, // limite gauche du zoom
        xmax: cx + w / 2, // limite droite du zoom
        ymin: cy - h / 2 - h * 0.35, // limite basse, abaissée pour laisser de la place à la carte de résultat
        ymax: cy + h / 2, // limite haute du zoom
        spatialReference: sr // système de coordonnées
      })
      view.goTo(extent, { duration: 900 }).catch(() => {}) // zoom animé de 0,9 seconde, en ignorant les erreurs

      const isBonus = !!round.bonus // true pour la manche bonus
      const bonus = isBonus ? computeBonus(bonusElapsedRef.current / (bonusSeconds * 1000), score, bonusMax) : 0 // bonus de défloutage
      setResults((prev) => [...prev, { distance, score, timedOut, isBonus, bonus }]) // ajoute le résultat de cette manche
      setPhotoOpen(false) // la photo passe en vignette
      setPhase('result') // affiche la révélation
    } catch (e: any) { // en cas de problème
      setNotice(t('errComputeFailed') + String(e?.message ?? e)) // affiche un message d'erreur
    }
  }
  validateRef.current = (timedOut: boolean) => validate(timedOut) // le chronomètre appelle toujours la dernière version

  // Passe à la manche suivante, ou à l'écran final après la dernière.
  const next = (): void => {
    if (index + 1 >= rounds.length) { // si c'était la dernière manche
      glRef.current?.removeAll() // efface les dessins
      setShareMsg('') // efface le message de partage
      setPhase('final') // affiche l'écran final
      goHome() // recentre la carte
    } else if (rounds[index + 1]?.bonus) { // la manche suivante est la manche bonus : on l'annonce d'abord
      glRef.current?.removeAll() // efface les dessins
      setPhotoOpen(false) // pas de photo pendant l'annonce
      setPhase('bonusIntro') // affiche la fenêtre d'annonce
      goHome() // recentre la carte
    } else {
      startRound(index + 1) // sinon démarre la manche suivante
    }
  }

  // Recommence une partie depuis l'écran d'accueil.
  const replay = (): void => {
    glRef.current?.removeAll() // efface les dessins
    guessRef.current = null // oublie le pari
    setResults([]) // efface les résultats
    setIndex(0) // revient à la première manche
    setHasGuess(false) // aucun pari posé
    setShareMsg('') // efface le message de partage
    setPhase('intro') // affiche l'écran d'accueil
    goHome() // recentre la carte
  }

  const total = results.reduce((sum, r) => sum + roundTotal(r), 0) // score total cumulé (bonus compris)
  const classicCount = rounds.filter((r) => !r.bonus).length // nombre de manches normales
  const hasBonus = rounds.some((r) => !!r.bonus) // true s'il y a une manche bonus
  const maxTotal = classicCount * MAX_ROUND_SCORE + (hasBonus ? MAX_ROUND_SCORE + bonusMax : 0) // score maximum possible

  // Partage le score : image PNG envoyée via le menu de partage (mobile) ou téléchargée (ordinateur).
  const share = async (): Promise<void> => {
    setSharing(true) // affiche l'état "création en cours"
    setShareMsg('') // efface l'ancien message
    try {
      const blob = await buildScoreCard(results, total, maxTotal, t, cornerImg) // fabrique l'image de score (avec le logo s'il y en a un)
      const file = new File([blob], 'GéoAgglo-score.png', { type: 'image/png' }) // en fait un fichier
      const nav = navigator as any // accès aux fonctions du navigateur
      if (nav.canShare?.({ files: [file] })) { // si le navigateur sait partager des fichiers (mobile en général)
        await nav.share({
          files: [file], // fichier à partager
          title: t('title'), // titre du partage
          text: t('shareText', { points: formatPoints(total) }) // texte joint
        })
      } else { // sinon (ordinateur) : téléchargement
        const url = URL.createObjectURL(blob) // adresse temporaire du fichier
        const a = document.createElement('a') // lien invisible
        a.href = url // le lien pointe vers le fichier
        a.download = 'GéoAgglo-score.png' // nom du fichier téléchargé
        document.body.appendChild(a) // ajoute le lien à la page
        a.click() // simule un clic pour lancer le téléchargement
        document.body.removeChild(a) // retire le lien
        setTimeout(() => URL.revokeObjectURL(url), 2000) // libère la mémoire après 2 secondes
        setShareMsg(t('shareSaved')) // confirme l'enregistrement
      }
    } catch (e: any) { // en cas de problème
      if (e?.name !== 'AbortError') setShareMsg(t('shareFailed')) // message d'erreur, sauf si le joueur a simplement fermé le menu de partage
    } finally {
      setSharing(false) // termine l'état "création en cours"
    }
  }

  // ---------------------------------------------------------------
  // INTERFACE (ce qui s'affiche à l'écran)
  // ---------------------------------------------------------------
  const round = rounds[index] // manche en cours
  const last = results[results.length - 1] // dernier résultat obtenu
  const isBonus = !!round?.bonus // true pendant la manche bonus
  const blurNow = isBonus && phase === 'playing' // true quand la photo doit être pixelisée
  const bonusLeft = Math.round(bonusMax * (1 - bonusProgress)) // bonus encore possible
  const showBigPhoto = photoOpen && (phase === 'playing' || phase === 'result') && !!round // true : afficher la photo en grand
  const showThumb = !photoOpen && (phase === 'playing' || phase === 'result') && !!round // true : afficher la vignette

  const ui = (
    // Conteneur général du jeu (couvre l'écran, laisse passer les clics)
    <div className="ag-root" css={styles}>
      {/* Message pendant le chargement */}
      {phase === 'loading' && <div className="ag-toast">{t('loading')}</div>}

      {/* Message en cas d'erreur de chargement */}
      {phase === 'error' && <div className="ag-toast ag-toast-error">{error}</div>}

      {/* Écran d'accueil */}
      {phase === 'intro' && (
        <div className="ag-backdrop">
          <div className="ag-card">
            {introImg && <img className="ag-card-img" src={introImg} alt={t('logoAlt')} />}
            {!introImg && <h1>{t('title')}</h1>} {/* le titre n'apparaît que sans logo : sinon le logo suffit */}
            <p>{t('introText', { count: classicCount })}</p>
            {hasBonus && <p>{t('introBonus')}</p>}
            {timerOn && <p>{t('introTimer', { seconds: timerSeconds })}</p>}
            <button
              className="ag-btn ag-btn-primary ag-btn-block" // bouton principal sur toute la largeur
              disabled={!mapReady} // inactif tant que la carte n'est pas prête
              onClick={() => startRound(0)} // démarre la première manche
            >
              {mapMissing ? t('mapNotConfigured') : mapReady ? t('playButton') : t('mapLoading')}
            </button>
          </div>
        </div>
      )}

      {/* Bandeau du haut : manche, score et chronomètre */}
      {(phase === 'playing' || phase === 'result') && (
        <div className="ag-header">
          <span>{isBonus ? t('bonusLabel') : t('roundLabel', { index: index + 1, count: classicCount })}</span>
          <span>{t('scoreLabel', { points: formatPoints(total) })}</span>
        </div>
      )}

      {/* Chronomètre rond : l'anneau blanc se remplit de bleu au fil du temps, le temps restant est au centre */}
      {timerOn && phase === 'playing' && !isBonus && (
        <div className={'ag-timer' + (timeLeft <= 10 ? ' ag-timer-low' : '')}>
          <svg viewBox="0 0 100 100">
            <circle className="ag-timer-track" cx="50" cy="50" r="42" />
            <circle
              key={index} // nouvelle animation à chaque manche
              className="ag-timer-fill"
              cx="50" cy="50" r="42"
              pathLength={100}
              style={{ animationDuration: `${timerSeconds}s` }}
            />
          </svg>
          <span>{formatTime(timeLeft)}</span>
        </div>
      )}

      {/* Manche bonus : le même rond montre l'avancement du défloutage, avec le temps avant la photo nette */}
      {isBonus && phase === 'playing' && (
        <>
          <div className="ag-timer">
            <svg viewBox="0 0 100 100">
              <circle className="ag-timer-track" cx="50" cy="50" r="42" />
              <circle
                className="ag-timer-fill ag-timer-manual" // avancement piloté par le jeu (pas d'animation automatique)
                cx="50" cy="50" r="42"
                pathLength={100}
                style={{ strokeDashoffset: 100 * (1 - bonusProgress) }}
              />
            </svg>
            <span>{formatTime(Math.ceil(bonusSeconds * (1 - bonusProgress)))}</span>
          </div>
          {bonusMax > 0 && <div className="ag-bonus-pill">{t('bonusPill', { points: formatPoints(bonusLeft) })}</div>}
        </>
      )}

      {/* Image du coin haut gauche (choisie dans les réglages) */}
      {cornerImg && (phase === 'playing' || phase === 'result') && (
        <div className="ag-corner">
          <img src={cornerImg} alt={t('logoAlt')} />
        </div>
      )}

      {/* Photo en grand : un clic la réduit en vignette */}
      {showBigPhoto && (
        <div className="ag-backdrop" onClick={() => setPhotoOpen(false)}>
          <div className={'ag-photo-card' + (isBonus ? ' ag-photo-bonus' : '')}>
            <div className="ag-photo-wrap">
              {blurNow
                ? <PixelatedPhoto src={round.photoUrl} alt={t('photoAlt')} progress={bonusProgress} stepsText={config.bonusPixelSteps} /> // photo bonus pixelisée, de moins en moins
                : <img src={round.photoUrl} alt={t('photoAlt')} decoding="async" />}
            </div>
            <div className="ag-photo-hint">{t('photoHint')}</div>
          </div>
        </div>
      )}

      {/* Vignette dans le coin : un clic agrandit la photo */}
      {showThumb && (
        <button className="ag-thumb" onClick={() => setPhotoOpen(true)} aria-label={blurNow ? t('bonusThumbAria') : t('thumbAria')}>
          {blurNow
            ? <div className="ag-thumb-mask">?</div> // manche bonus : la photo disparaît complètement pour ne pas tricher
            : <img src={round.thumbUrl} alt={t('thumbAlt')} decoding="async" />}
          <span>{blurNow ? t('bonusThumbLabel') : t('thumbLabel')}</span>
        </button>
      )}

      {/* Barre du bas pendant le pari : aide et bouton "Deviner" */}
      {phase === 'playing' && !photoOpen && (
        <div className="ag-bar">
          <div className={'ag-bar-hint' + (notice ? ' ag-bar-notice' : '')}>
            {notice || (hasGuess ? t('hintGuess') : isBonus ? t('bonusHintNoGuess') : t('hintNoGuess'))}
          </div>
          <button
            className="ag-btn ag-btn-primary" // bouton principal
            disabled={!hasGuess} // grisé tant qu'aucun pari n'est posé
            onClick={() => validate(false)} // valide le pari
          >
            {t('guessButton')}
          </button>
        </div>
      )}

      {/* Carte de résultat : distance, points, nom du lieu et anecdote */}
      {phase === 'result' && !photoOpen && last && round && (
        <div className="ag-result">
          <div className="ag-result-main">
            {last.distance === null
              ? <span className="ag-dist ag-dist-timeout">{t('timeUp')}</span>
              : <span className="ag-dist">{formatDistance(last.distance)}</span>}
            <span className="ag-pts">{formatPoints(last.score)} {t('pointsSuffix')}</span>
          </div>
          {last.isBonus && <div className="ag-bonus-result">{t('bonusResult', { points: formatPoints(last.bonus ?? 0) })}</div>}
          {round.name && <div className="ag-place">{t('placeWas')} <strong>{round.name}</strong></div>}
          {round.anecdote && <div className="ag-anec">{round.anecdote}</div>}
          <div className="ag-legend">
            {last.distance !== null && <span className="ag-legend-guess">{t('legendGuess')}</span>}
            <span className="ag-legend-truth">{t('legendTruth')}</span>
          </div>
          <button className="ag-btn ag-btn-primary ag-btn-block" onClick={next}>
            {index + 1 >= rounds.length ? t('seeScore') : rounds[index + 1]?.bonus ? t('bonusNextButton') : t('nextRound')}
          </button>
        </div>
      )}

      {/* Annonce de la manche bonus (fenêtre animée) */}
      {phase === 'bonusIntro' && (
        <div className="ag-backdrop">
          <div className="ag-bonus-modal">
            <div className="ag-bonus-rays" />
            <div className="ag-bonus-star">★</div>
            <h2>{t('bonusModalTitle')}</h2>
            <p>{t('bonusModalText')}</p>
            <button className="ag-btn ag-btn-gold ag-btn-block" onClick={() => startRound(index + 1)}>
              {t('bonusModalButton')}
            </button>
          </div>
        </div>
      )}

      {/* Écran final : score total, récapitulatif, partage et rejouer */}
      {phase === 'final' && (
        <div className="ag-backdrop">
          <div className="ag-card">
            <h1>{t('finalTitle')}</h1>
            <p>{finalMessage(total, maxTotal, t)}</p>
            <div className="ag-score">
              {formatPoints(total)} <small>{t('outOf', { max: formatPoints(maxTotal) })}</small>
            </div>
            <ul className="ag-recap">
              {results.map((r, i) => (
                <li key={i}>
                  <span>{r.isBonus ? t('bonusRecap') : t('roundRecap', { index: i + 1 })}</span>
                  <span>{formatDistance(r.distance)}</span>
                  <span>{formatPoints(roundTotal(r))} {t('pointsSuffix')}</span>
                </li>
              ))}
            </ul>
            <div className="ag-actions">
              <button className="ag-btn ag-btn-primary" disabled={sharing} onClick={share}>
                {sharing ? t('shareBusy') : t('shareButton')}
              </button>
              <button className="ag-btn ag-btn-secondary" onClick={replay}>
                {t('replayButton')}
              </button>
            </div>
            {shareMsg && <p className="ag-share-msg">{shareMsg}</p>}
          </div>
        </div>
      )}
    </div>
  )

  return (
    // Cadre du widget dans la mise en page d'Experience Builder
    <div
      ref={rootRef} // permet de retrouver ce cadre dans le code
      className="jimu-widget widget-geo-agglo" // classes standard d'Experience Builder
      style={{ width: '100%', height: '100%', pointerEvents: inBuilder ? 'auto' : 'none' }} // en aperçu ou publié, le cadre laisse passer les clics
    >
      {/* Composant invisible qui fournit la carte choisie dans les réglages */}
      {!mapMissing && (
        <JimuMapViewComponent
          useMapWidgetId={props.useMapWidgetIds?.[0]} // identifiant de la carte choisie
          onActiveViewChange={onActiveViewChange} // appelé quand la carte est prête
        />
      )}

      {/* Dans le builder : petit encart de diagnostic. Sinon : le jeu, affiché au niveau de la page entière */}
      {inBuilder
        ? (
          <div style={{ padding: 12, background: COLORS.main, color: COLORS.white, borderRadius: 8, fontSize: 13, lineHeight: 1.5 }}>
            <strong>{t('builderTitle')}</strong><br />
            {mapMissing ? t('builderMapNotLinked') : t('builderMapLinked')}<br />
            {phase === 'error'
              ? error
              : phase === 'loading' ? t('builderLoading') : t('builderRounds', { count: rounds.length })}<br />
            <em>{t('builderHint')}</em>
          </div>
          )
        : ReactDOM.createPortal(ui, document.body)}
    </div>
  )
}

export default Widget // exporte le widget pour Experience Builder
