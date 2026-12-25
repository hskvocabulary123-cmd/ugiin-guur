#!/usr/bin/env python3
"""out/ugiin-guur-data.json.gz — /admin/setup хуудсаар оруулах нэг файл."""
import glob, gzip, json, os, sqlite3, time
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(H, 'out')
db = sqlite3.connect(':memory:'); db.row_factory = sqlite3.Row
db.executescript(open(os.path.join(H, 'schema.sql'), encoding='utf-8').read())
db.executescript(open(os.path.join(OUT, 'seed.sql'), encoding='utf-8').read())
b = {'tables': {}, 'level_json': {}}
for t in ['hsk_levels', 'products', 'vocabulary', 'vocab_senses', 'example_sentences']:
    b['tables'][t] = [dict(r) for r in db.execute(f'SELECT * FROM {t}')]
for f in sorted(glob.glob(os.path.join(OUT, 'vocab-*.json'))):
    body = open(f, encoding='utf-8').read(); parts, cur, size = [], [], 0
    for ch in body:
        cur.append(ch); size += len(ch.encode())
        if size > 900_000: parts.append(''.join(cur)); cur, size = [], 0
    if cur: parts.append(''.join(cur))
    b['level_json'][os.path.basename(f)[6:-5]] = parts
b['data_version'] = db.execute("SELECT v FROM meta WHERE k='data_version'").fetchone()[0] + '-' + time.strftime('%Y%m%d%H%M')
p = os.path.join(OUT, 'ugiin-guur-data.json.gz')
with gzip.open(p, 'wt', encoding='utf-8') as g: json.dump(b, g, ensure_ascii=False, separators=(',', ':'))
print(p, os.path.getsize(p))
