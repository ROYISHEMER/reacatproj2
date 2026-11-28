// Live check of every connection the site depends on: is it reachable from this server right now?
import * as nasdaq from './sources/nasdaq.js';
import * as fund from './sources/fundamentals.js';
import { newsSources } from './sources/news.js';
import { getSocial } from './sources/stocktwits.js';
import { getBuzzRanking, getForums } from './sources/forums.js';
import { getReddit, redditEnabled } from './sources/reddit.js';
import { getEconomicCalendar, getPredictionMarkets, getYields } from './sources/macro.js';
import { aiStatus } from './ai/client.js';

const PROBE = 'AAPL';
const count = (n, unit) => `${n.toLocaleString('en-US')} ${unit}`;

/** Each check returns a short description of what came back, or throws. */
const CHECKS = [
  { id: 'nasdaq-quotes', name: 'Nasdaq', group: 'market', purpose: 'מחירים חיים והמניות הפעילות', run: async () => `$${(await nasdaq.getQuote(PROBE)).price}` },
  { id: 'nasdaq-history', name: 'Nasdaq', group: 'market', purpose: 'היסטוריית מחירים יומית', run: async () => count((await nasdaq.getHistory(PROBE)).length, 'ימי מסחר') },
  { id: 'nasdaq-analysts', name: 'Nasdaq', group: 'market', purpose: 'אנליסטים, מחירי יעד ועדכוני תחזיות', run: async () => { const a = await nasdaq.getAnalysts(PROBE); await fund.getRevisions(PROBE); return count(a.buy + a.hold + a.sell, 'אנליסטים'); } },
  { id: 'nasdaq-fundamentals', name: 'Nasdaq', group: 'market', purpose: 'דוחות, בעלי עניין, מוסדיים, שורט ואופציות', run: async () => { const r = await Promise.all([fund.getSurprises(PROBE), fund.getInsiders(PROBE), fund.getInstitutions(PROBE), fund.getShortInterest(PROBE)]); return count(r.filter(Boolean).length, 'מתוך 4 מאגרים'); } },
  { id: 'sec', name: 'SEC', group: 'market', purpose: 'דיווחים רשמיים של החברה', run: async () => count((await nasdaq.getFilings(PROBE)).length, 'דיווחים') },
  { id: 'google-news', name: 'Google News', group: 'news', purpose: 'כותרות חדשות והשקות מוצרים', run: async () => count((await newsSources.google(`${PROBE} stock when:14d`)).length, 'כותרות') },
  { id: 'bing-news', name: 'Bing News', group: 'news', purpose: 'כותרות חדשות נוספות', run: async () => count((await newsSources.bing(`${PROBE} stock`)).length, 'כותרות') },
  { id: 'nasdaq-news', name: 'Nasdaq News', group: 'news', purpose: 'כתבות על המניה', run: async () => count((await newsSources.nasdaq(PROBE)).length, 'כתבות') },
  { id: 'stocktwits', name: 'Stocktwits', group: 'forums', purpose: 'פוסטים של סוחרים', run: async () => count((await getSocial(PROBE)).messages.length, 'פוסטים') },
  { id: 'apewisdom', name: 'ApeWisdom', group: 'forums', purpose: 'ספירת אזכורים בפורומי משקיעים', run: async () => count((await getBuzzRanking()).length, 'מניות מדורגות') },
  { id: 'treasury', name: 'משרד האוצר האמריקאי', group: 'macro', purpose: 'תשואות אג״ח', run: async () => `10 שנים: ${(await getYields()).y10}%` },
  { id: 'polymarket', name: 'Polymarket', group: 'macro', purpose: 'שוקי חיזוי לריבית ולמיתון', run: async () => count((await getPredictionMarkets()).length, 'שווקים') },
  { id: 'calendar', name: 'לוח אירועים כלכליים', group: 'macro', purpose: 'פרסומים כלכליים קרובים בארה״ב', run: async () => count((await getEconomicCalendar()).length, 'פרסומים') },
];

async function timed(fn) {
  const t0 = Date.now();
  try {
    return { status: 'ok', detail: await fn(), ms: Date.now() - t0 };
  } catch (e) {
    return { status: 'down', detail: e.message, ms: Date.now() - t0 };
  }
}

const cache = { at: 0, value: null };

export async function getConnections({ fresh = false } = {}) {
  if (!fresh && cache.value && Date.now() - cache.at < 5 * 60000) return cache.value;

  const basic = Promise.all(CHECKS.map(async (c) => ({ id: c.id, name: c.name, group: c.group, purpose: c.purpose, ...(await timed(c.run)) })));

  // One call covers three forums; each can fail on its own.
  const forums = (async () => {
    const t0 = Date.now();
    const meta = { 'Hacker News': 'פוסטים ותגובות על החברה', Mastodon: 'פוסטים עם תג הסימול', Lemmy: 'פורום קהילתי בסגנון Reddit' };
    try {
      const f = await getForums(PROBE, 'Apple');
      return Object.entries(meta).map(([name, purpose]) => ({
        id: name.toLowerCase().replace(/\s+/g, '-'), name, group: 'forums', purpose, ms: Date.now() - t0,
        ...(f.failed.includes(name) ? { status: 'down', detail: 'לא ענה' } : { status: 'ok', detail: count(f.counts[name] || 0, 'פוסטים') }),
      }));
    } catch (e) {
      return Object.entries(meta).map(([name, purpose]) => ({ id: name, name, group: 'forums', purpose, status: 'down', detail: e.message, ms: Date.now() - t0 }));
    }
  })();

  const reddit = (async () => {
    const row = { id: 'reddit', name: 'Reddit', group: 'forums', purpose: 'פוסטים מפורומי השקעות' };
    if (!redditEnabled()) return { ...row, status: 'off', detail: 'כובה בהגדרות (REDDIT_DISABLED)', ms: 0 };
    const r = await timed(async () => count((await getReddit(PROBE)).length, 'פוסטים'));
    return { ...row, ...r, detail: r.status === 'down' ? 'לא נגיש מהשרת הזה (חסום בענן; אמור לעבוד בהרצה מקומית)' : r.detail };
  })();

  const [a, b, c] = await Promise.all([basic, forums, reddit]);
  const ai = aiStatus();
  const rows = [
    ...a, ...b, c,
    {
      id: 'claude', name: 'Claude (Anthropic)', group: 'ai', purpose: 'קריאת כותרות, זיהוי אירועים וסיכום אנליסט', ms: 0,
      status: !ai.enabled ? 'needs_key' : ai.lastError ? 'down' : 'ok',
      detail: !ai.enabled ? 'ממתין למפתח API (ANTHROPIC_API_KEY)' : ai.lastError ? `שגיאה אחרונה: ${ai.lastError}` : `${ai.model} · ${ai.calls} קריאות היום`,
    },
    { id: 'yahoo', name: 'Yahoo Finance', group: 'market', purpose: 'מחירים וחדשות', status: 'off', detail: 'לא מחובר: חסם את שרת הענן. Nasdaq מספק את אותם נתונים', ms: 0 },
  ];

  const value = {
    checkedAt: new Date().toISOString(),
    summary: {
      total: rows.length,
      ok: rows.filter((r) => r.status === 'ok').length,
      down: rows.filter((r) => r.status === 'down').length,
      pending: rows.filter((r) => r.status === 'needs_key' || r.status === 'off').length,
    },
    rows,
  };
  cache.at = Date.now();
  cache.value = value;
  return value;
}
