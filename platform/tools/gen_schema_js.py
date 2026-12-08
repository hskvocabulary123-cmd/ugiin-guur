#!/usr/bin/env python3
"""schema.sql → worker/src/schema.js (Worker /api/admin/migrate ашиглана)."""
import json, os, re
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
s = open(os.path.join(H, 'schema.sql'), encoding='utf-8').read()
s = re.sub(r'--[^\n]*', '', s)
st = [re.sub(r'\s+', ' ', x).strip() for x in s.split(';')]
st = [x for x in st if x and not x.upper().startswith('PRAGMA')]
open(os.path.join(H, 'worker', 'src', 'schema.js'), 'w', encoding='utf-8').write(
    '// schema.sql-ээс автоматаар үүсгэв (tools/gen_schema_js.py). Гараар бүү засаарай.\nexport const SCHEMA = ' + json.dumps(st, ensure_ascii=False, indent=0) + ';\n')
print(len(st), 'statements')
