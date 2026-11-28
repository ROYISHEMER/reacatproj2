import { useState } from 'react';
import { useApi } from '../lib.js';

const GROUPS = [
  ['market', 'נתוני שוק וחברה'],
  ['news', 'חדשות'],
  ['forums', 'פורומים ורשתות'],
  ['macro', 'מאקרו'],
  ['ai', 'בינה מלאכותית'],
];
const STATUS = {
  ok: ['✓', 'מחובר', 'up'],
  down: ['✕', 'לא זמין', 'down'],
  needs_key: ['●', 'ממתין למפתח', 'flat'],
  off: ['○', 'לא מחובר', 'flat'],
};

const STEPS = [
  ['סביבת הענן', 'הוגדרה סביבה ייעודית בשם reacatproj2 עם רשימת אתרים מותרים וסקריפט שמתקין ובונה את האתר בכל סשן חדש.'],
  ['נתוני שוק', 'Nasdaq חובר כמקור הראשי: מחירים, היסטוריה, אנליסטים, דוחות, בעלי עניין, מוסדיים, שורט ואופציות.'],
  ['חדשות', 'Google News, Bing News ו־Nasdaq News מאוחדים לרשימה אחת, בלי כפילויות.'],
  ['פורומים ורשתות', 'Stocktwits, Hacker News, Mastodon ו־Lemmy לפוסטים, ו־ApeWisdom לספירת אזכורים.'],
  ['מאקרו', 'תשואות אג״ח ממשרד האוצר האמריקאי, שוקי חיזוי מ־Polymarket ולוח אירועים כלכליים.'],
  ['Claude', 'נבנתה שכבת AI שקוראת את הכותרות ומסכמת. היא מופעלת ברגע שמוסיפים מפתח API.'],
  ['המחשב שלך', 'הקוד הורד מ־GitHub והאתר רץ מקומית בכתובת localhost:3001.'],
];

export default function Connections() {
  const [nonce, setNonce] = useState(0);
  const { loading, data, error } = useApi(`/api/connections${nonce ? `?fresh=${nonce}` : ''}`);

  return (
    <article>
      <a className="back" href="#/">→ חזרה לרשימה</a>
      <h1>סיכום החיבורים</h1>
      <p className="sub">כל מה שהאתר מחובר אליו, עם בדיקה חיה של כל חיבור מהשרת שמריץ את האתר כרגע.</p>

      <section className="card" aria-labelledby="live-title">
        <div className="sig-top">
          <h2 id="live-title">מצב החיבורים עכשיו</h2>
          <button type="button" className="btn" onClick={() => setNonce(Date.now())} disabled={loading}>בדיקה מחדש</button>
        </div>
        {loading && <p className="state" role="status">בודק את כל החיבורים… זה לוקח כמה שניות.</p>}
        {error && <p className="state err" role="alert">הבדיקה נכשלה: {error.message}</p>}
        {data && (
          <>
            <dl className="kv">
              <div><dt>מחוברים ועובדים</dt><dd className="up" dir="ltr">{data.summary.ok} / {data.summary.total}</dd></div>
              <div><dt>לא זמינים כרגע</dt><dd className={data.summary.down ? 'down' : ''} dir="ltr">{data.summary.down}</dd></div>
              <div><dt>ממתינים להפעלה</dt><dd dir="ltr">{data.summary.pending}</dd></div>
            </dl>
            {GROUPS.map(([key, title]) => {
              const rows = data.rows.filter((r) => r.group === key);
              if (!rows.length) return null;
              return (
                <div key={key}>
                  <h3>{title}</h3>
                  <div className="table-wrap">
                    <table>
                      <caption className="sr-only">{title}: מצב החיבורים</caption>
                      <thead><tr><th>מקור</th><th>מה נלקח ממנו</th><th>מצב</th><th>מה חזר</th><th className="n">זמן תגובה</th></tr></thead>
                      <tbody>
                        {rows.map((r) => {
                          const [icon, text, cls] = STATUS[r.status];
                          return (
                            <tr key={r.id} className="static">
                              <td><b dir="auto">{r.name}</b></td>
                              <td>{r.purpose}</td>
                              <td><span className={`pill ${cls}`}><span aria-hidden="true">{icon}</span> {text}</span></td>
                              <td className="small" dir="auto">{r.detail}</td>
                              <td className="n" dir="ltr">{r.ms ? `${(r.ms / 1000).toFixed(1)}s` : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
            <p className="muted small">
              נבדק ב־{new Date(data.checkedAt).toLocaleTimeString('he-IL')} מול המניה <span dir="ltr">AAPL</span>. התוצאה נשמרת 5 דקות.
            </p>
          </>
        )}
      </section>

      <section className="card">
        <h2>מה חיברנו, לפי הסדר</h2>
        <ol className="steps">
          {STEPS.map(([title, text]) => <li key={title}><b>{title}:</b> {text}</li>)}
        </ol>
      </section>

      <div className="grid2">
        <section className="card">
          <h2>מה עוד צריך הפעלה</h2>
          <ul className="points">
            <li><b>Claude:</b> להוסיף <span dir="ltr">ANTHROPIC_API_KEY</span> לקובץ <span dir="ltr">.env</span> ולהפעיל עם <code dir="ltr" className="inline">node --env-file=.env server/index.js</code>.</li>
            <li><b>Reddit:</b> עובד בלי חשבון כשהאתר רץ במקום שבו Reddit נגיש. בענן הוא חסום.</li>
            <li><b>מעקב דיוק:</b> מתמלא לבד אחרי 5 ו־20 ימי מסחר, בתנאי שהאתר רץ באותו מקום והתיקייה <span dir="ltr">data</span> נשמרת.</li>
          </ul>
        </section>
        <section className="card">
          <h2>מה לא חובר ולמה</h2>
          <ul className="points">
            <li><b>Yahoo Finance:</b> חסם את שרת הענן (יותר מדי בקשות). הנתונים מגיעים מ־Nasdaq.</li>
            <li><b>Bluesky, GDELT, ויקיפדיה, Seeking Alpha, FRED, מדד VIX:</b> לא ענו או דרשו התחברות כשנבדקו מהענן.</li>
          </ul>
        </section>
      </div>

      <section className="card">
        <h2>איך מריצים ומעדכנים</h2>
        <pre dir="ltr" className="code">{`git pull
npm install
npm run build
npm start        # http://localhost:3001`}</pre>
        <p className="muted small">האתר זמין כל עוד הפקודה רצה בטרמינל. לעצירה: Ctrl+C.</p>
      </section>
    </article>
  );
}
