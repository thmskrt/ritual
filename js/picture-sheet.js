import { closeSheet, h, openSheet, play, sureButton } from './ui.js';
import { changed, repaint } from './state.js';
import { picture, removePicture, savePicture } from './pictures.js';
import { fromClipboard, prepare } from './cutout.js';
import { searchTerm, searchURL } from './products.js';
import { feedback } from './sound.js';

// ── A picture from Google ─────────────────────────────────────────────────
// Search, copy, come back, paste. The background goes away by itself.

let current = null; // the open sheet, for ⌘V
export const pasteInto = (blob) => current?.(blob);

export function findPicture(id, name) {
  const query = h('input', { type: 'search', value: searchTerm(name), 'aria-label': 'Suchwort', autocomplete: 'off', enterKeyHint: 'search' });
  query.setAttribute('autocorrect', 'off');
  let rec = null;
  const d = openSheet({
    title: 'Bild',
    build(body) {
      const frame = h('div.pic-frame');
      const say = h('p.note', { role: 'status' });
      const google = h('a.pill.big-btn', { target: '_blank', rel: 'noopener noreferrer' }, 'Auf Google suchen');
      const paste = h('button.big-btn.is-quiet', 'Kopiertes Bild einfügen');
      const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
      const pick = h('button.text-btn', { hidden: true, onclick: () => file.click() }, 'Bild aus Dateien wählen');
      const cutBox = h('input', { type: 'checkbox', checked: true, role: 'switch' });
      const cutRow = h('label.switch', h('span', 'Hintergrund entfernen'), cutBox, h('i'));
      const use = h('button.big-btn', 'Übernehmen');
      const again = h('button.text-btn', 'Anderes Bild');
      const find = h('div.pic-find', h('label.search', query), google, h('ol.how', h('li', 'Bild antippen und gedrückt halten'), h('li', '„Kopieren“ wählen'), h('li', 'Zurückkommen und hier einfügen')), paste, pick);
      const result = h('div.pic-result', { hidden: true }, cutRow, use, again);
      const old = picture(id);
      const del = old ? sureButton('Bild entfernen', 'Wirklich entfernen?', async () => { await removePicture(id).catch(() => {}); closeSheet(d); repaint(); }) : '';
      let url = '';
      const show = (blob, isCut) => {
        URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        const img = h(`img${isCut ? '' : '.is-photo'}`, { src: url, alt: 'Vorschau' });
        frame.replaceChildren(img);
        play(img, [{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }], 0.5, 0.3);
      };
      const step = (done) => { find.hidden = done; result.hidden = !done; if (del) del.hidden = done; frame.hidden = !done && !old; };
      const link = () => { google.href = searchURL(query.value.trim() || name); };
      query.addEventListener('input', link);
      query.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); google.click(); } });
      link();

      async function read(blob) {
        frame.hidden = false;
        find.hidden = true;
        frame.classList.add('is-busy');
        show(blob, false);
        say.textContent = 'Hintergrund wird entfernt …';
        try {
          rec = await prepare(blob, () => { say.textContent = 'Schwieriger Hintergrund. Das dauert beim ersten Mal etwas länger …'; });
          if (!d.isConnected) return;
          cutBox.checked = Boolean(rec.cut);
          cutRow.hidden = !rec.cut;
          show(rec.cut ?? rec.orig, Boolean(rec.cut));
          say.textContent = rec.cut ? '' : rec.failed ? 'Der Hintergrund lässt sich gerade nicht entfernen. Besteht eine Verbindung?' : 'Auf diesem Bild ist kein Produkt zu erkennen.';
          step(true);
          feedback.check(1, 1);
        } catch {
          say.textContent = 'Dieses Bild lässt sich nicht öffnen. Bitte ein anderes kopieren.';
          step(false);
        } finally {
          frame.classList.remove('is-busy');
        }
      }
      current = read;

      paste.addEventListener('click', async () => {
        say.textContent = '';
        try {
          const got = await fromClipboard();
          if (got instanceof Blob) return read(got);
          say.textContent = got === 'link' ? 'Kopiert ist nur Text oder ein Link. Bitte das Bild selbst kopieren.' : 'Es ist noch kein Bild kopiert.';
        } catch {
          say.textContent = 'Das Einfügen wurde nicht erlaubt. Noch einmal tippen und „Einfügen“ wählen.';
          pick.hidden = false;
        }
      });
      file.addEventListener('change', () => { if (file.files[0]) read(file.files[0]); file.value = ''; });
      cutBox.addEventListener('change', () => { feedback.soft(); show(cutBox.checked ? rec.cut : rec.orig, cutBox.checked); });
      again.addEventListener('click', () => { rec = null; say.textContent = ''; step(false); });
      use.addEventListener('click', async () => {
        use.disabled = true;
        try {
          await savePicture(id, { ...rec, useCut: cutBox.checked });
          feedback.soft();
          closeSheet(d);
          changed();
        } catch {
          use.disabled = false;
          say.textContent = 'Das Bild konnte nicht gesichert werden. Der Speicher ist vermutlich voll.';
        }
      });
      body.append(frame, say, find, result, file, del);
      step(false);
      if (old) frame.replaceChildren(h(`img${old.isCut ? '' : '.is-photo'}`, { src: old.url, alt: name }));
      return () => { current = null; URL.revokeObjectURL(url); };
    },
  });
}
