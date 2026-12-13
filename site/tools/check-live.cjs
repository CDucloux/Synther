// Contrôle « réglage en direct » (règle de l'utilisateur : pendant la lecture, tout réglage changé doit
// s'entendre, tout de suite ou à la note suivante). Pour chaque carte qui joue un son dans les leçons et
// chaque réglage (segment, potard, curseur, bascule, préréglage), on compare deux lectures : l'une sans rien
// toucher, l'autre où le réglage change au bout de CHANGE_AT ms.
// Deux critères, il suffit d'un :
//   - ordres au moteur : après le changement, le moteur reçoit des ordres qu'une lecture sans changement ne
//     reçoit pas (messages aux voix, valeurs posées sur les paramètres audio, nouveaux nœuds). C'est le bug
//     déjà rencontré : un effet Svelte qui ne repart pas, donc plus aucun ordre nouveau ;
//   - spectre : après recalage des deux lectures dans le temps, le spectre s'écarte nettement plus que
//     entre deux lectures sans changement (utile quand la carte tire des valeurs au hasard).
// Un réglage qui ne passe aucun des deux est signalé ; code de sortie 1 s'il y en a.
//
// Usage (site compilé, `npx astro preview --port 4321` lancé) :
//   node tools/check-live.cjs                 toutes les leçons
//   node tools/check-live.cjs wobble patch    seulement ces leçons
// Exception voulue (élément qui ne règle pas le son : ouvrir un volet, une façade) : attribut
// `data-live="off"` sur l'élément, avec un commentaire qui dit pourquoi.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.SITE_URL || 'http://localhost:4321/synther';
const LANG = 'fr';
/** Durée de chaque lecture (ms) et moment du changement de réglage. */
const LENGTH = 3600;
const CHANGE_AT = 900;
/** Fenêtre après le changement où l'on cherche des ordres nouveaux au moteur (ms). */
const ORDERS_WINDOW = 1800;
/** Écart de spectre minimal (dB moyens) pour dire qu'un réglage s'entend, au-delà du bruit de la mesure. */
const MIN_CHANGE = 3;

// Dans la page : écoute de tout ce qui part vers les haut-parleurs, et journal des ordres au moteur.
function instrument() {
  const log = (window.__orders = []);
  const round = (value) => (typeof value === 'number' && Number.isFinite(value) ? Number(value.toPrecision(3)) : value);
  const note = (key) => log.push({ time: performance.now(), key });
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (destination, ...rest) {
    if (destination instanceof AudioDestinationNode) {
      const ctx = this.context;
      if (!ctx.__tap) {
        ctx.__tap = ctx.createAnalyser();
        ctx.__tap.fftSize = 4096;
        ctx.__tap.smoothingTimeConstant = 0;
        (window.__taps = window.__taps || []).push(ctx.__tap);
      }
      connect.call(this, ctx.__tap);
    }
    return connect.call(this, destination, ...rest);
  };
  const post = MessagePort.prototype.postMessage;
  MessagePort.prototype.postMessage = function (message, ...rest) {
    if (message && typeof message === 'object' && !ArrayBuffer.isView(message.table)) {
      note(`message ${JSON.stringify(message, (key, value) => round(value))}`);
    }
    return post.call(this, message, ...rest);
  };
  for (const method of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
    const original = AudioParam.prototype[method];
    AudioParam.prototype[method] = function (value, ...rest) {
      note(`${method} ${round(value)}`);
      return original.call(this, value, ...rest);
    };
  }
  const curve = AudioParam.prototype.setValueCurveAtTime;
  AudioParam.prototype.setValueCurveAtTime = function (values, ...rest) {
    note(`curve ${round(values[0])} ${round(values[values.length - 1])}`);
    return curve.call(this, values, ...rest);
  };
  const value = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
  Object.defineProperty(AudioParam.prototype, 'value', {
    get() {
      return value.get.call(this);
    },
    set(next) {
      note(`value ${round(next)}`);
      value.set.call(this, next);
    },
  });
  for (const name of Object.getOwnPropertyNames(BaseAudioContext.prototype)) {
    if (!name.startsWith('create')) continue;
    const original = BaseAudioContext.prototype[name];
    BaseAudioContext.prototype[name] = function (...args) {
      note(name);
      return original.apply(this, args);
    };
  }
}

// Une lecture : clique sur lecture, change le réglage marqué au bout de `at` ms si `kind` est donné, et
// rend le spectre toutes les 40 ms (24 bandes de 40 Hz à 12 kHz, dB) et les ordres au moteur.
async function record(page, at, kind) {
  return page.evaluate(
    async ({ length, at, kind }) => {
      const sleep = (wait) => new Promise((resolve) => setTimeout(resolve, wait));
      const frames = [];
      window.__orders.length = 0;
      document.querySelector('[data-check="play"]').click();
      const start = performance.now();
      let changed = !kind;
      while (performance.now() - start < length) {
        const now = performance.now() - start;
        if (!changed && now >= at) {
          changed = true;
          const target = document.querySelector('[data-check="target"]');
          if (kind === 'range' || kind === 'range-other') {
            // Vers l'extrémité la plus lointaine ; « range-other » : vers l'autre.
            const min = Number(target.min || 0);
            const max = Number(target.max || 100);
            const far = Number(target.value) > (min + max) / 2 ? min : max;
            target.value = String(kind === 'range' ? far : far === min ? max : min);
            target.dispatchEvent(new Event('input', { bubbles: true }));
            target.dispatchEvent(new Event('change', { bubbles: true }));
          } else target.click();
        }
        const bands = new Array(24).fill(0);
        for (const tap of window.__taps || []) {
          const data = new Float32Array(tap.frequencyBinCount);
          tap.getFloatFrequencyData(data);
          const binHz = tap.context.sampleRate / tap.fftSize;
          for (let band = 0; band < 24; band++) {
            const low = 40 * Math.pow(300, band / 24);
            const high = 40 * Math.pow(300, (band + 1) / 24);
            for (let bin = Math.floor(low / binHz); bin <= Math.ceil(high / binHz) && bin < data.length; bin++) {
              bands[band] += Math.pow(10, Math.max(data[bin], -140) / 10);
            }
          }
        }
        frames.push({ time: now, bands: bands.map((power) => Math.max(-100, 10 * Math.log10(power + 1e-14))) });
        await sleep(40);
      }
      const orders = window.__orders.map((order) => ({ time: order.time - start, key: order.key }));
      return { frames, orders };
    },
    { length: LENGTH, at, kind },
  );
}

/** Écart moyen (dB) entre deux lectures de `from` à `to` ms, la seconde décalée de `lag` ms. */
function gap(first, second, from, to, lag) {
  let sum = 0;
  let count = 0;
  for (const frame of first) {
    if (frame.time < from || frame.time > to) continue;
    const time = frame.time + lag;
    const other = second.reduce((best, candidate) => (Math.abs(candidate.time - time) < Math.abs(best.time - time) ? candidate : best));
    if (Math.abs(other.time - time) > 30) continue;
    sum += frame.bands.reduce((total, value, band) => total + Math.abs(value - other.bands[band]), 0) / 24;
    count++;
  }
  return count ? sum / count : Infinity;
}

/** Écart après le changement, une fois les deux lectures recalées sur leur début (décalage de ±300 ms). */
function aligned(changed, reference, at = CHANGE_AT) {
  let lag = 0;
  let best = Infinity;
  for (let shift = -300; shift <= 300; shift += 20) {
    const value = gap(changed, reference, 100, Math.max(at - 20, 200), shift);
    if (value < best) [best, lag] = [value, shift];
  }
  return gap(changed, reference, at + 300, LENGTH - 350, lag);
}

/** Ordres reçus par le moteur dans la fenêtre qui suit le changement et absents de la lecture de référence. */
function newOrders(changed, reference, at) {
  const known = new Set(reference.orders.map((order) => order.key));
  return changed.orders.filter((order) => order.time >= at && order.time <= at + ORDERS_WINDOW && !known.has(order.key));
}

/** Moment du changement : CHANGE_AT, ou plus tôt si le son (joué une fois) se tait avant ; null s'il est trop court. */
function changeMoment(reference) {
  const sounding = reference.frames.filter((frame) => Math.max(...frame.bands) > -70);
  if (!sounding.length) return null;
  const at = Math.min(CHANGE_AT, sounding[sounding.length - 1].time - 500);
  return at >= 150 ? at : null;
}

const loud = (frames) => frames.some((frame) => Math.max(...frame.bands) > -70);

async function playing(play) {
  return /arr|stop/i.test((await play.getAttribute('aria-label')) || '');
}

async function stop(page, play) {
  if (await playing(play)) await play.click();
  await page.waitForTimeout(400);
}

async function controlsOf(card) {
  const list = [];
  const off = async (element) => (await element.getAttribute('data-live')) === 'off';
  const groups = card.locator('.seg');
  for (let index = 0; index < (await groups.count()); index++) {
    const group = groups.nth(index);
    if (await off(group)) continue;
    const items = group.locator('.seg__item');
    for (let item = 0; item < (await items.count()); item++) {
      const button = items.nth(item);
      if ((await button.getAttribute('aria-pressed')) === 'true' || (await off(button))) continue;
      list.push({ kind: 'button', locator: button, name: `segment « ${(await button.innerText()).trim()} »` });
    }
  }
  for (const selector of ['.knob__input', '.slider__input']) {
    const inputs = card.locator(selector);
    for (let index = 0; index < (await inputs.count()); index++) {
      const input = inputs.nth(index);
      if (await off(input)) continue;
      const id = await input.getAttribute('id');
      const label = id ? await card.locator(`label[for="${id}"]`).first().innerText().catch(() => '') : '';
      list.push({ kind: 'range', locator: input, name: `réglage « ${label || (await input.getAttribute('aria-label')) || selector} »` });
    }
  }
  for (const selector of ['.toggle-pill', '.preset-chip']) {
    const buttons = card.locator(selector);
    for (let index = 0; index < (await buttons.count()); index++) {
      const button = buttons.nth(index);
      if (await off(button)) continue;
      if (selector === '.preset-chip' && (await button.getAttribute('aria-pressed')) === 'true') continue;
      const name = (await button.innerText()).trim() || (await button.getAttribute('aria-label'));
      list.push({ kind: 'button', locator: button, name: `${selector === '.toggle-pill' ? 'bascule' : 'préréglage'} « ${name} »` });
    }
  }
  return list;
}

async function checkLesson(browser, slug, problems, unjudged) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
  await page.addInitScript(instrument);
  await page.goto(`${BASE}/${LANG}/lesson/${slug}/`);
  const cards = page.locator('.data-card:has(.play)');
  for (let index = 0; index < (await cards.count()); index++) {
    const card = cards.nth(index);
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    const title = (await card.locator('.data-card__title').first().innerText().catch(() => '')).trim() || `carte ${index + 1}`;
    const controls = await controlsOf(card);
    if (!controls.length) continue;
    const play = card.locator('.play').first();
    await page.evaluate(() => document.querySelectorAll('[data-check]').forEach((element) => element.removeAttribute('data-check')));
    await play.evaluate((element) => element.setAttribute('data-check', 'play'));
    await stop(page, play);
    const baseline = async () => {
      const run = await record(page);
      await stop(page, play);
      return run;
    };
    let reference = await baseline();
    const again = await baseline();
    if (!loud(reference.frames)) {
      console.log(`  ${slug} · ${title} : pas de son mesuré, carte ignorée`);
      continue;
    }
    const floor = aligned(again.frames, reference.frames);
    for (const control of controls) {
      if (!(await control.locator.count()) || (await control.locator.isDisabled())) continue;
      if (control.kind === 'button' && (await control.locator.getAttribute('aria-pressed')) === 'true') continue;
      const at = changeMoment(reference);
      if (at === null) {
        // Le son de la carte est trop court dans l'état actuel : on le relance sans juger ce réglage.
        console.log(`  ??? ${slug} · ${title} · ${control.name} : son trop court pour changer un réglage pendant la lecture, non jugé`);
        unjudged.push(`${slug} · ${title} · ${control.name}`);
        reference = await baseline();
        continue;
      }
      const attempts = control.kind === 'range' ? ['range', 'range-other'] : [control.kind];
      let verdict = null;
      for (const kind of attempts) {
        if (verdict?.ok) break;
        if (verdict) reference = await baseline();
        // Ce qu'il faudra remettre ensuite : valeur du curseur, ou bouton choisi avant dans le même groupe.
        const restore = await control.locator.evaluate((element) => {
          if (element.type === 'range') return { value: element.value };
          const group = element.closest('.seg, .presets');
          const pressed = group ? group.querySelector('[aria-pressed="true"]') : null;
          if (pressed) pressed.setAttribute('data-check-restore', '');
          return { toggle: !group || !pressed };
        }).then((saved) => async () => {
          if (!(await control.locator.count())) return;
          if (saved.value !== undefined) {
            await control.locator.evaluate((element, value) => {
              element.value = value;
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));
            }, saved.value);
          } else if (saved.toggle) await control.locator.click();
          else {
            const before = page.locator('[data-check-restore]');
            if (await before.count()) {
              await before.click();
              await before.evaluate((element) => element.removeAttribute('data-check-restore'));
            }
          }
          await page.waitForTimeout(200);
        });
        await control.locator.evaluate((element) => element.setAttribute('data-check', 'target'));
        const changed = await record(page, at, kind);
        await stop(page, play);
        await control.locator.evaluate((element) => element.removeAttribute('data-check'));
        await restore();
        const orders = newOrders(changed, reference, at).length;
        const moved = aligned(changed.frames, reference.frames, at);
        const heard = moved > Math.max(MIN_CHANGE, 2.5 * floor);
        verdict = { ok: orders > 0 || heard, text: `${orders} ordre(s) nouveau(x), spectre ${moved.toFixed(1)} dB (bruit ${floor.toFixed(1)})` };
      }
      console.log(`  ${verdict.ok ? 'ok ' : 'NON'} ${slug} · ${title} · ${control.name} : ${verdict.text}`);
      if (!verdict.ok) problems.push(`${slug} · ${title} · ${control.name}`);
      reference = await baseline();
    }
  }
  await page.close();
}

(async () => {
  const dist = path.join(__dirname, '..', 'dist', LANG, 'lesson');
  const slugs = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dist).sort();
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const problems = [];
  const unjudged = [];
  for (const slug of slugs) await checkLesson(browser, slug, problems, unjudged);
  await browser.close();
  if (unjudged.length) console.log(`\n${unjudged.length} réglage(s) non jugé(s) (son trop court) : à essayer à la main.`);
  if (problems.length) {
    console.log(`\n${problems.length} réglage(s) sans effet pendant la lecture :`);
    for (const problem of problems) console.log(`  - ${problem}`);
    process.exit(1);
  }
  console.log('\nTous les réglages agissent pendant la lecture.');
})();
