// ── Food from a photo ─────────────────────────────────────────────────────
// A model at Anthropic looks at the plate and estimates what is on it. This
// page is public and has no server, so there is no key in it: the person
// brings their own. It stays on this device, apart from the saved state, so
// that it is never part of a backup.

const KEY = 'ritual.ai.v1';

function kept() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
export const hasKey = () => Boolean(kept().key);
export const forgetKey = () => localStorage.removeItem(KEY);

// the official SDK, bundled; loaded when it is first needed
async function connect(apiKey) {
  const { default: Anthropic } = await import('../vendor/anthropic/sdk.js');
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, timeout: 90_000, maxRetries: 1 });
}

// The newest model of the strongest general family this key may use. Asking
// for it also shows whether the key works, and costs nothing.
async function findModel(client, signal) {
  let best = null;
  for await (const m of client.models.list({ limit: 100 }, { signal })) {
    if (/^claude-opus-/.test(m.id) && (!best || m.created_at > best.created_at)) best = m;
  }
  if (!best) throw new Error('model');
  return best.id;
}

export async function saveKey(text) {
  const key = text.trim();
  const model = await findModel(await connect(key));
  localStorage.setItem(KEY, JSON.stringify({ key, model }));
}

const TASK = `Du schätzt Essen auf Fotos für ein Ernährungstagebuch.
Nenne jeden Bestandteil, der einzeln ins Gewicht fällt, mit einem kurzen deutschen Namen, und schätze für die abgebildete Menge Gewicht, Kalorien und Protein.
Nutze Teller, Besteck, Hände und Packungen als Maßstab. Ist eine Nährwerttabelle oder ein bekanntes Produkt zu lesen, gelten dessen Werte.
Rechne Öl, Butter, Soße und Dressing mit, wenn die Zubereitung sie nahelegt, als eigenen Bestandteil.
Gewicht ist das Gewicht, wie es auf dem Teller liegt, ohne Knochen, Schale und Geschirr. Getränke in ml.
hinweis: höchstens ein kurzer Satz zur größten Unsicherheit, sonst leer.
Ist kein Essen zu sehen, bleibt die Liste leer.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['essen', 'hinweis'],
  properties: {
    essen: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'menge', 'einheit', 'kcal', 'protein'],
        properties: {
          name: { type: 'string' },
          menge: { type: 'number', description: 'geschätzte Menge auf dem Bild' },
          einheit: { type: 'string', enum: ['g', 'ml'] },
          kcal: { type: 'number', description: 'Kalorien dieser Menge' },
          protein: { type: 'number', description: 'Gramm Protein in dieser Menge' },
        },
      },
    },
    hinweis: { type: 'string' },
  },
};

// Takes only what makes sense as food (js/foods.js), whatever was answered.
export function readEstimate(data) {
  const list = Array.isArray(data?.essen) ? data.essen : [];
  const ok = (n, max) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
  const foods = list
    .filter((x) => x && typeof x.name === 'string' && x.name.trim() && ok(x.menge, 5000) && x.menge > 0 && ok(x.kcal, 10000) && ok(x.protein, 1000))
    .slice(0, 20)
    .map((x) => {
      const q = Math.max(1, Math.round(x.menge));
      return { id: '', name: x.name.trim().slice(0, 60), unit: x.einheit === 'ml' ? 'ml' : 'g', base: q, portion: q, kcal: Math.round(x.kcal), protein: Math.round(x.protein * 10) / 10 };
    });
  return { foods, note: typeof data?.hinweis === 'string' ? data.hinweis.trim().slice(0, 200) : '' };
}

// jpeg: the picture in base64
export async function estimate(jpeg, signal) {
  const { key, model } = kept();
  const client = await connect(key);
  const ask = (id) => client.beta.messages.create({
    model: id,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: TASK,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg } },
        { type: 'text', text: 'Was ist das, und wie viel?' },
      ],
    }],
  }, { signal });
  let res;
  try {
    res = await ask(model);
  } catch (err) {
    if (err?.status !== 404) throw err;
    // the model was retired: move on to its successor
    const next = await findModel(client, signal);
    localStorage.setItem(KEY, JSON.stringify({ key, model: next }));
    res = await ask(next);
  }
  if (res.stop_reason !== 'end_turn') throw new Error(res.stop_reason);
  return readEstimate(JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => b.text).join('')));
}

// what went wrong, and whether another key could help
export function explain(err) {
  const s = err?.status;
  if (s === 401 || s === 403) return { text: 'Der Schlüssel wird nicht angenommen.', key: true };
  if (s === 402) return { text: 'Das Guthaben bei Anthropic ist aufgebraucht.' };
  if (s === 400) return { text: 'Anthropic hat die Anfrage abgelehnt. Meist fehlt Guthaben auf dem Konto.' };
  if (s === 429) return { text: 'Zu viele Anfragen, oder dein Limit ist erreicht. Versuch es später noch einmal.' };
  if (s >= 500) return { text: 'Anthropic ist gerade überlastet. Versuch es gleich noch einmal.' };
  if (err?.message === 'model') return { text: 'Dieser Schlüssel hat keinen Zugriff auf ein passendes Modell.', key: true };
  if (globalThis.navigator?.onLine === false) return { text: 'Keine Verbindung.' };
  // the SDK's own errors carry a status, empty when no answer came at all
  if (err && typeof err === 'object' && 'status' in err) return { text: 'Anthropic ist gerade nicht erreichbar.' };
  return { text: 'Das Schätzen hat nicht geklappt.' };
}
