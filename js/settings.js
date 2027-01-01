import { closeSheet, h, openSheet, sureButton, toast } from './ui.js';
import { app, changed } from './state.js';
import { clear, newId, sanitize } from './store.js';
import { seedLists } from './items.js';
import { migrate } from './migrate.js';
import { clearPictures, exportPictures, importPictures } from './pictures.js';
import { configureFeedback, feedback } from './sound.js';
import { forgetKey } from './food-ai.js';
import { keySheet } from './photo-sheet.js';
import { VERSION } from './version.js';

// ── Settings ──────────────────────────────────────────────────────────────

const toggle = (text, on, set) => {
  const box = h('input', { type: 'checkbox', checked: on, role: 'switch' });
  box.addEventListener('change', () => { set(box.checked); changed(); configureFeedback(app.state.settings); feedback.soft(); });
  return h('label.switch', h('span', text), box, h('i'));
};

async function exportAll() {
  const pictures = await exportPictures().catch(() => ({}));
  const blob = new Blob([JSON.stringify({ ...app.state, pictures })], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `ritual-${app.today}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function openSettings() {
  const d = openSheet({
    title: 'Einstellungen',
    build(body) {
      const { settings } = app.state;
      const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
      file.addEventListener('change', async () => {
        const f = file.files[0];
        file.value = '';
        if (!f) return;
        try {
          const raw = JSON.parse(await f.text());
          const next = sanitize(raw);
          next.onboarded = true;
          app.state = next;
          seedLists(next, app.today, newId);
          migrate(next, newId);
          configureFeedback(next.settings);
          await importPictures(raw.pictures).catch(() => {});
          closeSheet(d);
          changed();
          toast('Sicherung übernommen');
        } catch {
          toast('Diese Datei lässt sich nicht lesen');
        }
      });
      body.append(
        h('div.fields',
          toggle('Töne', settings.sound, (v) => { settings.sound = v; }),
          'vibrate' in navigator ? toggle('Vibration', settings.haptics, (v) => { settings.haptics = v; }) : ''),
        h('div.fields',
          h('button.field', { onclick: exportAll }, h('span', 'Sicherung speichern')),
          h('button.field', { onclick: () => file.click() }, h('span', 'Sicherung laden'))),
        h('div.fields', h('button.field', { onclick: keySheet }, h('span', 'Foto-KI fürs Essen'))),
        h('p.source', 'Alles bleibt auf diesem Gerät. Nur die Produktsuche fragt Open Food Facts (ODbL), und Essensfotos gehen zum Schätzen an Anthropic.'),
        file,
        sureButton('Alles löschen', 'Wirklich alles löschen?', async () => {
          await clearPictures();
          clear();
          forgetKey();
          location.reload();
        }),
        h('p.source', `Version ${VERSION}`),
      );
    },
  });
}
