// Protocole de calibration complète du Moog Messenger (document imprimable).
// Les tableaux des mesures sont lus dans les plans exportés par le site
// (messenger-plan-1.json et messenger-plan-2.json) : document et site
// restent d'accord. Compiler depuis la racine du dépôt :
// typst compile --root . --font-path fonts knowledge/calibration/protocole-messenger.typ

#import "/template/theory.typ": *

#let plan-one = json("/knowledge/calibration/messenger-plan-1.json")
#let plan-two = json("/knowledge/calibration/messenger-plan-2.json")

/// Bandeau titre du protocole (même style que les fiches de théorie).
/// - `title` : titre ; `subtitle` : une ligne sous le titre.
#let protocol-header(title, subtitle) = {
  block(width: 100%, fill: ink, inset: (x: 5mm, y: 3.4mm), {
    text(white, size: theory-size.kicker, weight: "bold", tracking: 0.32em, "MOOG MESSENGER  ·  CALIBRATION")
    v(1mm)
    text(white, size: theory-size.title, weight: "extrabold", upper(title))
    v(0.6mm)
    text(white, size: theory-size.subtitle, weight: "medium", subtitle)
  })
  v(2.4mm)
}

/// Titre de partie : capitales grasses et filet.
#let part-title(number, title) = {
  v(2mm)
  block(width: 100%, stroke: (bottom: 1.2pt + ink), inset: (bottom: 1.2mm), text(size: 11pt, weight: "extrabold", upper(str(number) + ".  " + title)))
  v(1mm)
}

/// Liste d'étapes numérotées, chiffres dans un carré noir.
/// - `items` : contenus des étapes, dans l'ordre.
#let steps(items) = {
  v(1.6mm)
  for (index, item) in items.enumerate() {
    block(above: 0pt, below: 1.8mm, grid(
      columns: (6mm, 1fr), column-gutter: 1.6mm,
      box(width: 5mm, height: 5mm, fill: ink, align(center + horizon, text(white, weight: "extrabold", size: 7.6pt, str(index + 1)))),
      pad(top: 0.6mm, item),
    ))
  }
}

/// Puces « » » comme sur les fiches son.
#let points(items) = for item in items { bullet-item(item) }

/// Case à cocher vide.
#let checkbox = box(width: 3mm, height: 3mm, stroke: 0.8pt + ink, baseline: 0.5mm)

/// Durée en secondes → « 4 min 12 s ».
#let duration(seconds) = {
  let whole = calc.round(seconds)
  str(calc.floor(whole / 60)) + " min " + str(calc.rem(whole, 60)) + " s"
}

/// Temps en secondes → « 3:05 » (minutes:secondes).
#let clock(seconds) = {
  let whole = calc.floor(seconds)
  let rest = calc.rem(whole, 60)
  str(calc.floor(whole / 60)) + ":" + (if rest < 10 { "0" } else { "" }) + str(rest)
}

/// Position d'horloge → « 10:30 ».
#let position-label(position) = {
  let hours = calc.floor(position)
  let minutes = calc.round((position - hours) * 60)
  str(hours) + ":" + (if minutes < 10 { "0" } else { "" }) + str(minutes)
}

/// Tableau des tests d'un plan : réglage, positions, note, début, ce qu'on en tire.
/// - `plan` : plan exporté par le site ; `purposes` : réglage → ce que mesure le test ;
///   `raw-positions` : réglages dont la « position » n'est pas une heure (molette, note).
#let measure-table(plan, purposes, raw-positions: ()) = {
  let groups = ()
  for measure in plan.measures {
    if groups.len() > 0 and groups.last().param == measure.param {
      groups.last().positions.push(measure.position)
    } else {
      groups.push((param: measure.param, positions: (measure.position,), start: measure.start, note: measure.note))
    }
  }
  set text(size: 7pt)
  table(
    columns: (auto, auto, 1fr, auto, 2fr), inset: (x: 1.4mm, y: 1.1mm), stroke: 0.5pt + grey.rule,
    fill: (column, row) => if row == 0 { ink } else { none },
    ..([DÉBUT], [RÉGLAGE], [POSITIONS], [NOTE], [CE QU'ON MESURE]).map(header => text(white, weight: "bold", header)),
    ..groups.map(group => (
      text(font: "DejaVu Sans Mono", clock(group.start)),
      text(weight: "semibold", group.param),
      if group.param in raw-positions { group.positions.map(str).join(", ") } else if group.positions.len() > 5 {
        position-label(group.positions.first()) + " à " + position-label(group.positions.last()) + " (" + str(group.positions.len()) + ")"
      } else { group.positions.map(position-label).join(" · ") },
      str(group.note),
      purposes.at(group.param, default: ""),
    )).flatten(),
  )
}

/// Un appareil du schéma de branchement.
#let device(name, detail) = box(width: 46mm, stroke: 1.2pt + ink, inset: 2.4mm, {
  text(weight: "extrabold", size: 8.4pt, upper(name))
  linebreak()
  text(size: 7pt, fill: grey.caption, detail)
})

/// Câble du schéma : flèche et légende.
#let cable(label, pass: none) = box(width: 100%, {
  align(center, text(size: 6.8pt, weight: "semibold", label + if pass != none { text(fill: grey.label, "  (" + pass + ")") }))
  v(-1.6mm)
  align(center, text(size: 13pt, "⟶"))
})

#show: theory-setup

#protocol-header("Calibration complète", "Mesurer ce que fait chaque potard de ton Messenger, pour que le site et les fiches sonnent comme ton synthé.")

#key-idea[Le site pilote le Messenger en MIDI, réglage après réglage, à des positions exactes ; ta carte son enregistre AUDIO OUT d'une traite. Je découpe l'enregistrement avec les temps du plan et je mesure chaque position : fréquence de coupure, durées d'enveloppe, vitesses de LFO… Ces courbes remplacent les conversions supposées du moteur du site.]

#v(2mm)

#grid(columns: (1fr, 1fr), column-gutter: 4mm,
  tab-box("Pourquoi", {
    set text(size: theory-size.box-body)
    points((
      [Aujourd'hui, le site convertit les positions avec des formules *supposées* (coupure = 20 Hz × 1000#super[course], temps d'enveloppe = 1 ms + 10 s × course³, LFO = 0,05 Hz × 240#super[course]) : rien n'est mesuré.],
      [Les fiches calées par `scripts/fit.py` l'ont été sur ce moteur non calibré : un écart de conversion devient un écart de réglage sur ton synthé.],
      [Moog ne publie ni schéma ni courbe des potards : seule la mesure de *ton* exemplaire fait foi.],
    ))
  }),
  tab-box("En bref", {
    set text(size: theory-size.box-body)
    table(columns: (auto, 1fr), stroke: none, inset: (x: 0mm, y: 0.9mm), column-gutter: 3mm,
      [*Passe 0*], [Contrôle à la main : la position d'un potard tourné à la main donne-t-elle la même valeur MIDI que celle envoyée par le site ? 5 min, rien à enregistrer.],
      [*Passe 1*], [Messenger seul : oscillateurs (pieds, FM, SYNC), mixer, filtre sur la scie, enveloppe d'ampli (et sa boucle), LFO, molette, glide. #duration(plan-one.duration), #plan-one.measures.len() mesures.],
      [*Passe 2*], [Filtre seul, nourri par un bruit blanc dans EXT IN : coupure des quatre modes, résonance, RES BASS, KB TRACKING, EG AMOUNT, enveloppe de filtre complète, OSC 2 → CUTOFF, LFO 1 vers la coupure, FB/EXT IN. #duration(plan-two.duration), #plan-two.measures.len() mesures.],
      [*Total*], [Environ 1 h 15, chauffe comprise. À faire dans une pièce calme, un jour où tu as le temps : une passe ratée se refait en entier.],
    )
  }),
)

#part-title(1, "Matériel")

#grid(columns: (1fr, 1fr), column-gutter: 4mm,
  tab-box("Il te faut", {
    set text(size: theory-size.box-body)
    points((
      [Le *Messenger* et son alimentation.],
      [Un *ordinateur* (Windows, Mac ou Linux) avec *Chrome* (Web MIDI : ni Safari ni Firefox) et *Audacity* (gratuit). Le téléphone ne convient pas ici : il faut enregistrer et jouer un fichier en même temps.],
      [Ta *carte son Behringer* en USB sur l'ordinateur.],
      [Le *câble USB-C* du Messenger vers l'ordinateur (MIDI seulement : l'USB du Messenger ne transporte pas d'audio).],
      [*Deux câbles jack 6,35 mono (TS)* : AUDIO OUT → carte son (passes 1 et 2), sortie de la carte son → EXT IN (passe 2). La sortie de la carte en jack 6,35 ou en RCA selon le modèle : prends l'adaptateur qui va.],
      [Un casque sur la carte son pour écouter, *jamais* les enceintes pendant la passe 2.],
    ))
  }),
  tab-box("Ce qu'il ne faut pas", {
    set text(size: theory-size.box-body)
    points((
      [Pas de câble ni de pédale sur les autres prises du Messenger (CV, SUSTAIN, EXP) : elles modulent le son.],
      [Pas de *+48V* (alimentation fantôme) sur l'entrée de la carte : inutile pour un synthé.],
      [Pas de traitement : ni effet ni normalisation ni « amélioration » dans Audacity ou le pilote de la carte.],
      [Pas de mise en veille de l'ordinateur pendant une passe (le site envoie les messages en temps réel) : branche-le sur secteur, garde l'onglet Chrome au premier plan.],
      [Ne touche à aucun potard du Messenger pendant une passe : chaque mesure reçoit tout le patch, mais un geste à la main pendant une note la fausse.],
    ))
  }),
)

#v(2mm)
#block(width: 100%, stroke: 0.9pt + ink, inset: 3mm, breakable: false, {
  text(weight: "extrabold", size: 7.6pt, tracking: 0.08em, "BRANCHEMENTS")
  v(2mm)
  grid(columns: (46mm, 1fr, 46mm, 1fr, 46mm), align: horizon,
    device("Messenger", [USB-C, AUDIO OUT, EXT IN (face arrière)]),
    stack(spacing: 4mm, cable("AUDIO OUT → entrée 1"), cable("USB-C → USB", pass: "MIDI")),
    device("Carte son Behringer", [entrée 1 en ligne, INST et +48V coupés]),
    cable("USB"),
    device("Ordinateur", [Chrome (site) + Audacity]),
  )
  v(2mm)
  align(center, text(size: 7.2pt, [*Passe 2 seulement* : sortie de la carte son (OUT gauche, ou la sortie principale) → *EXT IN* du Messenger. Le MIDI va de l'ordinateur au Messenger par l'USB-C, l'audio du Messenger revient par la carte son.]))
})

#part-title(2, "Préparer (une fois, 25 min)")

#steps((
  [*Chauffe* : allume le Messenger au moins *15 minutes* avant (le manuel demande 10 à 15 min, et jusqu'à 25 min s'il sort du froid, p. 4). Les oscillateurs et le filtre dérivent tant qu'ils chauffent. Pas de soleil direct sur le synthé.],
  [*MIDI* : suis la page « Brancher le Messenger » du site (onglet Fiches, en bas) : CONFIG 3.4, entrée et sortie MIDI par USB ; canal (SETTINGS 15) ; filtre de sortie 3.5 sur « Filter Off ». Termine par le test dans les deux sens de cette page : une note part, et un potard tourné s'affiche.],
  [*Sauvegarde* : la calibration ne touche pas aux presets enregistrés (elle règle le son en cours, jamais SAVE). Mais le son affiché avant de commencer sera remplacé : enregistre-le (SAVE) s'il t'est cher. Pour une sauvegarde complète, le manuel (p. 31) décrit l'export SysEx (CONFIG 3.7 « Send All Presets » capturé par un logiciel comme SysEx Librarian ou MIDI-OX).],
  [*Réglages du patch que le MIDI ne règle pas* (CONFIG page 1, p. 29) : vérifie *1.4 LFO Range* sur PGM 1 (0,05 à 12 Hz) et note le type de *1.3 Glide Config* (PGM 14, 15 ou 16 allumé). Ils viennent du preset chargé, pas du site. Note aussi *VELOCITY* (PGM 12) et tout réglage de SETTINGS ou CONFIG que tu as changé ; ensuite, plus rien ne bouge entre les passes.],
  [*Carte son* : entrée 1 en *ligne* (bouton INST relâché s'il existe), *+48V* coupé, gain au minimum pour commencer. Si la carte a un bouton *DIRECT MONITOR*, coupe-le ; si elle a un potard *MIX* (INPUT / PLAYBACK), mets-le tout à *PLAYBACK*. Sinon la passe 2 renvoie le Messenger dans lui-même (larsen).],
  [*Audacity* : Édition › Préférences › Périphériques : enregistrement et lecture sur la carte Behringer, *1 canal (mono)*. Préférences › Qualité : *48 000 Hz*, *24 bits* (ou 32 bits flottant). Préférences › Enregistrement : coche « Lire les autres pistes pendant l'enregistrement » (il faut pour la passe 2). Décoche toute « détection de silence ».],
  [*Messenger* : *VOLUME* à midi, et il n'en bougera plus entre les passes (les niveaux se comparent d'une passe à l'autre).],
))

#part-title(3, "Passe 0 : contrôle à la main (5 min, sans enregistrer)")

Le site envoie les positions en MIDI 14 bits, supposées proportionnelles à l'angle du potard (7:00 = 0, 17:00 = 16 383). Si c'est vrai, « CUTOFF à 2:00 » sur une fiche donne le même son, que tu le règles à la main ou que le site l'envoie. La page « Brancher le Messenger » affiche ce que le Messenger émet quand tu tournes un potard : on s'en sert pour vérifier.

#steps((
  [Ouvre la page « Brancher le Messenger », section test, et vérifie que les messages reçus s'affichent.],
  [Pour chacun des potards du tableau, place-le *à l'œil* sur chaque position (7:00 = tout à gauche, 12:00 = index vers le haut, 17:00 = tout à droite ; sers-toi des repères imprimés autour du potard s'il y en a) et note la valeur affichée par la page.],
  [Écart de plus d'une demi-heure entre ce que tu vises et ce qu'affiche la page : la relation angle → MIDI n'est pas linéaire. Dis-le-moi : je corrigerai la conversion avant d'exploiter les passes.],
))

#v(1mm)
#{
  set text(size: 7.4pt)
  table(columns: (34mm,) + (1fr,) * 5, inset: 1.6mm, stroke: 0.5pt + grey.rule, align: center + horizon,
    fill: (column, row) => if row == 0 { ink } else { none },
    ..([POTARD], [7:00], [9:30], [12:00], [14:30], [17:00]).map(header => text(white, weight: "bold", header)),
    ..("CUTOFF", "RESONANCE", "AMP ATTACK", "LFO 1 RATE", "OSC 2 FREQ").map(name => (align(left, text(weight: "semibold", name)),) + ([],) * 5).flatten(),
  )
}

#part-title(4, "Passe 1 : le Messenger seul")

#steps((
  [*Niveau* : sur la page Fiches, carte « Calibrer ton Messenger », choisis *Passe 1*. Dans Audacity, clique « Démarrer la surveillance » (vu-mètre d'enregistrement). Lance la passe sur le site, regarde la première minute (bips et CUTOFF qui s'ouvre) : règle le gain de la carte pour des crêtes vers *−12 dBFS*. Puis « Arrêter » sur le site.],
  [*Rien dans EXT IN* pendant la passe 1 : sans câble, FB/EXT IN réinjecte le mixer, et c'est ce qu'on mesure. Dans Audacity, *nouveau projet* vide. Clique Enregistrer (R), attends 2 secondes, puis « Lancer » sur le site.],
  [Ne touche plus à rien pendant #duration(plan-one.duration). La carte affiche la mesure en cours. Les trois *bips aigus* du début (Do6, 0,1 s, une demi-seconde d'écart) sont le repère du temps 0 : ils doivent être dans l'enregistrement.],
  [À « Terminé », attends 2 secondes, arrête l'enregistrement. Regarde la forme d'onde : aucune crête ne doit toucher le haut (saturation). La résonance poussée au maximum (mesure `filter.resonance:self`, vers #clock(plan-one.measures.find(measure => measure.param == "filter.resonance:self").start)) est souvent le passage le plus fort. Saturé : baisse le gain de 6 dB et refais la passe.],
  [Fichier › Exporter › *FLAC* (24 bits), nommé `messenger-passe-1.flac`.],
))

#v(1mm)
#measure-table(plan-one, (
  "filter.cutoff": [fréquence de coupure (passe-bas 4 pôles, scie sur Do grave)],
  "filter.resonance": [hauteur du pic, perte du grave],
  "filter.resonance:self": [seuil et justesse de l'auto-oscillation (oscillateurs coupés)],
  "osc.wave1": [spectre de chaque forme d'onde de l'oscillateur 1],
  "osc.osc2_freq": [écart de hauteur de l'oscillateur 2 (plus serré autour de midi)],
  "aenv.a": [temps d'attaque], "aenv.d": [temps de decay (sustain à 0)], "aenv.r": [temps de release],
  "lfo1.rate": [vitesse du LFO 1 (vibrato lu sur l'oscillateur 2)],
  "perf.lfo2_rate": [vitesse du LFO 2 (molette à 50 %)],
  "perf.glide": [durée du glide sur une octave],
  "aenv.s": [niveau de sustain],
  "mixer.osc1": [loi du potard de niveau], "mixer.sub": [niveau du sub], "osc.sub_wave": [forme du sub],
  "mixer.noise": [niveau du bruit], "osc.wave2": [formes de l'oscillateur 2], "osc.tune": [plage de TUNE],
  "lfo1.depth": [profondeur du LFO 1 (vitesse fixe)],
  "perf.mod_wheel": [profondeur du LFO 2 selon la molette (en %)],
  "osc.oct1": [justesse des pieds 32', 16', 8', 4' (position = pied)],
  "osc.mod_amount:fm": [indice de FM 1 → 2 (bandes latérales)],
  "osc.mod_amount:fenv_osc2_freq": [écart de hauteur apporté par l'enveloppe de filtre (sustain au maximum)],
  "osc.sync": [spectre sans (0) et avec (1) SYNC 1→2],
  "lfo1.wave": [formes du LFO 1 : 0 triangle, 1 et 2 dents de scie, 3 carré],
  "env.a_loop": [période de l'enveloppe d'ampli en boucle (A = D)],
  "filter.cutoff:self": [coupure lue sur le filtre qui siffle seul (RESONANCE au maximum) : recoupe la passe 2],
  "mixer.osc1:drive": [saturation du filtre selon le niveau d'entrée],
  "mixer.all:drive": [saturation quand les trois sources poussent ensemble],
  "filter.fb_ext:feedback": [réinjection du mixer (rien dans EXT IN)],
), raw-positions: ("perf.mod_wheel", "osc.oct1", "osc.sync", "lfo1.wave"))

#v(2mm)
#tab-box("Combien de positions, et pourquoi c'est assez", {
  set text(size: theory-size.box-body)
  points((
    [*Les potards sont continus, mais leurs lois sont lisses* : une coupure ou une durée d'enveloppe suit une courbe sans cassure (exponentielle ou proche). On ajuste une courbe sur les points mesurés et on lit les positions intermédiaires dessus, en échelle logarithmique pour les fréquences et les temps. Neuf points suffisent pour une courbe lisse ; l'analyse le vérifie en ôtant un point à la fois et en regardant si la courbe le retrouve (écart visé : moins de 5 % sur un temps, moins d'un demi-ton sur une coupure).],
    [*Plus de points là où ça bouge vite* : 13 positions resserrées en début de course pour les enveloppes et le glide (de 7:00 à 10:00, une durée peut passer de quelques millisecondes à une demi-seconde), 13 positions resserrées autour de midi pour OSC 2 FREQ, 21 positions (toutes les demi-heures) pour la coupure, mesurée deux fois : sur le filtre qui siffle seul (passe 1) et sur le bruit (passe 2).],
    [*Un point trop loin de la courbe* (cassure, potard à loi en S) : je te dirai lesquels refaire avec des positions plus serrées, par une passe courte dédiée.],
  ))
})

#tab-box("Un seul type d'oscillateur pour le filtre ?", {
  set text(size: theory-size.box-body)
  points((
    [*À faible niveau, le filtre est linéaire* : sa courbe ne dépend pas de ce qui entre. Mesurée sur le bruit blanc (toutes les fréquences à la fois), elle vaut pour la scie, le carré, le sub ou le bruit. C'est pour ça que les quatre modes (LP4, LP2, BP, HP) sont mesurés en passe 2, sur le bruit, et pas en passe 1 sur une scie qui ne montrerait que ses harmoniques.],
    [*Ce qui dépend de la source, c'est le niveau* : un filtre en échelle sature quand on le pousse. La passe 1 mesure donc la saturation selon le niveau de l'oscillateur 1, les trois sources ensemble, et la réinjection FB/EXT IN.],
  ))
})

#part-title(5, "Passe 2 : le filtre par EXT IN")

Pourquoi une deuxième passe : sur la scie, on ne voit le filtre qu'aux harmoniques de la note. Un *bruit blanc* a toutes les fréquences au même niveau : ce qui sort du Messenger est directement la courbe du filtre (coupure, pente, résonance), mesurable à tous les réglages. Les oscillateurs sont coupés ; le bruit entre par EXT IN, dosé par FB/EXT IN (réglé à 11:00 par le site) ; une note tenue ouvre l'ampli.

#steps((
  [Branche la *sortie de la carte son* sur *EXT IN* du Messenger. Vérifie que le monitoring direct est coupé (voir Préparer, étape 5). Casque sur la carte, volume bas.],
  [Dans Audacity, nouveau projet. Générer › *Bruit* : type *Blanc*, amplitude *0,5*, durée *10 minutes*. Cette piste sera lue vers la carte son pendant l'enregistrement.],
  [Sur le site, choisis *Passe 2*. Clique Enregistrer dans Audacity (le bruit part et une nouvelle piste s'enregistre dessous), attends 2 secondes, puis « Lancer ».],
  [Pendant #duration(plan-two.duration), ne touche à rien. Les bips de repère sont joués par l'oscillateur 1 comme en passe 1.],
  [À « Terminé », arrête. Vérifie qu'il n'y a pas de saturation (passages les plus forts : résonance au maximum et `filter.fb_ext` à 17:00, qui sature volontairement l'entrée du filtre).],
  [*N'exporte que la piste enregistrée* : rends muette la piste de bruit (bouton Muet), puis Fichier › Exporter › FLAC, `messenger-passe-2.flac`.],
))

#v(1mm)
#measure-table(plan-two, (
  "ext.reference": [niveau du bruit, filtre ouvert : la référence de toutes les courbes],
  "ext.silence": [bruit de fond du Messenger (FB/EXT IN fermé)],
  "filter.cutoff:lp4": [coupure, pente 24 dB par octave, par demi-heure],
  "filter.cutoff:lp2": [coupure et pente du passe-bas 2 pôles],
  "filter.cutoff:bp": [centre et largeur du passe-bande],
  "filter.cutoff:hp": [coupure du passe-haut],
  "filter.resonance:lp4": [pic de résonance, perte du grave],
  "filter.resonance:lp4+bass": [effet de RES BASS (grave gardé)],
  "filter.resonance:lp2": [résonance en passe-bas 2 pôles],
  "filter.resonance:bp": [résonance en passe-bande],
  "filter.resonance:hp": [résonance en passe-haut],
  "filter.kb_tracking": [déplacement de la coupure par octave jouée (position = note MIDI)],
  "filter.eg_amount": [ouverture apportée par l'enveloppe (sustain au maximum)],
  "fenv.a": [attaque de l'enveloppe de filtre], "fenv.d": [decay de l'enveloppe de filtre], "fenv.r": [release de l'enveloppe de filtre],
  "filter.fb_ext": [gain et saturation de l'entrée du filtre],
  "fenv.s": [niveau de sustain de l'enveloppe de filtre (coupure tenue)],
  "filter.osc2_cutoff": [modulation de la coupure par l'oscillateur 2 (bandes autour du bruit filtré)],
  "lfo1.depth:cutoff": [amplitude du balayage de la coupure par le LFO 1],
), raw-positions: ("filter.kb_tracking",))

#v(2mm)
#tab-box("Pas mesuré, et pourquoi", {
  set text(size: theory-size.box-body)
  points((
    [*L'enveloppe de filtre est dans la passe 2*, pas dans la passe 1 : sur une scie, on ne verrait la coupure bouger qu'aux harmoniques de la note ; sur le bruit, on la suit en continu.],
    [*Vélocité* (A VEL, F VEL) : le site envoie toutes les notes à la même force ; une mesure de la vélocité demanderait des notes de forces différentes, à ajouter plus tard si une fiche en dépend.],
    [*Interrupteurs sans courbe* (KB RESET, LFO SYNC, MULTI TRIG, boucle de l'enveloppe de filtre, autres destinations du LFO 2, KB OCTAVE) : ils changent un comportement, pas une valeur à convertir ; ils se vérifient à l'oreille.],
    [*SETTINGS et CONFIG* (Glide Config, LFO Range, séquenceur, arpégiateur) : aucun CC pour les régler, donc hors du pilotage par MIDI.],
  ))
})

#part-title(6, "Envoyer les fichiers")

#grid(columns: (1fr, 1fr), column-gutter: 4mm,
  tab-box("À m'envoyer", {
    set text(size: theory-size.box-body)
    points((
      [`messenger-passe-1.flac` et `messenger-passe-2.flac` (FLAC 24 bits, 48 kHz, mono ; environ 60 et 35 Mo).],
      [Le tableau de la passe 0, rempli (une photo suffit).],
      [Le modèle exact de ta carte Behringer et ce que tu as noté des SETTINGS (Préparer, étape 4).],
      [Tout incident : une coupure, un potard touché, une notification de l'ordinateur pendant une passe, avec l'heure affichée sur la carte du site.],
    ))
  }),
  tab-box("Ce que j'en ferai", {
    set text(size: theory-size.box-body)
    points((
      [Découpe automatique avec les plans `messenger-plan-1.json` et `-2.json` (même dossier que ce document) : la version du plan est vérifiée.],
      [Une mesure par position : coupure (spectre du bruit filtré), temps d'enveloppe (10 % à 90 % de la montée, temps de chute à −60 dB), vitesse des LFO, hauteurs, niveaux.],
      [Des tables `position, valeur, unité` dans `knowledge/calibration/`, puis les conversions du moteur du site (`lib/sheet-sound.ts`) remplacées par ces mesures.],
      [Enfin, nouveau calage des fiches avec `scripts/fit.py` sur le moteur calibré : les écarts entre le site et ton synthé devraient fondre.],
    ))
  }),
)

#part-title(7, "Dépannage")

#{
  set text(size: 7.4pt)
  table(columns: (52mm, 1fr), inset: 1.8mm, stroke: 0.5pt + grey.rule,
    fill: (column, row) => if row == 0 { ink } else { none },
    text(white, weight: "bold", "SYMPTÔME"), text(white, weight: "bold", "QUE FAIRE"),
    [Le site ne trouve pas le Messenger], [Chrome seulement, page rechargée après le branchement ; refais l'étape MIDI (CONFIG 3.4) et le test de « Brancher le Messenger ».],
    [Rien ne s'entend, ou une autre note], [Canal du site différent de SETTINGS 15 : la page de test l'affiche. VOLUME du Messenger, entrée de la carte, piste armée dans Audacity.],
    [Sifflement ou grondement qui monte (passe 2)], [Larsen : monitoring direct de la carte encore actif, ou bruit envoyé aussi vers le casque branché sur le Messenger. Coupe tout, vérifie le potard MIX à PLAYBACK.],
    [Pas de son en passe 2], [Câble sur EXT IN et pas sur une autre prise (CV, EXP) ; piste de bruit non muette pendant l'enregistrement (elle doit être lue) ; lecture d'Audacity bien sur la carte Behringer.],
    [Saturation (crêtes au plafond)], [Baisse le gain de la carte de 6 dB et refais la passe entière : un passage saturé fausse la mesure du filtre et de la résonance.],
    [L'ordinateur s'est mis en veille ou l'onglet est passé en arrière-plan], [Le minutage est faux à partir de là : refais la passe.],
    [Le son a changé tout seul en cours de route], [Synthé pas assez chaud : laisse-le 10 minutes de plus et refais la passe.],
  )
}

#v(2mm)
#tab-box("À retenir", { set text(size: theory-size.box-body); points((
  [*Une passe = un enregistrement d'une traite*, bips de repère compris, sans toucher au synthé.],
  [*Même VOLUME, même gain, mêmes SETTINGS* pour les deux passes ; synthé chaud.],
  [*Passe 2 : monitoring direct coupé* et piste de bruit rendue muette à l'export.],
)) })

#v(2mm)
#text(size: theory-size.sources, fill: grey.secondary)[
  Sources : Moog Music, _Messenger User Manual_ (dossier `manuals/` du dépôt) : chauffe p. 4 ; prises AUDIO OUT et EXT IN p. 12 ; commande FB/EXT IN p. 16 ; Glide Config et LFO Range p. 29 ; CONFIG 3.4 à 3.7 p. 30 ; export SysEx p. 31 ; tableau des CC p. 35 à 37. Méthode et plans : `knowledge/calibration/README.md`, `site/src/lib/calibration.ts` (version #plan-one.version du plan). Plage du LFO en réglage 1.4 PGM 1 (0,05 à 12 Hz) d'après le manuel p. 29, à confirmer par la mesure.
]
