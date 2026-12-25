// Өдөр бүрийн нөөц: хэрэглэгчийн өгөгдлийг (явц, эрх, код, захиалга…) R2-д gzip JSON болгож хадгална.
// Үгийн сан (level_json, vocabulary…) эх файлаасаа дахин оруулах боломжтой тул нөөцлөхгүй.
// R2 binding BACKUP байхгүй бол юу ч хийхгүй. 30 хоногоос хуучныг устгана.
const TABLES = ['users', 'learners', 'learner_photos', 'products', 'orders', 'payments', 'activation_codes', 'user_entitlements',
  'favorites', 'flashcard_progress', 'quiz_results', 'learning_progress', 'vocab_edits', 'meta'];
const PAGE = 5000, CHUNK = 20000, KEEP_DAYS = 30;

async function gzip(text) {
  const s = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export async function runBackup(env) {
  if (!env.BACKUP) return { ok: false, error: 'no_bucket' };
  const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // УБ огноо
  const summary = {};
  for (const t of TABLES) {
    let last = 0, part = 0, buf = [], total = 0;
    const flush = async () => {
      if (!buf.length && part > 0) return;
      await env.BACKUP.put(`${day}/${t}-${String(part).padStart(4, '0')}.json.gz`, await gzip(JSON.stringify(buf)), { httpMetadata: { contentType: 'application/json', contentEncoding: 'gzip' } });
      part++; buf = [];
    };
    for (;;) {
      const r = await env.DB.prepare(`SELECT rowid AS _rowid, * FROM ${t} WHERE rowid > ?1 ORDER BY rowid LIMIT ${PAGE}`).bind(last).all();
      const rows = r.results;
      if (!rows.length) break;
      last = rows[rows.length - 1]._rowid;
      for (const x of rows) { delete x._rowid; buf.push(x); }
      total += rows.length;
      if (buf.length >= CHUNK) await flush();
      if (rows.length < PAGE) break;
    }
    await flush();
    summary[t] = total;
  }
  await env.BACKUP.put(`${day}/_summary.json`, JSON.stringify({ at: new Date().toISOString(), rows: summary }), { httpMetadata: { contentType: 'application/json' } });
  // Хуучин нөөц устгах
  const cutoff = new Date(Date.now() + 8 * 3600e3 - KEEP_DAYS * 86400e3).toISOString().slice(0, 10);
  let cursor, removed = 0;
  do {
    const l = await env.BACKUP.list({ cursor, limit: 1000 });
    const old = l.objects.map((o) => o.key).filter((k) => k.slice(0, 10) < cutoff);
    if (old.length) { await env.BACKUP.delete(old); removed += old.length; }
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  return { ok: true, day, rows: summary, removed };
}

export async function listBackups(env) {
  if (!env.BACKUP) return { ok: false, error: 'no_bucket' };
  const days = new Set();
  let cursor;
  do { const l = await env.BACKUP.list({ cursor, limit: 1000 }); for (const o of l.objects) days.add(o.key.slice(0, 10)); cursor = l.truncated ? l.cursor : undefined; } while (cursor);
  return { ok: true, days: [...days].sort() };
}
