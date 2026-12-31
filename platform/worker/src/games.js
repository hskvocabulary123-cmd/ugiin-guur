// Тест, тоглоом (5-р үе шат): дүн хадгалах, од, оноо, шагнал, долоо хоногийн тэргүүлэгчид.
import { json, err } from './util.js';
import { ubDate } from './cards.js';

export const QUIZ_TYPES = ['mc', 'match', 'puzzle', 'listen', 'blank', 'timed', 'write', 'trace', 'daily', 'exam', 'confus', 'story'];
const DAILY_BONUS = 20;

async function ownLearner(env, user, id) {
  return env.DB.prepare('SELECT id, nickname, avatar FROM learners WHERE id = ?1 AND user_id = ?2').bind(+id || 0, user.id).first();
}
const starsOf = (s, m) => (m <= 0 ? 0 : s / m >= 0.9 ? 3 : s / m >= 0.7 ? 2 : s / m >= 0.4 ? 1 : 0);
// Улаанбаатарын цагаар энэ 7 хоногийн даваа
function weekStart(ms = Date.now()) {
  const d = new Date(ms + 8 * 3600e3);
  const dow = (d.getUTCDay() + 6) % 7; // даваа = 0
  return ubDate(ms - dow * 86400e3);
}

// POST /api/quiz/result {learner_id, quiz_type, level, score, max_score, duration_s}
export async function quizResult(env, user, body) {
  const l = await ownLearner(env, user, body.learner_id);
  if (!l) return err('learner', 404);
  const type = String(body.quiz_type || '');
  const score = +body.score, max = +body.max_score, dur = Math.max(0, Math.min(3600, +body.duration_s || 0));
  if (!QUIZ_TYPES.includes(type) || !Number.isInteger(score) || !Number.isInteger(max) || max < 1 || max > 100 || score < 0 || score > max) return err('result');
  const level = body.level == null ? null : String(body.level).slice(0, 8);
  const today = ubDate();
  if (type === 'daily') {
    const d = await env.DB.prepare("SELECT 1 FROM quiz_results WHERE learner_id = ?1 AND quiz_type = 'daily' AND date(at, '+8 hours') = ?2").bind(l.id, today).first();
    if (d) return err('daily_done', 409);
  }
  // хэт олон дүн илгээхээс сэргийлэх: 1 цагт 120
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM quiz_results WHERE learner_id = ?1 AND at > datetime('now', '-1 hour')").bind(l.id).first();
  if (n.n >= 120) return err('rate_limited', 429);
  const stars = starsOf(score, max);
  // Ханз бичих нь нэг үгэнд олон зурлага шаарддаг тул оноо нь хоёр дахин
  const points = score * (type === 'write' || type === 'trace' ? 4 : 2) + (type === 'daily' ? DAILY_BONUS : 0);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO quiz_results(learner_id, quiz_type, level, score, max_score, stars, duration_s) VALUES(?1,?2,?3,?4,?5,?6,?7)').bind(l.id, type, level, score, max, stars, dur),
    env.DB.prepare(`INSERT INTO learning_progress(learner_id, date, points) VALUES(?1,?2,?3)
      ON CONFLICT(learner_id, date) DO UPDATE SET points = points + ?3`).bind(l.id, today, points),
  ]);
  return json({ ok: true, stars, points, achievements: await achievementsOf(env, l.id) });
}

// GET /api/exam/history?learner_id= — �жишиг шалгалтын сүүлийн 10 дүн (level: '1-1' бүтэн, '1-1L' сонсох, '1-1R' унших)
export async function examHistory(request, env, user) {
  const l = await ownLearner(env, user, new URL(request.url).searchParams.get('learner_id'));
  if (!l) return err('learner', 404);
  const r = await env.DB.prepare("SELECT level, score, max_score, duration_s, at FROM quiz_results WHERE learner_id = ?1 AND quiz_type = 'exam' ORDER BY at DESC, id DESC LIMIT 10").bind(l.id).all();
  return json({ items: r.results });
}

// Шагналууд: нөхцөлийг өгөгдлөөс шууд тооцно
export async function achievementsOf(env, lid) {
  const [q, lp, lr] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS plays, COALESCE(SUM(score = max_score), 0) AS perfect, COALESCE(SUM(quiz_type = 'daily'), 0) AS daily, COALESCE(SUM(quiz_type IN ('write', 'trace')), 0) AS writes, COUNT(DISTINCT quiz_type) AS kinds FROM quiz_results WHERE learner_id = ?1").bind(lid),
    env.DB.prepare('SELECT COALESCE(SUM(points), 0) AS points, COUNT(*) AS days, COALESCE(MAX(new_words), 0) AS best_day FROM learning_progress WHERE learner_id = ?1 AND (reviews > 0 OR points > 0)').bind(lid),
    // Үзсэн, сурсан хоёрыг нэг уншилтаар (өмнө нь хоёр удаа бүтэн тоолдог байсан). Бодит мөрөөс тоолох тул зөрөхгүй.
    env.DB.prepare('SELECT COUNT(*) AS seen, COALESCE(SUM(interval_days >= 7), 0) AS learned FROM flashcard_progress WHERE learner_id = ?1').bind(lid),
  ]);
  const Q = q.results[0], P = lp.results[0], L = lr.results[0];
  const seen = L.seen;
  const A = [
    ['first_quiz', '🎯', 'Анхны тест', Q.plays >= 1],
    ['quiz10', '🏅', '10 тест', Q.plays >= 10],
    ['quiz50', '🏆', '50 тест', Q.plays >= 50],
    ['perfect', '💯', 'Төгс оноо', Q.perfect >= 1],
    ['perfect10', '🌟', '10 удаа төгс', Q.perfect >= 10],
    ['all_kinds', '🎮', 'Бүх тоглоом', Q.kinds >= 6],
    ['daily7', '📅', '7 өдрийн сорил', Q.daily >= 7],
    ['write10', '✍️', '10 удаа ханз бичсэн', Q.writes >= 10],
    ['words50', '🃏', '50 үг үзсэн', seen >= 50],
    ['words500', '📚', '500 үг үзсэн', seen >= 500],
    ['learned100', '🧠', '100 үг сурсан', L.learned >= 100],
    ['learned1000', '🎓', '1000 үг сурсан', L.learned >= 1000],
    ['days7', '🔥', '7 өдөр хичээллэсэн', P.days >= 7],
    ['days30', '🌋', '30 өдөр хичээллэсэн', P.days >= 30],
    ['points1000', '💎', '1000 оноо', P.points >= 1000],
  ];
  return A.map(([id, icon, name, got]) => ({ id, icon, name, got: !!got }));
}

// GET /api/quiz/summary?learner_id=
export async function quizSummary(request, env, user) {
  const l = await ownLearner(env, user, new URL(request.url).searchParams.get('learner_id'));
  if (!l) return err('learner', 404);
  const r = await env.DB.prepare('SELECT quiz_type, COUNT(*) AS plays, MAX(score * 100 / max_score) AS best_pct, MAX(stars) AS best_stars FROM quiz_results WHERE learner_id = ?1 GROUP BY quiz_type').bind(l.id).all();
  const d = await env.DB.prepare("SELECT score, max_score, stars FROM quiz_results WHERE learner_id = ?1 AND quiz_type = 'daily' AND date(at, '+8 hours') = ?2").bind(l.id, ubDate()).first();
  const t = await env.DB.prepare('SELECT COALESCE(SUM(points), 0) AS p FROM learning_progress WHERE learner_id = ?1').bind(l.id).first();
  return json({ by_type: Object.fromEntries(r.results.map((x) => [x.quiz_type, x])), daily_today: d || null, points_total: t.p, achievements: await achievementsOf(env, l.id) });
}

// GET /api/leaderboard?learner_id= — энэ 7 хоногийн оноогоор шилдэг 20 + өмнөх 7 хоногийн ялагчид (1–3-р байр).
// Зөвхөн нэрийн эхний үг, дүрс эсвэл профайл зураг харагдана.
const LB_SQL = `SELECT l.id, l.nickname, l.avatar, ph.v AS photo_v, SUM(p.points) AS points
   FROM learning_progress p JOIN learners l ON l.id = p.learner_id JOIN users u ON u.id = l.user_id
   LEFT JOIN learner_photos ph ON ph.learner_id = l.id
  WHERE p.date >= ?1 AND p.date < ?2 AND u.disabled_at IS NULL
  GROUP BY l.id HAVING SUM(p.points) > 0 ORDER BY points DESC, MIN(p.date) LIMIT ?3`;
// Чансааг хэрэглэгч бүрд дахин тооцвол бүх суралцагчийн оноог уншина (D1-ийн өдрийн унших хязгаар).
// Тиймээс 5 минутад нэг л удаа тооцоод meta('lb_cache')-д хадгална (+ isolate-ийн санах ой).
// Нээсэн хүний өөрийн оноо, байрыг үргэлж шууд (≤7 мөр уншиж) харуулна.
const LB_TTL = 5 * 60e3;
let lbMem = null;
async function lbData(env) {
  const now = Date.now(), ws = weekStart();
  const fresh = (c) => c && c.ws === ws && now - c.at < LB_TTL;
  if (fresh(lbMem)) return lbMem;
  const m = await env.DB.prepare("SELECT v FROM meta WHERE k = 'lb_cache'").first();
  if (m) { try { const c = JSON.parse(m.v); if (fresh(c)) return (lbMem = c); } catch {} }
  const pws = weekStart(now - 7 * 86400e3);
  const [cur, prev] = await env.DB.batch([
    env.DB.prepare(LB_SQL).bind(ws, '9999-12-31', 21),
    env.DB.prepare(LB_SQL).bind(pws, ws, 3),
  ]);
  const pick = (x) => ({ id: x.id, nickname: x.nickname, avatar: x.avatar, photo_v: x.photo_v, points: x.points });
  lbMem = { at: now, ws, pws, cur: cur.results.map(pick), prev: prev.results.map(pick) };
  await env.DB.prepare("INSERT INTO meta(k, v) VALUES('lb_cache', ?1) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(lbMem)).run();
  return lbMem;
}
export async function leaderboard(request, env, user) {
  const lid = +new URL(request.url).searchParams.get('learner_id') || 0;
  const c = await lbData(env);
  let cur = c.cur.map((x) => ({ ...x }));
  const own = lid && (await ownLearner(env, user, lid));
  if (own) {
    const t = await env.DB.prepare('SELECT COALESCE(SUM(points), 0) AS p FROM learning_progress WHERE learner_id = ?1 AND date >= ?2').bind(lid, c.ws).first();
    const mine = cur.find((x) => x.id === lid);
    if (mine) mine.points = t.p;
    else if (t.p > 0) {
      const ph = await env.DB.prepare('SELECT v FROM learner_photos WHERE learner_id = ?1').bind(lid).first();
      cur.push({ id: lid, nickname: own.nickname, avatar: own.avatar, photo_v: ph ? ph.v : null, points: t.p });
    }
    cur = cur.filter((x) => x.points > 0).sort((a, b) => b.points - a.points);
  }
  cur = cur.slice(0, 20);
  const first = (s) => String(s || '').trim().split(/\s+/)[0].slice(0, 12);
  const adm = user.role === 'admin';
  const row = (x, i) => ({ rank: i + 1, nickname: first(x.nickname), avatar: x.avatar || '🐴', photo: x.photo_v ? `/api/photo/${x.id}?v=${x.photo_v}` : null, points: x.points, me: x.id === lid, ...(adm ? { lid: x.id } : {}) });
  return json({ week_start: c.ws, top: cur.map(row), prev: { week_start: c.pws, top: c.prev.map(row) } });
}
