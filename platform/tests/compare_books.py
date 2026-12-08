#!/usr/bin/env python3
"""Санамсаргүй 50 утгыг хэвлэлийн Word номтой тулгана (ханз, монгол утга, жишээ, орчуулга)."""
import json, os, random, re, sys, zipfile, glob
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out')
BOOKS = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/hsk/books'
text = ''
for f in sorted(glob.glob(os.path.join(BOOKS, 'HSK_*боть*.docx'))):
    x = zipfile.ZipFile(f).read('word/document.xml').decode()
    text += re.sub(r'<[^>]+>', '', re.sub(r'</w:p>', '\n', x))
norm = lambda s: re.sub(r'\s+', '', s.replace('&quot;', '"').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&apos;', "'"))
T = norm(text)
items = []
for f in glob.glob(os.path.join(OUT, 'vocab-*.json')):
    if 'demo' in f: continue
    for i in json.load(open(f, encoding='utf-8'))['items']:
        for s in i['s']: items.append((i, s))
random.seed(20261208); sample = random.sample(items, 50); bad = 0
for i, s in sample:
    miss = [k for k, v in [('ханз', i['h']), ('утга', s['mn']), ('жишээ', s['z']), ('орчуулга', s['zm'])] if v and norm(v) not in T]
    if miss: bad += 1; print('ЗӨРҮҮ', i['id'], i['h'], s['pos'], miss)
print(f'{50 - bad}/50 утга номтой таарав'); sys.exit(1 if bad else 0)
