#!/usr/bin/env python3
"""0-р үе шатны API тест: python3 -I tests/api_test.py <URL>  (ADMIN_KEY орчны хувьсагч)"""
import json, os, sys, urllib.request, urllib.error
BASE = sys.argv[1].rstrip('/'); KEY = os.environ.get('ADMIN_KEY', '')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out')
def get(path, key=None, method='GET'):
    h = {'user-agent': 'ugiin-guur-test'}
    if key is not None: h['x-admin-key'] = key
    req = urllib.request.Request(BASE + path, headers=h, method=method, data=b'{}' if method == 'POST' else None)
    try:
        with urllib.request.urlopen(req, timeout=60) as r: return r.status, json.load(r)
    except urllib.error.HTTPError as e: return e.code, json.load(e)
fails = 0
def check(name, ok):
    global fails; fails += (not ok); print(('PASS ' if ok else 'FAIL ') + name)
s, h = get('/api/health'); check('health 11000 үг', s == 200 and h['words'] == 11000)
s, l = get('/api/levels'); check('7 түвшин', s == 200 and [x['word_count'] for x in l['levels']] == [300, 200, 500, 1000, 1600, 1800, 5600])
s, d = get('/api/demo'); check('demo 50 үг, HSK1', s == 200 and len(d['items']) == 50 and all(i['lv'] == '1' for i in d['items']))
for lv in ['1', '2', '3', '4', '5', '6', '7-9']:
    s, _ = get(f'/api/vocab/{lv}'); check(f'HSK {lv} түлхүүргүй → 401', s == 401)
    s, _ = get(f'/api/vocab/{lv}', key='wrong-key-wrong-key-wrong-key'); check(f'HSK {lv} буруу түлхүүр → 401', s == 401)
    if KEY:
        s, v = get(f'/api/vocab/{lv}', key=KEY)
        exp = {'1': 300, '2': 200, '3': 500, '4': 1000, '5': 1600, '6': 1800, '7-9': 5600}[lv]
        lf = os.path.join(OUT, f'vocab-{lv}.json')
        same = (v == json.load(open(lf, encoding='utf-8'))) if os.path.exists(lf) else True
        check(f'HSK {lv} админ: {v.get("count")} үг' + (', файлтай яг ижил' if os.path.exists(lf) else ''), s == 200 and v.get('count') == exp and same)
s, _ = get('/api/vocab/10', key=KEY); check('байхгүй түвшин → 404', s == 404)
s, _ = get('/api/admin/import', method='POST'); check('импорт түлхүүргүй → 401', s == 401)
print('FAILS', fails); sys.exit(1 if fails else 0)
