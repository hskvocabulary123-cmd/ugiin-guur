// Флэш карт: давталтын хуваарь (SRS, SM-2-той төстэй), өдрийн ахиц, streak.
// Карт үг тус бүрд нэг (card_type 'W'); A–E төрөл нь зөвхөн харуулах хэлбэр.
import { json, err } from './util.js';

const CT = 'W';
const LEARNED_DAYS = 7; // давталтын зай 7+ хоног болсон үгийг «сурсан» гэж тооцно
const POINTS = [2, 5, 10]; // Мэдэхгүй, Дахин давтах, Мэднэ

// Улаанбаатарын цагаар өнөөдөр (UTC+8)
export const ubDate = (ms = Date.now()) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
const sqlTime = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

async function ownLearner(env, user, id) {
  return env.DB.prepare('SELECT id, daily_goal FROM learners WHERE id = ?1 AND user_id = ?2').bind(+id || 0, user.id).first();
}

// Дараагийн давталтыг тооцоолно. grade: 0 Мэдэхгүй, 1 Дахин давтах, 2 Мэднэ
export function schedule(prev, grade, now = Date.now()) {
  let { ease = 2.5, interval_days: iv = 0, reps = 0, lapses = 0 } = prev || {};
  let dueMs;
  if (grade === 0) {
    lapses += prev ? 1 : 0; reps = 0; iv = 0; ease = Math.max(1.3, ease - 0.2);
    dueMs = now + 10 * 60e3; // 10 минутын дараа дахин
  } else if (grade === 1) {
    reps += 1; ease = Math.max(1.3, ease - 0.15);
    iv = iv < 1 ? 1 : Math.max(1, Math.round(iv * 1.2));
    dueMs = now + iv * 86400e3;
  } else {
    reps += 1;
    iv = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(Math.max(iv, 1) * ease);
    ease = Math.min(3, ease + 0.05);
    dueMs = now + iv * 86400e3;
  }
  iv = Math.min(iv, 365);
  return { ease: Math.round(ease * 100) / 100, interval_days: iv, reps, lapses, due_at: sqlTime(Math.min(dueMs, now + 365 * 86400e3)) };
}

async function streakOf(env, lid) {
  const r = await env.DB.prepare('SELECT date FROM learning_progress WHERE learner_id = ?1 AND reviews > 0 ORDER BY date DESC LIMIT 400').bind(lid).all();
  const days = new Set(r.results.map((x) => x.date));
  let d = Date.now();
  if (!days.has(ubDate(d))) d -= 86400e3; // өнөөдөр хараахан хичээллээгүй бол өчигдрөөс тоолно
  let n = 0;
  while (days.has(ubDate(d))) { n++; d -= 86400e3; }
  return n;
}

// GET /api/cards/state?learner_id=
export async function cardsState(request, env, user) {
  const l = await ownLearner(env, user, new URL(request.url).searchParams.get('learner_id'));
  if (!l) return err('learner', 404);
  const today = ubDate();
  const weekAgo = ubDate(Date.now() - 6 * 86400e3);
  const [prog, week, streak, plan] = await Promise.all([
    env.DB.prepare('SELECT vocab_id, due_at, interval_days FROM flashcard_progress WHERE learner_id = ?1 AND card_type = ?2').bind(l.id, CT).all(),
    env.DB.prepare('SELECT date, new_words, reviews, learned, points, goal_met FROM learning_progress WHERE learner_id = ?1 AND date >= ?2 ORDER BY date').bind(l.id, weekAgo).all(),
    streakOf(env, l.id),
    env.DB.prepare('SELECT v FROM meta WHERE k = ?1').bind('plan:' + l.id).first(),
  ]);
  const now = sqlTime(Date.now());
  const rows = prog.results;
  const due = rows.filter((r) => r.due_at <= now).sort((a, b) => (a.due_at < b.due_at ? -1 : 1));
  const t = week.results.find((x) => x.date === today) || { date: today, new_words: 0, reviews: 0, learned: 0, points: 0, goal_met: 0 };
  const total = await env.DB.prepare('SELECT COALESCE(SUM(points),0) AS p FROM learning_progress WHERE learner_id = ?1').bind(l.id).first();
  return json({
    plan: plan ? JSON.parse(plan.v) : null, today: t, goal: l.daily_goal, streak, week: week.results, points_total: total.p,
    due: due.slice(0, 300).map((r) => r.vocab_id), due_count: due.length,
    seen: rows.map((r) => r.vocab_id), learned_total: rows.filter((r) => r.interval_days >= LEARNED_DAYS).length,
  });
}

// POST /api/plan {learner_id, plan: {lv, from, date, at} | null, goal?}: шалгалтын төлөвлөгөө (meta 'plan:<learner>') + өдрийн зорилго
export async function setPlan(env, user, body) {
  const l = await ownLearner(env, user, body.learner_id);
  if (!l) return err('learner', 404);
  const k = 'plan:' + l.id, p = body.plan;
  if (p === null) { await env.DB.prepare('DELETE FROM meta WHERE k = ?1').bind(k).run(); return json({ ok: true }); }
  const lv = +(p && p.lv), from = +(p && p.from), goal = +body.goal;
  if (!Number.isInteger(lv) || !Number.isInteger(from) || from < 1 || lv > 6 || from > lv || !/^20\d\d-\d\d-\d\d$/.test(p.date) || !(Date.parse(p.date) > Date.now() - 86400e3) || !/^20\d\d-\d\d-\d\d$/.test(p.at) || !Number.isInteger(goal) || goal < 5 || goal > 100) return err('plan');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO meta(k, v) VALUES(?1, ?2) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify({ lv: String(lv), from: String(from), date: p.date, at: p.at })),
    env.DB.prepare('UPDATE learners SET daily_goal = ?2 WHERE id = ?1').bind(l.id, goal),
  ]);
  return json({ ok: true });
}

// POST /api/cards/review {learner_id, results:[{vocab_id, grade}]}
export async function cardsReview(env, user, body) {
  const l = await ownLearner(env, user, body.learner_id);
  if (!l) return err('learner', 404);
  const res = Array.isArray(body.results) ? body.results : [];
  if (!res.length || res.length > 50) return err('results');
  for (const r of res) if (!(Number.isInteger(r.vocab_id) && r.vocab_id >= 1 && r.vocab_id <= 30000 && [0, 1, 2].includes(r.grade))) return err('results');
  const ids = [...new Set(res.map((r) => r.vocab_id))];
  const ex = await env.DB.prepare(
    `SELECT vocab_id, ease, interval_days, reps, lapses FROM flashcard_progress
      WHERE learner_id = ?1 AND card_type = ?2 AND vocab_id IN (SELECT value FROM json_each(?3))`
  ).bind(l.id, CT, JSON.stringify(ids)).all();
  const cur = new Map(ex.results.map((r) => [r.vocab_id, r]));
  const now = Date.now();
  let newWords = 0, learned = 0, points = 0;
  const stmts = [];
  for (const r of res) {
    const prev = cur.get(r.vocab_id);
    if (!prev) newWords++;
    const nx = schedule(prev, r.grade, now);
    if (nx.interval_days >= LEARNED_DAYS && !(prev && prev.interval_days >= LEARNED_DAYS)) learned++;
    points += POINTS[r.grade];
    cur.set(r.vocab_id, nx);
    stmts.push(env.DB.prepare(
      `INSERT INTO flashcard_progress(learner_id, vocab_id, card_type, ease, interval_days, reps, lapses, due_at, last_at)
       VALUES(?1,?2,?3,?4,?5,?6,?7,?8, datetime('now'))
       ON CONFLICT(learner_id, vocab_id, card_type) DO UPDATE SET ease=?4, interval_days=?5, reps=?6, lapses=?7, due_at=?8, last_at=datetime('now')`
    ).bind(l.id, r.vocab_id, CT, nx.ease, nx.interval_days, nx.reps, nx.lapses, nx.due_at));
  }
  const today = ubDate(now);
  stmts.push(env.DB.prepare(
    `INSERT INTO learning_progress(learner_id, date, new_words, reviews, learned, points) VALUES(?1,?2,?3,?4,?5,?6)
     ON CONFLICT(learner_id, date) DO UPDATE SET new_words = new_words + ?3, reviews = reviews + ?4, learned = learned + ?5, points = points + ?6`
  ).bind(l.id, today, newWords, res.length, learned, points));
  stmts.push(env.DB.prepare('UPDATE learning_progress SET goal_met = CASE WHEN new_words >= ?3 THEN 1 ELSE 0 END WHERE learner_id = ?1 AND date = ?2')
    .bind(l.id, today, l.daily_goal));
  await env.DB.batch(stmts);
  const t = await env.DB.prepare('SELECT date, new_words, reviews, learned, points, goal_met FROM learning_progress WHERE learner_id = ?1 AND date = ?2').bind(l.id, today).first();
  return json({ ok: true, today: t, added_points: points, streak: await streakOf(env, l.id) });
}

// POST /api/cards/missed {learner_id, ids:[vocab_id]} — тоглоомд алдсан үгсийг өнөөдрийн давталтад оруулна.
// Шинэ үг бол карт үүсгэнэ; үзсэн үг бол зөвхөн давтах цагийг одоо болгоно (зай, оноо, өдрийн ахиц өөрчлөгдөхгүй).
export async function cardsMissed(env, user, body) {
  const l = await ownLearner(env, user, body.learner_id);
  if (!l) return err('learner', 404);
  const ids = [...new Set(Array.isArray(body.ids) ? body.ids : [])];
  if (!ids.length || ids.length > 50 || !ids.every((id) => Number.isInteger(id) && id >= 1 && id <= 30000)) return err('ids');
  const now = sqlTime(Date.now());
  await env.DB.batch(ids.map((id) => env.DB.prepare(
    `INSERT INTO flashcard_progress(learner_id, vocab_id, card_type, due_at) VALUES(?1,?2,?3,?4)
     ON CONFLICT(learner_id, vocab_id, card_type) DO UPDATE SET due_at = MIN(due_at, ?4)`
  ).bind(l.id, id, CT, now)));
  return json({ ok: true, added: ids.length });
}
