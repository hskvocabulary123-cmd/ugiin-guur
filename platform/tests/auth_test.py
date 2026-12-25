#!/usr/bin/env python3
"""1-р үе шатны тест: бүртгэл, нэвтрэлт, эрх, код, hook, төхөөрөмж, админ.
python3 -I tests/auth_test.py <URL>   (орчны хувьсагч: ADMIN_KEY, HOOK_SECRET)
Анхаар: тестийн хэрэглэгчид (утас 8800xxxx) үүсгэнэ, төгсгөлд нь идэвхгүй болгоно."""
import hashlib, hmac, json, os, random, sys, time, urllib.request, urllib.error
BASE = sys.argv[1].rstrip('/'); KEY = os.environ['ADMIN_KEY']; HOOK = os.environ.get('HOOK_SECRET', '')
fails = 0
def check(name, ok, extra=''):
    global fails; fails += (not ok); print(('PASS ' if ok else 'FAIL ') + name + (('  ' + str(extra)) if not ok and extra != '' else ''))

class C:
    def __init__(s): s.cookie = None
    def req(s, path, body=None, headers=None, raw=None, method=None):
        h = {'user-agent': 'ugiin-guur-test', **(headers or {})}
        data = None
        if body is not None or raw is not None:
            data = raw if raw is not None else json.dumps(body).encode(); h.setdefault('content-type', 'application/json')
        if s.cookie: h['cookie'] = s.cookie
        r = urllib.request.Request(BASE + path, data=data, headers=h, method=method or ('POST' if data is not None else 'GET'))
        try:
            with urllib.request.urlopen(r, timeout=60) as x: st, hd, b = x.status, x.headers, x.read()
        except urllib.error.HTTPError as e: st, hd, b = e.code, e.headers, e.read()
        sc = hd.get('set-cookie')
        if sc and sc.startswith('ug_sess='):
            v = sc.split(';')[0]; s.cookie = None if v == 'ug_sess=' else v
        try: return st, json.loads(b or b'{}')
        except Exception: return st, {'_raw': b[:100]}

A = {'x-admin-key': KEY}
run = str(random.randint(100, 999))
ph = lambda i: f'8800{run}{i}'
dev = lambda i: f'testdevice{run}{i:02d}'

# --- бүртгэл, нэвтрэлт
u1 = C()
s, r = u1.req('/api/auth/register', {'phone': ph(1), 'name': 'Тест Нэг', 'password': 'short', 'device_id': dev(1)}); check('богино нууц үг → 400', s == 400 and r.get('error') == 'password')
s, r = u1.req('/api/auth/register', {'phone': '123', 'name': 'x', 'password': 'password123', 'device_id': dev(1)}); check('буруу утас → 400', s == 400)
s, r = u1.req('/api/auth/register', {'phone': ph(1), 'name': 'Тест Нэг', 'password': 'password123', 'device_id': dev(1)}); check('бүртгүүлэх → 201 + cookie', s == 201 and u1.cookie, r)
s, r = C().req('/api/auth/register', {'phone': ph(1), 'name': 'x', 'password': 'password123', 'device_id': dev(9)}); check('давхар утас → 409', s == 409)
s, r = u1.req('/api/me'); check('me: апп хаалттай, 1 профайл', s == 200 and r['access']['app'] is False and len(r['learners']) == 1, r)
s, r = u1.req('/api/vocab/1'); check('эрхгүй үгийн сан → 403', s == 403)
s, r = C().req('/api/vocab/1'); check('нэвтрээгүй үгийн сан → 401', s == 401)
s, r = C().req('/api/me'); check('нэвтрээгүй me → 401', s == 401)
s, r = C().req('/api/auth/login', {'phone': ph(1), 'password': 'wrongpass1', 'device_id': dev(2)}); check('буруу нууц үг → 401', s == 401)
s, r = u1.req('/api/auth/login', {'phone': ph(1), 'password': 'password123', 'device_id': 'x'}); check('буруу device_id → 400', s == 400)
s, r = u1.req('/api/activate', {'code': 'UG-AAAA-BBBB'}, headers={'origin': 'https://evil.example'}); check('өөр origin-оос POST → 403', s == 403)
s, r = u1.req('/api/activate', raw=b'code=x', headers={'content-type': 'application/x-www-form-urlencoded'}); check('JSON бус POST → 415', s == 415)

# --- hook → код → идэвхжүүлэх
def hook(body, secret=HOOK, ts=None):
    raw = json.dumps(body).encode(); ts = str(ts or int(time.time()))
    sig = hmac.new(secret.encode(), ts.encode() + b'.' + raw, hashlib.sha256).hexdigest()
    return C().req('/api/hooks/order-paid', raw=raw, headers={'x-ug-timestamp': ts, 'x-ug-signature': sig})
oid = f'TEST-{run}-1'
if HOOK:
    s, r = hook({'order_id': oid, 'phone': ph(1), 'items': {'b1': 1}, 'total': 45000}, secret='wrong-secret-wrong-secret-wrong'); check('hook буруу гарын үсэг → 401', s == 401)
    s, r = hook({'order_id': oid, 'phone': ph(1), 'items': {'b1': 1}, 'total': 45000}, ts=int(time.time()) - 3600); check('hook хуучин цаг → 401', s == 401)
    s, r = hook({'order_id': oid, 'phone': ph(1), 'name': 'Тест', 'items': {'b1': 1, 'b2': 1}, 'total': 89000, 'invoice_id': 'INV-T'}); code = r.get('code'); check('hook → код', s == 200 and code and code.startswith('UG-'), r)
    s, r = hook({'order_id': oid, 'phone': ph(1), 'items': {'b1': 1}, 'total': 45000}); check('hook давтан → ижил код', s == 200 and r.get('code') == code and r.get('duplicate'))
else:
    s, r = u1.req('/api/admin/codes', {'product_ids': ['b1', 'b2'], 'count': 1}, headers=A); code = r['codes'][0]
    print('SKIP hook (HOOK_SECRET алга) — админ кодоор орлуулав')
s, r = u1.req('/api/activate', {'code': code.lower().replace('-', ' ')}); check('код идэвхжүүлэх (жижиг үсэг, зайтай)', s == 200 and r['access']['app'] is True and set(r['products']) == {'b1', 'b2'}, r)
s, r = u1.req('/api/activate', {'code': code}); check('өөрийн кодыг дахин → 409', s == 409 and r['error'] == 'code_already_yours')
s, r = u1.req('/api/vocab/7-9'); check('эрхтэй: HSK 7–9 үгийн сан 5600', s == 200 and r.get('count') == 5600)
u2 = C(); u2.req('/api/auth/register', {'phone': ph(2), 'name': 'Тест Хоёр', 'password': 'password123', 'device_id': dev(3)})
s, r = u2.req('/api/activate', {'code': code}); check('бусдын ашигласан код → 409', s == 409 and r['error'] == 'code_used')
s, r = u2.req('/api/activate', {'code': 'UG-2222-2222'}); check('байхгүй код → 404', s == 404)

# --- зөвхөн уул уурхай/барилга → апп нээгдэхгүй
s, r = u2.req('/api/admin/codes', {'product_ids': ['mine', 'build'], 'count': 1}, headers=A); mcode = r['codes'][0]
s, r = u2.req('/api/activate', {'code': mcode}); check('уул уурхай + барилга → апп хаалттай хэвээр', s == 200 and r['access']['app'] is False and set(r['access']['books']) == {'mine', 'build'}, r)
s, r = u2.req('/api/vocab/1'); check('тэдгээр эрхээр үгийн сан → 403', s == 403)

# --- профайл хязгаар
for i in range(2): u1.req('/api/learners', {'nickname': f'Хүүхэд {i}'})
s, r = u1.req('/api/learners', {'nickname': 'Дөрөв'}); check('4 дэх профайл → 409', s == 409)

# --- төхөөрөмжийн хязгаар (2)
d2 = C(); s, r = d2.req('/api/auth/login', {'phone': ph(1), 'password': 'password123', 'device_id': dev(4)}); check('2 дахь төхөөрөмж', s == 200 and r['devices_signed_out'] == 0)
s, r = u1.req('/api/me'); check('эхний төхөөрөмж хэвээр', s == 200)
d3 = C(); s, r = d3.req('/api/auth/login', {'phone': ph(1), 'password': 'password123', 'device_id': dev(5)}); check('3 дахь төхөөрөмж → 1-ийг гаргав', s == 200 and r['devices_signed_out'] == 1, r)
s, _ = u1.req('/api/me'); s2, _ = d2.req('/api/me'); check('хамгийн удаан ашиглаагүй нэг нь гарсан', (s == 401) != (s2 == 401), (s, s2))

# --- админ
s, r = u1.req('/api/admin/users?q=' + ph(1)); check('энгийн хэрэглэгч админ API → 401', s == 401)
s, r = C().req('/api/admin/users?q=' + ph(1), headers=A); uid = r['users'][0]['id']; check('админ хайлт', s == 200 and r['users'][0]['phone'] == ph(1))
uid2 = C().req('/api/admin/users?q=' + ph(2), headers=A)[1]['users'][0]['id']
s, r = C().req('/api/admin/entitlements', {'user_id': uid2, 'product_id': 'b3', 'expires_at': '2027-01-01'}, headers=A); eid = r.get('id'); check('админ эрх нэмэх (хугацаатай)', s == 201)
s, r = u2.req('/api/me'); check('u2 апп нээгдэв', r['access']['app'] is True)
C().req(f'/api/admin/entitlements/{eid}/extend', {'expires_at': '2020-01-01'}, headers=A)
s, r = u2.req('/api/me'); check('хугацаа дууссан эрх → апп хаагдав', r['access']['app'] is False)
C().req(f'/api/admin/entitlements/{eid}/extend', {'expires_at': None}, headers=A)
C().req(f'/api/admin/entitlements/{eid}/revoke', {}, headers=A)
s, r = u2.req('/api/me'); check('хассан эрх → апп хаагдав', r['access']['app'] is False)
s, r = C().req(f'/api/admin/users/{uid2}/update', {'role': 'admin'}, headers=A)
s, r = u2.req(f'/api/admin/users/{uid}'); check('admin эрхтэй хэрэглэгч админ API ашиглана', s == 200 and r['user']['phone'] == ph(1))
s, r = C().req(f'/api/admin/users/{uid}/password', {'password': 'newpassword9'}, headers=A)
s, r = C().req('/api/auth/login', {'phone': ph(1), 'password': 'newpassword9', 'device_id': dev(6)}); check('админ нууц үг сэргээв', s == 200)
s, r = d3.req('/api/auth/logout', {}); s, r = d3.req('/api/me'); check('гарсны дараа → 401', s == 401)

# --- нууц үг таах хязгаар
x = C()
for i in range(8): x.req('/api/auth/login', {'phone': ph(3), 'password': 'wrongpass1', 'device_id': dev(7)})
s, r = x.req('/api/auth/login', {'phone': ph(3), 'password': 'wrongpass1', 'device_id': dev(7)}); check('олон буруу оролдлого → 429', s == 429)

# --- цэвэрлэх: тестийн хэрэглэгчдийг идэвхгүй болгох
for u in (uid, uid2): C().req(f'/api/admin/users/{u}/update', {'disabled': True, 'role': 'student'}, headers=A)
print('FAILS', fails); sys.exit(1 if fails else 0)
