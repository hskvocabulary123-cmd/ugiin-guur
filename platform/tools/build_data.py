#!/usr/bin/env python3
"""Үгийн гүүр сурах апп — HSK 1–9 өгөгдлийг database болон JSON болгох.

Эх: hsk/work/hsk*_src.json (албан ёсны жагсаалт) + hsk/work/v4/*.txt (засварласан утга, жишээ).
Гаралт (out/):
  seed.sql            D1-д оруулах INSERT-үүд (hsk_levels, products, vocabulary, vocab_senses, example_sentences)
  vocab-<lv>.json     түвшин бүрийн бүрэн өгөгдөл (апп-д өгөх хэлбэр)
  report.json         тоо, шалгалтын үр дүн
Ажиллуулах: python3 -I tools/build_data.py <hsk/work хавтас> <out хавтас>
"""
import json, os, re, sys, unicodedata, glob

WORK = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/hsk/work'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'out')
os.makedirs(OUT, exist_ok=True)

LEVELS = ['1', '2', '3', '4', '5', '6', '7-9']
EXPECT = {'1': 300, '2': 200, '3': 500, '4': 1000, '5': 1600, '6': 1800, '7-9': 5600}
# Данс файлын эхний үсэг → түвшин (main) ; x-файл → тухайн түвшний «шинэ утга»
PREFIX = {'d': '1', 'e': '2', 'f': '3', 'g': '4', 'h': '5', 'i': '6', 'k': '7-9', 'm': '7-9', 'n': '7-9', 'p': '7-9'}
XFILE = {'x2': '2', 'x3': '3', 'x4': '4', 'x5': '5', 'x6': '6', 'x79': '7-9'}
NOTE_RE = re.compile(r'\s*（[^（）]*утга нь[^（）]*хамаарна\.）')

PRODUCTS = [  # id, нэр, апп нээх эсэх, цахим номд багтах түвшин
    ('b1', 'HSK 1–4 (1-р боть)', 1, '1,2,3,4'),
    ('b2', 'HSK 5–6 (2-р боть)', 1, '5,6'),
    ('b3', 'HSK 7–9 I (3-р боть)', 1, '7-9:5401-8200'),
    ('b4', 'HSK 7–9 II (4-р боть)', 1, '7-9:8201-11000'),
    ('biz', 'Бизнесийн мэргэжлийн орчуулга', 1, ''),
    ('mine', 'Уул уурхайн мэргэжлийн толь', 0, ''),
    ('build', 'Барилга · Зам · Гүүрийн мэргэжлийн толь', 0, ''),
]


def base_level(lv):
    return lv.split('（')[0]


def plain_pinyin(p):
    s = unicodedata.normalize('NFD', p.replace('ü', 'v').replace('Ü', 'V'))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-zv]', '', s.lower())


def split_head(w):
    m = re.match(r'^(.*?)(\d+)$', w)
    return (m.group(1), int(m.group(2))) if m else (w, None)


def q(s):
    if s is None:
        return 'NULL'
    if isinstance(s, int):
        return str(s)
    return "'" + str(s).replace("'", "''") + "'"


src = {}
for f in sorted(glob.glob(os.path.join(WORK, 'hsk*_src.json'))):
    for e in json.load(open(f, encoding='utf-8')):
        src[e['n']] = e

problems = []
senses = []  # dict rows
order = {}
for path in sorted(glob.glob(os.path.join(WORK, 'v4', '*.txt'))):
    name = os.path.basename(path)[:-4]
    extra_lv = XFILE.get(name)
    if not extra_lv and name[0] not in PREFIX:
        continue
    for ln, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line.strip():
            continue
        p = line.split('|')
        if len(p) != 7:
            problems.append(f'{name}:{ln} талбарын тоо {len(p)}')
            continue
        n, pos, mn, expl, zh, py, tr = p
        n = int(n)
        if n not in src:
            problems.append(f'{name}:{ln} №{n} эх жагсаалтад алга')
            continue
        if pos == '—':  # «X утга нь HSK N-т хамаарна» гэсэн тэмдэглэл мөр
            continue
        note = ' '.join(m.strip('（）. ') for m in NOTE_RE.findall(expl)) or None
        expl = NOTE_RE.sub('', expl).strip()
        lv = extra_lv or base_level(src[n]['lv'])
        order[n] = order.get(n, 0) + 1
        senses.append(dict(vocab_id=n, ord=order[n], pos=pos, level=lv, is_extra=1 if extra_lv else 0,
                           mn=mn.strip(), expl=expl or None, note=note,
                           ex_zh=zh.strip() or None, ex_py=py.strip() or None, ex_mn=tr.strip() or None))

words = []
for n in sorted(src):
    e = src[n]
    hz, homo = split_head(e['w'])
    words.append(dict(id=n, level=base_level(e['lv']), level_raw=e['lv'], hanzi=hz, homograph=homo,
                      pinyin=e['py'], pinyin_plain=plain_pinyin(e['py']), pos_src=e['pos']))

# ---- шалгалт
by_level = {lv: [w for w in words if w['level'] == lv] for lv in LEVELS}
have = {s['vocab_id'] for s in senses if not s['is_extra']}
report = {'words': len(words), 'senses': len(senses), 'extra_senses': sum(s['is_extra'] for s in senses),
          'levels': {}, 'missing_main_sense': sorted(set(src) - have), 'problems': problems,
          'no_example': [(s['vocab_id'], s['pos']) for s in senses if not s['ex_zh']],
          'empty_explanation': sum(1 for s in senses if not s['expl'])}
for lv in LEVELS:
    ws = by_level[lv]
    report['levels'][lv] = {'words': len(ws), 'expected': EXPECT[lv], 'ok': len(ws) == EXPECT[lv],
                            'senses': sum(1 for s in senses if s['level'] == lv)}
report['ok'] = (len(words) == 11000 and not report['missing_main_sense'] and not problems
                and all(v['ok'] for v in report['levels'].values()))

# ---- JSON (апп-д өгөх хэлбэр): түвшин бүрд тухайн түвшний үгс + өмнөх үгсийн шинэ утга
wmap = {w['id']: w for w in words}
for lv in LEVELS:
    items = []
    ids = [w['id'] for w in by_level[lv]] + sorted({s['vocab_id'] for s in senses if s['is_extra'] and s['level'] == lv})
    for i in ids:
        w = wmap[i]
        ss = [s for s in senses if s['vocab_id'] == i and s['level'] == lv]
        items.append({'id': i, 'h': w['hanzi'], 'k': w['homograph'], 'p': w['pinyin'], 'q': w['pinyin_plain'],
                      'lv': w['level'], 'x': 1 if w['level'] != lv else 0,
                      's': [{'o': s['ord'], 'pos': s['pos'], 'mn': s['mn'], 'e': s['expl'], 'n': s['note'],
                             'z': s['ex_zh'], 'zp': s['ex_py'], 'zm': s['ex_mn']} for s in ss]})
    json.dump({'level': lv, 'count': len(by_level[lv]), 'items': items},
              open(os.path.join(OUT, f'vocab-{lv}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

demo = json.load(open(os.path.join(OUT, 'vocab-1.json'), encoding='utf-8'))
demo = {'level': '1', 'demo': True, 'count': 50, 'items': [i for i in demo['items'] if not i['x']][:50]}
json.dump(demo, open(os.path.join(OUT, 'vocab-demo.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# ---- seed.sql
L = ['-- Үгийн гүүр: HSK өгөгдөл (build_data.py-ээр үүсгэв). Гараар бүү засаарай.',
     'DELETE FROM example_sentences; DELETE FROM vocab_senses; DELETE FROM vocabulary; DELETE FROM hsk_levels; DELETE FROM products;']
for i, lv in enumerate(LEVELS):
    L.append(f"INSERT INTO hsk_levels(id,name,ord,word_count) VALUES({q(lv)},{q('HSK ' + lv.replace('-', '–'))},{i + 1},{EXPECT[lv]});")
for pid, title, ua, bl in PRODUCTS:
    L.append(f'INSERT INTO products(id,title,unlocks_app,book_levels) VALUES({q(pid)},{q(title)},{ua},{q(bl)});')
for w in words:
    L.append('INSERT INTO vocabulary(id,level,level_raw,hanzi,homograph,pinyin,pinyin_plain,pos_src) VALUES(' +
             ','.join(q(w[k]) for k in ['id', 'level', 'level_raw', 'hanzi', 'homograph', 'pinyin', 'pinyin_plain', 'pos_src']) + ');')
for sid, s in enumerate(senses, 1):
    L.append('INSERT INTO vocab_senses(id,vocab_id,ord,pos,level,is_extra,mn_meaning,explanation,later_note) VALUES(' +
             ','.join([str(sid)] + [q(s[k]) for k in ['vocab_id', 'ord', 'pos', 'level', 'is_extra', 'mn', 'expl', 'note']]) + ');')
    if s['ex_zh']:
        L.append(f"INSERT INTO example_sentences(sense_id,zh,pinyin,mn) VALUES({sid},{q(s['ex_zh'])},{q(s['ex_py'])},{q(s['ex_mn'])});")
L.append(f"INSERT OR REPLACE INTO meta(k,v) VALUES('data_version',{q(str(len(senses)) + '-' + str(len(words)))});")
open(os.path.join(OUT, 'seed.sql'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
json.dump(report, open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in report.items() if k not in ('no_example',)}, ensure_ascii=False)[:1500])
sys.exit(0 if report['ok'] else 1)
