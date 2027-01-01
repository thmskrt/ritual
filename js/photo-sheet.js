import { ICON, closeSheet, h, num, openSheet, parseNum, play, sureButton, toast } from './ui.js';
import { app, changed } from './state.js';
import { eat, kcalOf, proteinOf } from './foods.js';
import { newId } from './store.js';
import { shrink } from './cutout.js';
import { estimate, explain, forgetKey, hasKey, saveKey } from './food-ai.js';
import { celebrate, todayScore } from './today.js';
import { feedback } from './sound.js';

// ── A plate, estimated from a photo ───────────────────────────────────────

const clock = () => new Date().toTimeString().slice(0, 5);

// The button that starts it. after() runs once something was entered.
export function photoButton(get, key, after) {
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  file.addEventListener('change', () => {
    const f = file.files[0];
    file.value = '';
    if (f) photoSheet(get, key, f, after);
  });
  const button = h('button.big-btn.is-quiet.is-photo-btn', { onclick: () => (hasKey() ? file.click() : keySheet()) }, h('span.btn-camera', { html: ICON.camera }), 'Foto schätzen lassen');
  return [button, file];
}

const base64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

function photoSheet(get, key, file, after) {
  const stop = new AbortController();
  const d = openSheet({
    title: 'Foto',
    cls: '.is-high',
    build(body) {
      const url = URL.createObjectURL(file);
      const frame = h('div.pic-frame.is-plate', h('img.is-photo', { src: url, alt: 'Dein Essen' }));
      const say = h('p.note', { role: 'status' });
      const protein = h('b');
      const kcal = h('b');
      const facts = h('div.facts', { hidden: true }, h('div.is-pink', protein, h('span', 'g Protein')), h('div.is-amber', kcal, h('span', 'kcal')));
      const list = h('div.rows.is-plate-list');
      const go = h('button.big-btn', { hidden: true }, 'Gegessen');
      const again = h('button.big-btn.is-quiet', { hidden: true, onclick: () => run() }, 'Noch einmal');
      const other = h('button.text-btn', { hidden: true, onclick: () => keySheet() }, 'Schlüssel ändern');
      let rows = [];

      const paint = () => {
        const good = rows.filter((r) => r.q > 0);
        protein.textContent = num(Math.round(good.reduce((s, r) => s + proteinOf(r.food, r.q), 0)));
        kcal.textContent = num(good.reduce((s, r) => s + kcalOf(r.food, r.q), 0));
        go.disabled = !good.length;
      };
      const row = (food) => {
        const r = { food, q: food.portion };
        const sub = h('small');
        const input = h('input', { type: 'text', inputMode: 'decimal', value: num(food.portion), 'aria-label': `Menge ${food.name}`, autocomplete: 'off' });
        const show = () => { sub.textContent = r.q > 0 ? `${num(proteinOf(food, r.q), 0)}\u00a0g Protein · ${num(kcalOf(food, r.q))}\u00a0kcal` : 'Menge fehlt'; };
        input.addEventListener('focus', () => setTimeout(() => input.select(), 0));
        input.addEventListener('input', () => { r.q = Math.min(parseNum(input.value) || 0, 5000); show(); paint(); });
        r.el = h('div.row', h('span.row-text', h('b', food.name), sub), h('label.grams', input, h('span', food.unit)),
          h('button.row-x', { 'aria-label': `${food.name} entfernen`, html: ICON.close, onclick: () => { rows = rows.filter((x) => x !== r); r.el.remove(); feedback.uncheck(); paint(); } }));
        show();
        return r;
      };

      async function run() {
        [again, other, facts, go].forEach((x) => { x.hidden = true; });
        frame.classList.add('is-busy');
        say.textContent = 'Protein und Kalorien werden geschätzt …';
        try {
          const jpeg = await shrink(file, 1280).catch(() => { throw new Error('picture'); });
          const { foods, note } = await estimate(await base64(jpeg), stop.signal);
          if (stop.signal.aborted) return;
          if (!foods.length) {
            say.textContent = 'Auf dem Foto ist kein Essen zu erkennen.';
            return;
          }
          rows = foods.map(row);
          list.replaceChildren(...rows.map((r) => r.el));
          rows.forEach((r, i) => play(r.el, [{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], 0.45, 0.15, { delay: i * 50 }));
          say.textContent = note;
          facts.hidden = go.hidden = false;
          play(facts, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], 0.5, 0.35);
          paint();
          feedback.check(1, 1);
        } catch (err) {
          if (stop.signal.aborted) return;
          const why = err?.message === 'picture' ? { text: 'Dieses Bild lässt sich nicht öffnen.' } : explain(err);
          say.textContent = why.text;
          again.hidden = false;
          other.hidden = !why.key;
        } finally {
          frame.classList.remove('is-busy');
        }
      }

      go.addEventListener('click', () => {
        const t = get();
        const good = rows.filter((r) => r.q > 0);
        if (!t || !good.length) return;
        const before = todayScore();
        const had = t.log[key] === true;
        for (const r of good) eat(t, key, r.food, r.q, { id: newId(), at: key === app.today ? clock() : '' });
        closeSheet(d);
        after();
        changed();
        if (!had && t.log[key]) { if (!celebrate(before)) feedback.check(1, 1); } else feedback.fill(Math.min(1, (t.amount[key] ?? 0) / t.goal.target));
      });
      body.append(frame, facts, say, list, go, again, other);
      run();
      return () => { stop.abort(); URL.revokeObjectURL(url); };
    },
  });
}

// ── The person's key ──────────────────────────────────────────────────────

export function keySheet() {
  const input = h('input', { type: 'password', placeholder: 'sk-ant-…', 'aria-label': 'Schlüssel', autocomplete: 'off', spellcheck: false });
  const d = openSheet({
    title: 'Foto-KI',
    build(body) {
      const say = h('p.note', { role: 'status' });
      const save = h('button.big-btn.is-quiet', { disabled: true }, 'Schlüssel sichern');
      input.addEventListener('input', () => { save.disabled = input.value.trim().length < 20; say.textContent = ''; });
      save.addEventListener('click', async () => {
        save.disabled = true;
        say.textContent = 'Wird geprüft …';
        try {
          await saveKey(input.value);
          if (!d.isConnected) return;
          feedback.check(1, 1);
          closeSheet(d);
          toast('Foto-KI ist bereit');
        } catch (err) {
          say.textContent = explain(err).text;
          save.disabled = false;
        }
      });
      body.append(
        h('a.pill.big-btn', { href: 'https://platform.claude.com/keys/api-keys', target: '_blank', rel: 'noopener noreferrer' }, 'Bei Anthropic öffnen'),
        h('ol.how', h('li', 'Konto anlegen und Guthaben aufladen'), h('li', 'Schlüssel erstellen und kopieren'), h('li', 'Hier einfügen')),
        h('label.search', input),
        say,
        save,
        h('p.source', 'Der Schlüssel bleibt auf diesem Gerät und ist nicht Teil der Sicherung. Fotos gehen zum Schätzen an Anthropic und kosten jeweils ein paar Cent.'),
        hasKey() ? sureButton('Schlüssel entfernen', 'Wirklich entfernen?', () => { forgetKey(); closeSheet(d); toast('Schlüssel entfernt'); }) : '',
      );
    },
  });
}
