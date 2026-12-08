#!/usr/bin/env python3
"""Бэлтгэсэн өгөгдлийг API Worker-ийн /api/admin/import руу багцаар илгээнэ.
python3 -I tools/upload.py <API үндсэн URL>   (ADMIN_KEY-г орчны хувьсагчаар өгнө)
"""
import json, os, sqlite3, sys, urllib.request, glob, time
BASE = sys.argv[1].rstrip('/')
KEY = os.environ['ADMIN_KEY']
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(HERE, 'out')

def post(body):
    data = json.dumps(body, ensure_ascii=False).encode()
    for t in range(4):
        try:
            req = urllib.request.Request(BASE + '/api/admin/import', data=data, method='POST',
                                         headers={'content-type': 'application/json', 'x-admin-key': KEY, 'user-agent': 'ugiin-guur-upload'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print('retry', t, e); time.sleep(2 * (t + 1))
    raise SystemExit('upload failed')

db = sqlite3.connect(':memory:'); db.row_factory = sqlite3.Row
db.executescript(open(os.path.join(HERE, 'schema.sql'), encoding='utf-8').read())
db.executescript(open(os.path.join(OUT, 'seed.sql'), encoding='utf-8').read())
total = 0
for table in ['hsk_levels', 'products', 'vocabulary', 'vocab_senses', 'example_sentences']:
    rows = [dict(r) for r in db.execute(f'SELECT * FROM {table}')]
    for i in range(0, len(rows), 500):
        r = post({'table': table, 'rows': rows[i:i + 500]}); total += r['written']
    print(table, len(rows))
for f in sorted(glob.glob(os.path.join(OUT, 'vocab-*.json'))):
    lv = os.path.basename(f)[6:-5]
    body = open(f, encoding='utf-8').read()
    parts, cur, size = [], [], 0
    for ch in body:  # ~900 KB (UTF-8) хэсгүүд
        cur.append(ch); size += len(ch.encode())
        if size > 900_000: parts.append(''.join(cur)); cur, size = [], 0
    if cur: parts.append(''.join(cur))
    post({'delete_level': lv, 'table': 'level_json', 'rows': [{'level': lv, 'part': i, 'body': p} for i, p in enumerate(parts)]})
    print('level_json', lv, len(parts))
ver = db.execute("SELECT v FROM meta WHERE k='data_version'").fetchone()[0] + '-' + time.strftime('%Y%m%d%H%M')
post({'meta': {'data_version': ver}})
print('done rows', total, 'version', ver)
