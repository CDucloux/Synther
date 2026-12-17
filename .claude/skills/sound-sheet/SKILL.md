---
name: sound-sheet
description: Créer une fiche son Synther (PDF Typst A4 : page 1 réglages, page 2 anatomie du son) pour reproduire un son de synthé sur le Moog Messenger ou le Korg minilogue XD, à partir d'un titre + artiste, d'une description ou d'une référence. Utiliser dès que l'utilisateur demande « fais-moi la fiche de… », « comment faire le son de… », « reproduire le lead/la basse de… ».
---

# Créer une fiche son

## 0. Entrée attendue

Au minimum **titre + artiste**. Utile en plus : quel son dans le morceau (« lead de l'intro, 0:15 »), quelques mots de description, l'instrument cible souhaité.
**Extrait audio fourni** (WAV, MP3…) : le lancer dans `scripts/analyze.py` (extrait de 4 à 10 s où la partie est la plus exposée, `--piste bass` ou `other` si elle est dans un mix) avant de choisir les réglages, et lire `knowledge/analyse-audio.md` (précision, limites). Les mesures tranchent entre hypothèses (pôles, forme d'onde, désaccord, attaque, glide, notes d'une séquence) ; les citer dans `traceability` (« Mesuré sur l'enregistrement : … ») avec leurs limites. Une mesure confirme une source, elle ne la remplace pas. Timbre : comparer le profil d'harmoniques (h1 à h14 en dB sous h1, sur des notes tenues) de l'original et du rendu de la fiche par le moteur du site ; paires plus fortes que les impaires = oscillateur à l'octave, fondamentale plus faible que h2 = passe-bande ou passe-haut (impossible avec une scie dans un passe-bas), spectre identique à l'attaque et pendant la note = pas d'EG AMOUNT (Narcotic). Puis, fiche Messenger avec grille : caler les potards avec `scripts/fit.py` sur l'extrait (partie seule), ne lire que son résumé, garder ses changements dans la fiche et citer l'écart obtenu dans `traceability`.
Si l'utilisateur ne précise pas **quel son** du morceau et qu'il y en a plusieurs évidents, demander ; sinon prendre le plus emblématique et le dire.

## 1. Lire la base de connaissances

- `knowledge/retours.md` (leçons des essais précédents), **toujours**.
- `knowledge/recherche-sources.md` (hiérarchie des sources, requêtes obligatoires, techniques de lecture), **toujours**.
- **Blueprints de la famille** (sourcés, calés sur les essais) : basse `knowledge/synthesis/08-basses.md`, lead `09-leads.md`, séquence ou arpège `10-sequences-arpeges.md`, sweep ou effet `11-sweeps-mouvement.md`, nappe, cordes, cuivres ou keys `12-nappes-cordes-cuivres.md`, piano ou piano électrique `13-pianos.md`, orgue `14-orgues.md`. Partir du blueprint le plus proche, puis appliquer ce que disent les sources du morceau.
- `knowledge/archetypes.md` → mémoire rapide des familles.
- `knowledge/machines/messenger.md` ou `knowledge/machines/minilogue-xd.md` → contrôles et clés YAML.
- Selon le cas : `knowledge/synthes-historiques.md`, `knowledge/synthesis/*.md`.

## 2. Rechercher (WebSearch, mode standard ; plusieurs requêtes dans le même tour)

Requêtes types :
- `"<morceau>" <artiste> synth sound gear` · `"<morceau>" synth patch settings`
- `<artiste> interview synthesizer <album>` · `"<morceau>" how to make the sound tutorial`
- **Sources de qualité d'abord (choix de l'utilisateur)** : faire les requêtes obligatoires de `knowledge/recherche-sources.md` (**Anthony Marinelli**, **Imaginando**, interviews, recherche YouTube) avant de regarder les forums. Lecture de YouTube, des projets Ableton, des pages refusées : même fichier.
- Autres sites : gearspace, reddit r/synthesizers & r/synthrecipes, equipboard, syntorial (preset recipes), soundonsound, musicradar, muzines (archives), forum.moogmusic.com.

Retenir : **synthé d'origine**, forme d'onde, filtre, enveloppe, effets, glide, techniques de jeu. Noter chaque URL utile.
**Séquence ou ostinato** (bloc `sequence`, Messenger ou minilogue XD) : relever les notes sur une transcription réelle, jamais de mémoire.
- Prendre la piste qui joue la partie de synthé, pas la basse (leçon Supernature : la tablature basse donnait un autre motif). Songsterr refuse tout accès automatisé (ne jamais appeler son API ni contourner le refus) : demander à l'utilisateur d'ouvrir le morceau et d'envoyer une capture de la piste qui transcrit le synthé (souvent « Rhythm Guitar » ou « Keys ») et de la basse pour comparer.
- Repérer la mesure où la partie entre, le tempo, la durée de chaque accord (→ `transpose`).
- Messenger monophonique : accord → une note (celle du dessus) ; à écrire dans `traceability`. minilogue XD : grille plus longue que 16 pas (lead joué à la main) → `hand: true` (64 pas au plus, encadré « Au clavier ») ; accord gardé tel quel (`G3+Bb3+D4`, 4 notes au plus), mais 16 pas seulement et pas de transposition au clavier : une mesure type dans la grille, la suite d'accords dans `playing` (ARP/LATCH ou un programme par accord). Tablature « AI Generated » : le signaler, confiance 2 au plus.

Ne jamais citer une source qu'on n'a pas réellement trouvée ; ne jamais présenter une hypothèse comme un fait documenté.

## 3. Choisir la machine

Règles dans `knowledge/synthes-historiques.md` (« Choisir la machine ») :
- accords, nappes, son qui dépend d'un chorus, d'un delay ou d'une reverb, FM type DX → **minilogue XD** (`synth: minilogue-xd`) ;
- basse, lead mono, acid, glide, gros son Moog → **Messenger** (`synth: messenger`).
Dire à l'utilisateur pourquoi cette machine, et les compromis.

## 4. Fixer l'indice de confiance

| `confidence` | Sens | Critère |
|---|---|---|
| 3 : DOCUMENTÉ | réglages ou patch publiés par une source fiable (manuel, interview, patch sheet) | sources explicites sur le patch |
| 2 : DÉDUIT | synthé et nature du son connus, réglages reconstitués | sources sur le matériel / le caractère |
| 1 : APPROXIMATION | style, époque, genre seulement | rien de spécifique trouvé |

## 5. Écrire le YAML

Fichier `sounds/<machine>/<slug>.yaml` (slug en kebab-case ASCII, ex. `closer-bass`) ; le PDF est nommé automatiquement `[Artiste] Morceau (Rôle).pdf`. Schéma complet : `schema-messenger.md` ou `schema-minilogue-xd.md` (même dossier).
Règles :
- Ne mettre dans `params` **que les contrôles qui diffèrent de la valeur neutre** (ils s'affichent en noir, le reste en gris). Mais si un contrôle est important pour le son même à sa valeur neutre (ex. `res_bass: false` voulu), l'écrire quand même pour qu'il ressorte.
- Messenger : positions en heures (7-17, décimales 0.25 / 0.5). minilogue XD : valeurs écran du manuel (0-1023, cents, %).
- **Basse sur le Messenger** : partir du blueprint le plus proche de `knowledge/synthesis/08-basses.md` (B1 à B7, KB TRACKING ON par défaut, deux familles d'ampli, FB / EXT IN pour le gras), puis suivre `knowledge/machines/messenger.md`, « Régler le filtre d'une basse » : basse ronde : CUTOFF ≈ 1:00-2:00 et EG AMOUNT +10 à +30 % ; **basse pincée, séquencée ou qui claque (le plus fréquent) : EG AMOUNT +50 à +80 % et CUTOFF 11:30-12:30** (un EG AMOUNT timide donne une basse plate) ; écrire le % dans `steps`, RES BASS : **OFF par définition pour un son d'époque** (années 70 et 80 : compensation moderne du Messenger ; années 90 et après, selon le critère) ; sinon selon le critère (basse + RESONANCE ≥ 9:30 + passe-bas ; OFF pour acid, lead, arpège).
- **Séquence** : la grille = les notes que la machine joue, rien d'autre. Un écho qui double les notes (I Feel Love) ne s'écrit pas en notes : `sequence.echo` (retard en pas ; le site le joue à droite, direct à gauche) et une puce dans `playing`. Une tablature fournie par l'utilisateur prime sur les autres sources (la citer : « tablature fournie par l'utilisateur »). Relever la partie que l'utilisateur désigne (l'intro légendaire, pas forcément le couplet). **Rythme** : une tablature en notes régulières, sans silences ni anticipations, est souvent simplifiée (Narcotic : croches au lieu de doubles croches piquées) ; si aucune transcription ne donne un rythme précis, le dire à l'utilisateur et lui demander sa tablature avant de livrer.
- **Octave réelle** : calculer la hauteur qui sort (Messenger en 8' : premier Do du clavier = Do4, 261 Hz ; 16' = une octave plus bas, 32' = deux) et la comparer au morceau : une basse sonne d'ordinaire entre Mi1 (41 Hz) et Do3 (131 Hz).
- **Timbre qui claque** (pop, slap, pluck) : il faut des harmoniques à faire claquer, donc scie ou carré, jamais deux triangles ; le filtre bas, EG AMOUNT fort et DECAY très court font le « pop ».
- Textes en français, noms de contrôles en ANGLAIS et en gras via `*CONTROL*` (markup Typst).
- Dans les textes : pas de `#`, `$`, `@`, `<`, `_` nus (markup Typst) ; mettre entre guillemets YAML toute chaîne contenant `:`.
- `steps` : 5-7 étapes, du patch init au son final, dans l'ordre du panneau. `tweaks` : 3-4 ajustements « symptôme → geste ». `playing` : 2-3 conseils.
- `analysis` (page 2, « Anatomie du son ») : 4 encadrés `{title, text}` dans l'ordre oscillateurs, filtre, enveloppes, puis mouvement / espace / jeu. Expliquer **pourquoi** chaque réglage produit le son (harmoniques de l'onde, pente du filtre, forme des enveloppes, rôle des effets), 3-5 lignes chacun, titre accrocheur (« Le filtre : la résonance qui chante »). Les courbes ADSR sont dessinées automatiquement d'après `params`.
- `traceability` : 2-4 puces « Documenté [n] : … », « Hypothèse [n] : … », « Reconstitué : … ». Les [n] renvoient à l'ordre de `sources`.
- `sources` : entrées structurées `{title, site, date, url, note}` (voir schéma). `url` = URL complète et vérifiée (cliquable, affichée abrégée) ; si on ne la retrouve pas, l'omettre et le dire dans `note`. Numérotées [1], [2]… en page 2.
- Renvois et notes dans les textes : `[n]` → exposant cliquable vers la source n ; `^[...]` → note de bas de page (définir un terme technique, préciser une nuance) ; `[texte](https://…)` → lien intégré. Utiliser les renvois dans `analysis` dès qu'une affirmation vient d'une source.

## 6. Compiler et vérifier

```bash
scripts/build.py check sounds/<machine>/<slug>.yaml     # valider d'abord (rapide)
scripts/build.py sounds/<machine>/<slug>.yaml           # compiler + mettre à jour le README
```
- La validation (`scripts/synther/validate.py`, schéma `template/schema/<machine>.yaml`) liste toutes les erreurs d'un coup : clé inconnue ou manquante, valeur hors plage, option invalide, type d'effet inconnu, source mal formée, renvoi [n] sans source, tiret interdit. Corriger d'après les messages.
- Le script exige **2 pages** (fiche + anatomie du son) : s'il en trouve 3, la page 1 déborde → raccourcir les textes.
- **Vérifier le rendu visuellement** : `pdftoppm -r 100 -png sheets/<machine>/<slug>.pdf <scratchpad>/x` puis lire l'image. Contrôler : pas de chevauchement, valeurs lisibles, index des potards cohérents avec le texte.

## 7. Livrer

- Commit sur `main` puis `git push origin main` (pas de branche, pas de PR). Commit du YAML, du PDF **et du README.md** (son tableau est régénéré par `scripts/build.py`) (les PDF sont versionnés pour être consultables depuis le téléphone).
- Répondre à l'utilisateur : machine choisie, niveau de confiance et pourquoi, sources (dont ce qu'ont donné Marinelli, Imaginando et les interviews, même si rien), compromis éventuels (effets absents, polyphonie), et l'inviter à faire un retour après essai (→ skill `adjust-sheet`). Pas de tiret quadratin dans les textes.
