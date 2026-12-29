// Synther : encadré « Séquence » (grille de pas à la place de l'encadré
// « Jeu » en page 1).
//
// `steps` est un texte de jetons séparés par des espaces : note (« Bb4 »,
// « C5 », « F#3 ») ou accord (« G3+Bb3+D4 »), « . » = silence, « _ » =
// liaison avec le pas précédent, « | » = séparateur ignoré.

#import "theme.typ": font-size, grey, ink, muted, soft
#import "markup.typ": md
#import "icons.typ": icon-steps
#import "boxes.typ": bullet-mark, bullets, textbox

/// Pas 16 par rangée, comme les boutons 1-16 du séquenceur.
#let _steps-per-row = 16

/// Jetons d'une séquence (séparateurs « | » retirés).
#let sequence-tokens(steps) = str(steps).split(regex("\\s+")).filter(token => token != "" and token != "|")

/// Nom de note en solfège français, octave en petit : « Bb4 » → « Si♭ 4 ».
/// La numérotation des octaves est celle du YAML (voir
/// knowledge/machines/<machine>.md). Un jeton inconnu est affiché tel quel.
#let french-note(note, size: font-size.note) = {
  // « C5~ » : note tenue depuis l'accord précédent, écrite en gris suivie de « ~ ».
  if str(note).ends-with("~") {
    return text(fill: grey.label, french-note(str(note).slice(0, -1), size: size) + text(size: size * 0.8, "~"))
  }
  let parsed = str(note).match(regex("^([A-G])([b#]?)(-?\\d)$"))
  if parsed == none { return text(weight: "extrabold", str(note)) }
  let (letter, accidental, octave) = parsed.captures
  let name = ("C": "Do", "D": "Ré", "E": "Mi", "F": "Fa", "G": "Sol", "A": "La", "B": "Si").at(letter)
  box(text(size: size, weight: "extrabold", name)
    + (if accidental != "" { text(size: size * 0.8, weight: "extrabold", accidental) } else { [] })
    + text(size: size * 0.72, weight: "semibold", fill: grey.label, octave))
}

/// Encadré « Séquence » : réglages de lecture, grille des pas (une rangée
/// par 16 pas, petit écart entre les temps), transpositions au clavier,
/// puis les conseils de jeu. Intitulé « Au clavier » quand la grille,
/// trop longue pour le séquenceur, se joue à la main (`hand: true`).
/// Autres parties du morceau (`parts` : refrain…) : une grille titrée de
/// plus chacune, avec ses transpositions ; la grille principale prend alors
/// le titre `title` de la séquence.
/// Gestes à la main (`ride`) : une ligne « À LA MAIN » sous les grilles.
/// - `sequence` : bloc `sequence` du YAML.
/// - `spec` : `extra.sequence` du schéma de la machine (libellé, unité et
///   valeur neutre des réglages, aide à la transposition).
/// - `playing` : textes de jeu, en puces sous la grille.
#let sequence-box(sequence, spec, playing: ()) = {
  let parts = sequence.at("parts", default: none)
  if parts == none { parts = () }
  let grids = ((
    title: sequence.at("title", default: none),
    tokens: sequence-tokens(sequence.steps),
    transpose: sequence.at("transpose", default: none),
  ),) + parts.map(part => (
    title: part.title,
    tokens: sequence-tokens(part.steps),
    transpose: part.at("transpose", default: none),
  ))
  let all-tokens = grids.map(grid-data => grid-data.tokens).flatten()
  let count = grids.first().tokens.len()
  // Accord : notes empilées, la plus aiguë en haut ; la case grandit avec
  // le plus gros accord.
  let chord-notes(token) = token.split("+").rev()
  let max-notes = calc.max(1, ..all-tokens.map(token => chord-notes(token).len()))
  let note-size = if max-notes == 1 { font-size.step-note } else { font-size.step-chord }
  // Plusieurs parties : cases plus basses pour tenir en page 1.
  let compact = grids.len() > 1
  let cell-height = if max-notes > 1 { max-notes * 2.3mm + 1mm } else if compact { 2.9mm } else { 4.6mm }
  let row-gap = if compact { 0.35mm } else { 0.7mm }

  // Nom plus large que sa case (« Sol♯ 3 ») : resserré à la largeur
  // disponible, sans toucher aux autres.
  let squeeze(name) = layout(available => {
    let ratio = available.width / measure(name).width
    if ratio >= 1 { align(center, name) } else {
      align(center, scale(x: ratio * 100%, reflow: true, name))
    }
  })

  let cell-content(token) = {
    if token == "." { return [] }
    if token == "_" { return align(horizon, line(length: 100%, stroke: 1.4pt + ink)) }
    place(center + horizon, stack(spacing: 0.45mm,
      ..chord-notes(token).map(note => squeeze(french-note(note, size: note-size)))))
  }
  let step-cell(token) = {
    let beyond-end = token == none
    let silent = token == "."
    box(width: 100%, height: cell-height,
      fill: if silent { soft } else { white },
      stroke: if beyond-end { 0.4pt + muted } else if silent { 0.4pt + grey.rule } else { 0.7pt + ink },
      inset: (x: if token == "_" { 0mm } else { 0.2mm }),
      if beyond-end { [] } else { cell-content(token) })
  }
  // Rangée : numéros de pas en tête ; en mode compact, nom de la partie
  // sur sa première rangée (une rangée = une mesure).
  let step-row(tokens, row, title: none) = {
    let first = row * _steps-per-row
    let label = if compact {
      if row == 0 and title != none { upper(title) } else { "" }
    } else { str(first + 1) + "\n" + str(first + _steps-per-row) }
    let cells = ()
    for column in range(_steps-per-row) {
      cells.push(step-cell(tokens.at(first + column, default: none)))
      if column in (3, 7, 11) { cells.push([]) }  // écart entre les temps
    }
    grid(
      columns: (if compact { 8.5mm } else { 5mm },) + ((1fr,) * 4 + (0.8mm,)) * 3 + (1fr,) * 4, column-gutter: 0.35mm,
      align(left + horizon, text(size: font-size.step-number, weight: "extrabold", fill: grey.label, label)),
      ..cells,
    )
  }
  let transpose-line(transpose) = {
    if transpose == none or transpose.len() == 0 { return [] }
    let hint = spec.at("transpose_hint", default: "touche tenue")
    block(below: 1.2mm, par(hanging-indent: 3.4mm, bullet-mark
      + text(weight: "extrabold", "TRANSPOSER") + (if compact { "" } else { " (" + hint + ")" }) + " : "
      + transpose.map(item => french-note(item.key, size: 1em) + " " + md(item.text)).join(" · ")))
  }
  let grid-block(grid-data) = {
    if grid-data.title != none and not compact {
      block(above: 0.8mm, below: 0.6mm, text(size: font-size.sequence-settings, weight: "extrabold",
        upper(grid-data.title) + " · " + str(grid-data.tokens.len()) + " pas"))
    }
    stack(spacing: row-gap, ..range(calc.ceil(grid-data.tokens.len() / _steps-per-row))
      .map(row => step-row(grid-data.tokens, row, title: grid-data.title)))
    v(if compact { 0.3mm } else { 1mm })
    transpose-line(grid-data.transpose)
  }

  let setting(label, value) = text(weight: "extrabold", upper(label)) + " " + value
  let settings = ()
  for (key, field-spec) in spec.fields {
    let value = sequence.at(key, default: field-spec.default)
    if key == "hand" { continue }  // dit par le titre de l'encadré
    if field-spec.at("hide", default: false) and value == field-spec.default { continue }
    settings.push(setting(field-spec.label, str(value) + field-spec.unit))
    // Une seule grille : sa longueur avec les réglages ; sinon dans chaque titre.
    if key == "tempo" and parts.len() == 0 { settings.push(setting("Length", str(count))) }
  }

  // `hand` : grille plus longue que le séquenceur, à jouer au clavier.
  let by-hand = sequence.at("hand", default: false) == true
  textbox(if by-hand { "Au clavier" } else { "Séquence" }, icon: icon-steps, {
    set par(leading: 0.45em)
    text(size: font-size.sequence-settings, settings.join(h(1.2mm) + "·" + h(1.2mm)))
    v(0.2mm)
    for grid-data in grids { grid-block(grid-data) }
    // Gestes à la main pendant la lecture (`ride` : un potard qui bouge).
    let rides = sequence.at("ride", default: none)
    if rides != none and rides.len() > 0 {
      block(below: 1.2mm, par(hanging-indent: 3.4mm, bullet-mark
        + text(weight: "extrabold", "À LA MAIN") + " : "
        + rides.map(item => md(item.text)).join(" · ")))
    }
    bullets(playing)
  })
}
