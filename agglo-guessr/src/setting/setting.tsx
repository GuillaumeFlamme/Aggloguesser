// PANNEAU DE RÉGLAGES : ce que l'on voit à droite dans le builder quand on sélectionne le widget.

import { React, type AllWidgetSettingProps } from 'jimu-core' // outils de base d'Experience Builder
import { MapWidgetSelector, SettingSection, SettingRow } from 'jimu-ui/advanced/setting-components' // éléments de mise en page des réglages
import { TextInput, TextArea, NumericInput, Switch, Button } from 'jimu-ui' // champ texte, zone de texte, champ numérique, interrupteur, bouton
import { ImageSelector } from 'jimu-ui/advanced/resource-selector' // sélecteur d'image du builder (importer ou choisir une image de l'application)
import { type IMConfig } from '../config' // type des réglages du widget
import { DEFAULT_PIXEL_STEPS, parsePixelSteps } from '../runtime/utils' // paliers de pixelisation par défaut et lecture de la liste
import { TEXT_GROUPS, TEXT_DEFAULTS } from '../runtime/textes' // liste des textes modifiables et leurs valeurs par défaut

// Composant du panneau de réglages.
const Setting = (props: AllWidgetSettingProps<IMConfig>): React.ReactElement => {
  const { config, id, onSettingChange, useMapWidgetIds } = props // récupère les réglages actuels et la fonction pour les enregistrer
  const [resetCount, setResetCount] = React.useState(0) // change quand on réinitialise les textes (force l'actualisation des champs)

  // Enregistre la nouvelle valeur d'un réglage (key est le nom du réglage).
  const setConfig = (key: string, value: any): void => {
    onSettingChange({ id, config: config.set(key, value) }) // envoie la configuration modifiée à Experience Builder
  }

  // Enregistre un texte modifié. Un champ vidé supprime la modification : le texte par défaut revient.
  const setText = (key: string, value: string): void => {
    const next: { [k: string]: string } = { ...(config.texts ?? {}) } // copie des textes déjà modifiés
    if (value.trim() === '') delete next[key] // champ vide : retour au texte par défaut
    else next[key] = value // sinon on enregistre le nouveau texte
    onSettingChange({ id, config: config.set('texts', next) }) // enregistre
  }

  // Remet tous les textes à leur valeur par défaut.
  const resetTexts = (): void => {
    onSettingChange({ id, config: config.set('texts', {}) }) // efface toutes les modifications
    setResetCount(resetCount + 1) // actualise les champs affichés
  }

  // Enregistre la carte choisie.
  const onMapSelected = (ids: string[]): void => {
    onSettingChange({ id, useMapWidgetIds: ids }) // mémorise l'identifiant de la carte sélectionnée
  }

  return (
    <div className="widget-setting-geo-agglo">
      {/* Section 1 : choix de la carte */}
      <SettingSection title="Carte">
        <SettingRow flow="wrap" label="Carte sur laquelle jouer">
          <MapWidgetSelector useMapWidgetIds={useMapWidgetIds} onSelect={onMapSelected} />
        </SettingRow>
      </SettingSection>

      {/* Section 2 : couche des points */}
      <SettingSection title="Couche des points">
        {/* Adresse de la couche */}
        <SettingRow flow="wrap" label="URL de la couche d’entités (se termine par /FeatureServer/0)">
          <TextInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            defaultValue={config.layerUrl} // valeur actuelle
            placeholder="Adresse de la couche, terminant par /FeatureServer/0" // texte indicatif
            onAcceptValue={(value: string) => setConfig('layerUrl', value.trim())} // enregistre à la validation, sans espaces autour
          />
        </SettingRow>
        {/* Nom du champ d'ordre */}
        <SettingRow flow="wrap" label="Champ d’ordre des manches">
          <TextInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            defaultValue={config.orderField} // valeur actuelle
            onAcceptValue={(value: string) => setConfig('orderField', value.trim())} // enregistre à la validation
          />
        </SettingRow>
        {/* Nom du champ du nom de lieu */}
        <SettingRow flow="wrap" label="Champ du nom du lieu">
          <TextInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            defaultValue={config.nameField} // valeur actuelle
            onAcceptValue={(value: string) => setConfig('nameField', value.trim())} // enregistre à la validation
          />
        </SettingRow>
        {/* Nom du champ d'anecdote */}
        <SettingRow flow="wrap" label="Champ de l’anecdote (optionnel)">
          <TextInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            defaultValue={config.anecdoteField} // valeur actuelle
            onAcceptValue={(value: string) => setConfig('anecdoteField', value.trim())} // enregistre à la validation
          />
        </SettingRow>
      </SettingSection>

      {/* Section 3 : règles du jeu */}
      <SettingSection title="Règles du jeu">
        {/* Nombre de manches */}
        <SettingRow flow="wrap" label="Nombre de manches maximum">
          <NumericInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            min={1} // au moins une manche
            max={20} // vingt manches au maximum
            value={config.maxRounds} // valeur actuelle
            onChange={(value: number) => setConfig('maxRounds', value)} // enregistre à chaque changement
          />
        </SettingRow>
        {/* Distance parfaite */}
        <SettingRow flow="wrap" label="Distance parfaite en mètres (score maximum en dessous)">
          <NumericInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            min={0} // pas de valeur négative
            value={config.perfectDistance} // valeur actuelle
            onChange={(value: number) => setConfig('perfectDistance', value)} // enregistre à chaque changement
          />
        </SettingRow>
        {/* Distance maximale */}
        <SettingRow flow="wrap" label="Distance maximale en mètres (0 point au-delà)">
          <NumericInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            min={100} // au moins 100 mètres
            value={config.maxDistance} // valeur actuelle
            onChange={(value: number) => setConfig('maxDistance', value)} // enregistre à chaque changement
          />
        </SettingRow>
      </SettingSection>

      {/* Section 4 : chronomètre */}
      <SettingSection title="Chronomètre">
        <SettingRow label="Limiter le temps de chaque manche">
          <Switch
            checked={config.timerEnabled ?? false} // état actuel
            onChange={(evt: any) => setConfig('timerEnabled', !!evt.target.checked)} // enregistre le nouvel état
          />
        </SettingRow>
        {(config.timerEnabled ?? false) && (
          <SettingRow flow="wrap" label="Durée d’une manche en secondes">
            <NumericInput
              className="w-100" // champ sur toute la largeur
              size="sm" // petite taille
              min={5} // au moins 5 secondes
              max={3600} // une heure au maximum
              value={config.timerSeconds ?? 60} // valeur actuelle
              onChange={(value: number) => setConfig('timerSeconds', value)} // enregistre à chaque changement
            />
          </SettingRow>
        )}
      </SettingSection>

      {/* Manche bonus : photo floue qui se défloute */}
      <SettingSection title="Manche bonus">
        <SettingRow label="Ajouter une manche bonus">
          <Switch
            checked={config.bonusEnabled ?? true} // état actuel
            onChange={(evt: any) => setConfig('bonusEnabled', !!evt.target.checked)} // enregistre le nouvel état
          />
        </SettingRow>
        {(config.bonusEnabled ?? true) && (
          <>
            <SettingRow flow="wrap" label="Durée du défloutage en secondes">
              <NumericInput
                className="w-100" // champ sur toute la largeur
                size="sm" // petite taille
                min={5} // au moins 5 secondes
                max={300} // cinq minutes au maximum
                value={config.bonusSeconds ?? 30} // valeur actuelle
                onChange={(value: number) => setConfig('bonusSeconds', value)} // enregistre à chaque changement
              />
            </SettingRow>
            <SettingRow flow="wrap" label="Paliers de pixelisation (nombre de gros pixels sur le grand côté, séparés par des virgules)">
              <TextInput
                className="w-100" // champ sur toute la largeur
                size="sm" // petite taille
                defaultValue={config.bonusPixelSteps ?? DEFAULT_PIXEL_STEPS} // valeur actuelle
                placeholder={DEFAULT_PIXEL_STEPS} // exemple
                onAcceptValue={(value: string) => setConfig('bonusPixelSteps', parsePixelSteps(value).join(', '))} // enregistre une liste propre (triée, sans doublon)
              />
            </SettingRow>
            <SettingRow flow="wrap">
              <small>
                Exemple : « 1, 4, 8, 16, 32 » = un pixel géant, puis 4, puis 8, 16 et 32 pixels sur le grand côté,
                puis la photo nette. Le temps est réparti à égalité entre les paliers. Plus il y a de paliers, plus
                chaque changement est petit.
              </small>
            </SettingRow>
            <SettingRow flow="wrap" label="Points de bonus maximum">
              <NumericInput
                className="w-100" // champ sur toute la largeur
                size="sm" // petite taille
                min={0} // pas de bonus négatif
                max={50000} // limite raisonnable
                value={config.bonusMaxPoints ?? 2500} // valeur actuelle
                onChange={(value: number) => setConfig('bonusMaxPoints', value)} // enregistre à chaque changement
              />
            </SettingRow>
            <SettingRow flow="wrap">
              <small>
                La manche bonus est le lieu qui suit les manches normales dans la couche (avec 5 manches, le lieu
                dont l’ordre est 6). S’il n’existe pas, il n’y a pas de manche bonus.
              </small>
            </SettingRow>
          </>
        )}
      </SettingSection>

      {/* Section 5 : limitation de la vue de la carte */}
      <SettingSection title="Vue de la carte">
        <SettingRow label="Limiter la vue de la carte">
          <Switch
            checked={config.lockView ?? true} // état actuel
            onChange={(evt: any) => setConfig('lockView', !!evt.target.checked)} // enregistre le nouvel état
          />
        </SettingRow>
        {(config.lockView ?? true) && (
          <>
            <SettingRow flow="wrap" label="Dézoom maximal (1 = vue initiale, 1,5 = un tiers de plus)">
              <NumericInput
                className="w-100" // champ sur toute la largeur
                size="sm" // petite taille
                min={1} // pas moins que la vue initiale
                max={10} // dix fois l'échelle initiale au maximum
                step={0.1} // pas de 0,1
                value={config.lockMaxZoomOut ?? 1.5} // valeur actuelle
                onChange={(value: number) => setConfig('lockMaxZoomOut', value)} // enregistre à chaque changement
              />
            </SettingRow>
            <SettingRow flow="wrap" label="Marge de déplacement autour de la vue initiale (en %)">
              <NumericInput
                className="w-100" // champ sur toute la largeur
                size="sm" // petite taille
                min={0} // aucune marge
                max={200} // deux fois la taille de la vue au maximum
                value={config.lockMargin ?? 25} // valeur actuelle
                onChange={(value: number) => setConfig('lockMargin', value)} // enregistre à chaque changement
              />
            </SettingRow>
            <SettingRow flow="wrap">
              <small>
                La vue initiale est celle de la carte au chargement de l’expérience : réglez-la comme vous voulez
                dans le builder, puis testez en Aperçu. Tous les lieux à deviner restent toujours accessibles.
              </small>
            </SettingRow>
          </>
        )}
      </SettingSection>

      {/* Section 6 : images */}
      <SettingSection title="Images">
        <SettingRow flow="wrap" label="Image de la fenêtre d’accueil">
          <ImageSelector
            widgetId={id} // identifiant du widget (pour ranger l'image dans les ressources de l'application)
            buttonClassName="text-dark d-flex justify-content-center" // style du bouton
            imageParam={config.introImage as any} // image actuelle
            onChange={(imageParam: any) => setConfig('introImage', imageParam)} // enregistre l'image choisie
          />
        </SettingRow>
        <SettingRow flow="wrap" label="…ou adresse web de l’image d’accueil (prioritaire si renseignée)">
          <TextInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            defaultValue={config.introImageUrl ?? ''} // valeur actuelle
            placeholder="https://..." // texte indicatif
            onAcceptValue={(value: string) => setConfig('introImageUrl', value.trim())} // enregistre à la validation
          />
        </SettingRow>
        <SettingRow flow="wrap" label="Image du coin haut gauche (pendant la partie)">
          <ImageSelector
            widgetId={id} // identifiant du widget
            buttonClassName="text-dark d-flex justify-content-center" // style du bouton
            imageParam={config.cornerImage as any} // image actuelle
            onChange={(imageParam: any) => setConfig('cornerImage', imageParam)} // enregistre l'image choisie
          />
        </SettingRow>
        <SettingRow flow="wrap" label="…ou adresse web de l’image du coin (prioritaire si renseignée)">
          <TextInput
            className="w-100" // champ sur toute la largeur
            size="sm" // petite taille
            defaultValue={config.cornerImageUrl ?? ''} // valeur actuelle
            placeholder="https://..." // texte indicatif
            onAcceptValue={(value: string) => setConfig('cornerImageUrl', value.trim())} // enregistre à la validation
          />
        </SettingRow>
        <SettingRow flow="wrap">
          <small>
            Si aucune image n’est choisie pour le coin, l’image d’accueil y est reprise. Elle apparaît aussi sur
            l’image de score partagée. Aucune image : rien n’est affiché.
          </small>
        </SettingRow>
      </SettingSection>

      {/* Section 7 : tous les textes du jeu */}
      <SettingSection title="Textes">
        <SettingRow flow="wrap">
          <small>
            Modifiez n’importe quel texte du jeu. Un champ laissé vide reprend le texte par défaut. Les mots entre
            accolades, comme {'{count}'}, sont remplacés par le jeu : gardez-les là où vous voulez voir la valeur.
          </small>
        </SettingRow>
        {TEXT_GROUPS.map((group) => (
          <details key={group.title} style={{ margin: '6px 0' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{group.title}</summary>
            {group.fields.map((field) => {
              const current = config.texts?.[field.key] ?? '' // texte modifié (vide si on garde celui par défaut)
              return (
                <SettingRow
                  key={field.key + resetCount} // la clé change à la réinitialisation pour actualiser le champ
                  flow="wrap"
                  label={field.vars ? `${field.label} (variables : ${field.vars})` : field.label}
                >
                  {field.long
                    ? (
                      <TextArea
                        className="w-100" // champ sur toute la largeur
                        defaultValue={current} // texte actuel
                        placeholder={TEXT_DEFAULTS[field.key]} // texte par défaut affiché en grisé
                        onAcceptValue={(value: string) => setText(field.key, value)} // enregistre à la validation
                      />
                      )
                    : (
                      <TextInput
                        className="w-100" // champ sur toute la largeur
                        size="sm" // petite taille
                        defaultValue={current} // texte actuel
                        placeholder={TEXT_DEFAULTS[field.key]} // texte par défaut affiché en grisé
                        onAcceptValue={(value: string) => setText(field.key, value)} // enregistre à la validation
                      />
                      )}
                </SettingRow>
              )
            })}
          </details>
        ))}
        <SettingRow flow="wrap">
          <Button size="sm" onClick={resetTexts}>Réinitialiser tous les textes</Button>
        </SettingRow>
      </SettingSection>
    </div>
  )
}

export default Setting // exporte le panneau pour Experience Builder
