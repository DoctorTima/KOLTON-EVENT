"""Kolton Event · админка сайта. Yandex Cloud Functions (Python 3.12) + YDB serverless + Object Storage.
POST (JSON в text/plain): вход, черновик, публикация, версии, фото, доступ. GET ?a=content — опубликованное содержимое (запасной путь).
Черновик и версии лежат в YDB, фото и опубликованный content/site.json — в бакете, откуда их читает сайт.
DGC Interactive, 2026.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

HI = '\uffff'
SESSION_DAYS = 30
INVITE_HOURS = 72
KEEP_VERSIONS = 60
SECTIONS = ('programs', 'stories', 'team', 'reviews')
LIMITS = {'programs': 200, 'stories': 120, 'team': 20, 'reviews': 100}
ORIGINS = tuple(os.environ.get('ORIGINS', '').split())


class ApiError(Exception):
    def __init__(self, code, **extra):
        super().__init__(code)
        self.code, self.extra = code, extra


# ───────────── База: таблица kv(ns, k, v) ─────────────

class YdbStore:
    def __init__(self):
        import ydb
        import ydb.iam
        self.ydb = ydb
        self.driver = ydb.Driver(endpoint=os.environ['YDB_ENDPOINT'], database=os.environ['YDB_DATABASE'],
                                 credentials=ydb.iam.MetadataUrlCredentials())
        self.driver.wait(timeout=10, fail_fast=True)
        self.pool = ydb.QuerySessionPool(self.driver)
        t = ydb.StructType()
        for c in ('ns', 'k', 'v'):
            t.add_member(c, ydb.PrimitiveType.Utf8)
        self.rows_t = ydb.ListType(t)

    def ensure(self):
        self.pool.execute_with_retries(
            'CREATE TABLE IF NOT EXISTS kv (ns Utf8 NOT NULL, k Utf8 NOT NULL, v Utf8, PRIMARY KEY (ns, k));')

    def run(self, fn, write=True):
        mode = self.ydb.QuerySerializableReadWrite() if write else self.ydb.QuerySnapshotReadOnly()
        return self.pool.retry_tx_sync(lambda tx: fn(YdbOps(self, tx)), tx_mode=mode)


class YdbOps:
    def __init__(self, store, tx):
        self.s, self.tx = store, tx

    def _q(self, q, p):
        out = []
        with self.tx.execute(q, p) as it:
            for rs in it:
                out.extend(rs.rows)
        return out

    def get(self, ns, k):
        rows = self._q('DECLARE $ns AS Utf8; DECLARE $k AS Utf8; SELECT v FROM kv WHERE ns = $ns AND k = $k;',
                       {'$ns': ns, '$k': k})
        return json.loads(rows[0]['v']) if rows else None

    def scan(self, ns):
        res, after = [], ''
        while True:
            rows = self._q('DECLARE $ns AS Utf8; DECLARE $a AS Utf8; SELECT k, v FROM kv '
                           'WHERE ns = $ns AND k > $a ORDER BY k LIMIT 200;', {'$ns': ns, '$a': after})
            res.extend((r['k'], json.loads(r['v'])) for r in rows)
            if len(rows) < 200:
                return res
            after = rows[-1]['k']

    def put(self, rows):
        rows = [{'ns': ns, 'k': k, 'v': json.dumps(v, ensure_ascii=False)} for ns, k, v in rows]
        self._q('DECLARE $rows AS List<Struct<ns: Utf8, k: Utf8, v: Utf8>>; '
                'UPSERT INTO kv SELECT * FROM AS_TABLE($rows);', {'$rows': (rows, self.s.rows_t)})

    def delete(self, ns, k):
        self._q('DECLARE $ns AS Utf8; DECLARE $k AS Utf8; DELETE FROM kv WHERE ns = $ns AND k = $k;',
                {'$ns': ns, '$k': k})


# ───────────── Хранилище файлов (S3, подпись v4 без библиотек) ─────────────

class Bucket:
    HOST = 'storage.yandexcloud.net'

    def __init__(self):
        self.name = os.environ['BUCKET']
        self.key, self.secret = os.environ['S3_KEY'], os.environ['S3_SECRET']

    def _req(self, method, path, body=b'', headers=None, query=''):
        now = datetime.now(timezone.utc)
        amz, day = now.strftime('%Y%m%dT%H%M%SZ'), now.strftime('%Y%m%d')
        uri = '/' + self.name + urllib.parse.quote(path)
        h = {k.lower(): v for k, v in (headers or {}).items()}
        h.update({'host': self.HOST, 'x-amz-date': amz, 'x-amz-content-sha256': hashlib.sha256(body).hexdigest()})
        names = sorted(h)
        canon = '\n'.join([method, uri, query, *(f'{n}:{h[n].strip()}' for n in names), '', ';'.join(names),
                           h['x-amz-content-sha256']])
        scope = f'{day}/ru-central1/s3/aws4_request'
        to_sign = '\n'.join(['AWS4-HMAC-SHA256', amz, scope, hashlib.sha256(canon.encode()).hexdigest()])
        k = ('AWS4' + self.secret).encode()
        for part in (day, 'ru-central1', 's3', 'aws4_request'):
            k = hmac.new(k, part.encode(), hashlib.sha256).digest()
        sig = hmac.new(k, to_sign.encode(), hashlib.sha256).hexdigest()
        h['authorization'] = (f'AWS4-HMAC-SHA256 Credential={self.key}/{scope}, SignedHeaders={";".join(names)}, '
                              f'Signature={sig}')
        del h['host']
        url = f'https://{self.HOST}{uri}' + ('?' + query if query else '')
        req = urllib.request.Request(url, data=body or None, headers=h, method=method)
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.read()

    def put(self, path, body, ctype, cache):
        self._req('PUT', '/' + path, body, {'Content-Type': ctype, 'Cache-Control': cache})


_store = _bucket = None
_lock = threading.Lock()


def store():
    global _store
    with _lock:
        if _store is None:
            _store = YdbStore()
        return _store


def bucket():
    global _bucket
    if _bucket is None:
        _bucket = Bucket()
    return _bucket


# ───────────── Проверка данных ─────────────

ID_RE = re.compile(r'^[a-z0-9][a-z0-9_-]{0,39}$')
KEY_RE = re.compile(r'^[a-z]+\.[A-Za-z0-9.]{1,30}$')
SRC_RE = re.compile(r'^(up/[a-z0-9]{8,40}|assets/(photos|video)/[\w.-]{1,80}|til[da][0-9a-f-]{30,40}/[\w.\- ()]{1,120})$')
POS_RE = re.compile(r'^\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$')
CTRL = re.compile('[\x00-\x08\x0b-\x1f\x7f\u2028\u2029]')


def s_(v, n, required=False):
    v = CTRL.sub('', str(v if v is not None else '')).replace('\r', '').strip()[:n]
    if required and not v:
        raise ApiError('empty')
    return v


def src_(v, required=False):
    if not v:
        if required:
            raise ApiError('photo')
        return None
    if not SRC_RE.match(str(v)):
        raise ApiError('photo')
    return str(v)


def pos_(v):
    return v if isinstance(v, str) and POS_RE.match(v) else '50% 50%'


def clean(section, i, v):
    """Только известные поля, ограниченная длина: лишнее из браузера в черновик не попадает."""
    if section == 'programs':
        if v.get('cat') not in ('kids', 'private', 'seasonal', 'shows'):
            raise ApiError('cat')
        o = {'id': i, 'cat': v['cat'], 'title': s_(v.get('title'), 90), 'text': s_(v.get('text'), 600),
             'price': s_(v.get('price'), 30) or None,
             'moods': [m for m in ('a', 't', 'c') if m in (v.get('moods') or [])],
             'aud': v.get('aud') if v.get('aud') in ('kids', 'adults', 'all') else 'all',
             'photo': src_(v.get('photo')), 'pos': pos_(v.get('pos'))}
    elif section == 'stories':
        sl = [{'src': src_(x.get('src'), True), 'cap': s_(x.get('cap'), 240), 'pos': pos_(x.get('pos')),
               **({'fit': 1} if x.get('fit') else {})} for x in (v.get('slides') or [])[:40]]
        cover = v.get('cover') if isinstance(v.get('cover'), int) else 0
        o = {'id': i, 'title': s_(v.get('title'), 90), 'sub': s_(v.get('sub'), 120), 'theme': s_(v.get('theme'), 60),
             'chip': s_(v.get('chip'), 24), 'tags': [s_(t, 24) for t in (v.get('tags') or [])[:8] if s_(t, 24)],
             'cover': max(0, min(cover, max(0, len(sl) - 1))), 'slides': sl}
        if v.get('video'):
            o.update(video=src_(v['video']), poster=src_(v.get('poster')), caption=s_(v.get('caption'), 240))
    elif section == 'team':
        o = {'id': i, 'name': s_(v.get('name'), 60), 'role': s_(v.get('role'), 90), 'text': s_(v.get('text'), 300),
             'photo': src_(v.get('photo')), 'pos': pos_(v.get('pos'))}
    else:
        o = {'id': i, 'name': s_(v.get('name'), 60), 'text': s_(v.get('text'), 900)}
    if v.get('hidden'):
        o['hidden'] = True
    return o


def contact_(k, v):
    v = s_(v, 80)
    ok = {'phone': r'^\+?[\d\s()\-]{7,24}$', 'telegram': r'^[A-Za-z0-9_]{4,32}$',
          'email': r'^[\w.+\-]+@[\w\-]+(\.[\w\-]+)+$'}.get(k)
    if not ok or not re.match(ok, v):
        raise ApiError('contact')
    return v


def ready(c):
    """Что нельзя публиковать: без названия или фото карточка на сайте сломается или пропадёт."""
    bad = []
    for p in c['programs']:
        if not p.get('hidden') and not p.get('title'):
            bad.append(['programs', p['id']])
    for x in c['stories']:
        if not x.get('hidden') and (not x.get('title') or not (x.get('video') or x.get('slides'))):
            bad.append(['stories', x['id']])
    for x in c['team']:
        if not x.get('hidden') and (not x.get('name') or not x.get('photo')):
            bad.append(['team', x['id']])
    for x in c['reviews']:
        if not x.get('hidden') and (not x.get('name') or not x.get('text')):
            bad.append(['reviews', x['id']])
    for s in ('programs', 'stories', 'team'):
        if not any(not x.get('hidden') for x in c[s]):
            bad.append([s, ''])
    return bad


# ───────────── Пользователи и вход ─────────────

def now():
    return int(time.time())


def sha(x):
    return hashlib.sha256(x.encode()).hexdigest()


def pw_hash(p, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + '$' + hashlib.scrypt(p.encode(), salt=bytes.fromhex(salt), n=2 ** 14, r=8, p=1).hex()


def pw_ok(p, h):
    return bool(h) and hmac.compare_digest(pw_hash(p, h.split('$')[0]), h)


DUMMY = '00' * 16 + '$' + '0' * 128


def limit(key, n, window):
    """Не больше n попыток за window секунд. Считает в базе, поэтому работает и при нескольких копиях функции."""
    k = f'{sha(key)[:32]}:{now() // window}'

    def tx(o):
        c = (o.get('rate', k) or 0) + 1
        o.put([('rate', k, c)])
        return c
    if store().run(tx) > n:
        raise ApiError('slow')


def new_session(o, uid):
    t = secrets.token_urlsafe(32)
    o.put([('sess', sha(t), {'u': uid, 'exp': now() + SESSION_DAYS * 86400})])
    return t


def pub_user(uid, u):
    return {'id': uid, 'name': u['name'], 'role': u['role']}


def auth(o, b, owner=False):
    t = b.get('t')
    s = o.get('sess', sha(t)) if isinstance(t, str) and t else None
    u = o.get('user', s['u']) if s and s['exp'] > now() else None
    if not u or u.get('off'):
        raise ApiError('auth')
    if owner and u['role'] != 'owner':
        raise ApiError('role')
    return s['u'], u


def a_login(b, ip):
    login, p = s_(b.get('login'), 40).lower(), str(b.get('pass') or '')[:200]
    limit('ip:' + ip, 40, 900)
    limit('login:' + login, 10, 900)
    u = store().run(lambda o: o.get('user', login), write=False) if ID_RE.match(login) else None
    good = pw_ok(p, (u or {}).get('pw') or DUMMY)
    if not u or not good or u.get('off'):
        raise ApiError('login')
    return {'token': store().run(lambda o: new_session(o, login)), 'user': pub_user(login, u)}


def a_invite(b, ip):
    limit('inv:' + ip, 40, 900)
    code = str(b.get('code') or '')[:80]
    v = store().run(lambda o: o.get('invite', sha(code)), write=False)
    u = store().run(lambda o: o.get('user', v['u']), write=False) if v and v['exp'] > now() else None
    if not u:
        raise ApiError('invite')
    return {'login': v['u'], 'name': u['name']}


def a_setpass(b, ip):
    limit('inv:' + ip, 40, 900)
    code, p = str(b.get('code') or '')[:80], str(b.get('pass') or '')[:200]
    if len(p) < 8:
        raise ApiError('weak')
    h = pw_hash(p)

    def tx(o):
        v = o.get('invite', sha(code))
        if not v or v['exp'] < now():
            raise ApiError('invite')
        u = o.get('user', v['u'])
        if not u or u.get('off'):
            raise ApiError('invite')
        for k, s in o.scan('sess'):      # старые входы этого человека закрываются
            if s['u'] == v['u'] or s['exp'] < now():
                o.delete('sess', k)
        u['pw'] = h
        o.put([('user', v['u'], u)])
        o.delete('invite', sha(code))
        return {'token': new_session(o, v['u']), 'user': pub_user(v['u'], u)}
    return store().run(tx)


def a_logout(b, ip):
    store().run(lambda o: o.delete('sess', sha(str(b.get('t') or ''))))
    return {}


def make_invite(o, uid):
    for k, v in o.scan('invite'):
        if v['u'] == uid or v['exp'] < now():
            o.delete('invite', k)
    code = secrets.token_urlsafe(24)
    o.put([('invite', sha(code), {'u': uid, 'exp': now() + INVITE_HOURS * 3600})])
    return code


def a_users(b, ip):
    def tx(o):
        auth(o, b, owner=True)
        inv = {v['u'] for _, v in o.scan('invite') if v['exp'] > now()}
        return {'users': [{**pub_user(k, u), 'ready': bool(u.get('pw')), 'off': bool(u.get('off')), 'invited': k in inv}
                          for k, u in o.scan('user')]}
    return store().run(tx, write=False)


def a_user_save(b, ip):
    """Новый человек или новая ссылка для входа тому, кто уже есть."""
    uid, name = s_(b.get('id'), 40).lower(), s_(b.get('name'), 40)

    def tx(o):
        auth(o, b, owner=True)
        u = o.get('user', uid) if ID_RE.match(uid) else None
        if b.get('new'):
            if not ID_RE.match(uid) or not name:
                raise ApiError('empty')
            if u:
                raise ApiError('exists')
            u = {'name': name, 'role': 'editor'}
        if not u:
            raise ApiError('nouser')
        u.pop('off', None)
        o.put([('user', uid, u)])
        return {'code': make_invite(o, uid)}
    return store().run(tx)


def a_user_off(b, ip):
    def tx(o):
        me, _ = auth(o, b, owner=True)
        uid = s_(b.get('id'), 40)
        u = o.get('user', uid)
        if not u or uid == me:
            raise ApiError('nouser')
        u['off'] = True
        u.pop('pw', None)
        o.put([('user', uid, u)])
        for ns in ('sess', 'invite'):
            for k, s in o.scan(ns):
                if s['u'] == uid:
                    o.delete(ns, k)
        return {}
    return store().run(tx)


# ───────────── Черновик ─────────────

def state(o):
    d, p = o.get('doc', 'draft'), o.get('doc', 'pub')
    return {'draft': d['c'], 'rev': d['rev'], 'pub': p['c'], 'pubInfo': {k: p[k] for k in ('n', 'at', 'by')},
            'media': os.environ.get('MEDIA_URL', '')}


def a_state(b, ip):
    def tx(o):
        uid, u = auth(o, b)
        return {**state(o), 'user': pub_user(uid, u)}
    return store().run(tx, write=False)


def apply_op(c, op):
    s, i, v = op.get('s'), str(op.get('id') or ''), op.get('v')
    if s == 'texts':
        if i not in c['texts'] or not KEY_RE.match(i):
            raise ApiError('key')
        c['texts'][i] = s_(v, 900, True)
    elif s == 'contacts':
        c['contacts'][i] = contact_(i, v)
    elif s == 'order':
        if i not in SECTIONS or not isinstance(v, list):
            raise ApiError('order')
        pos = {x: n for n, x in enumerate(v)}
        c[i].sort(key=lambda x: pos.get(x['id'], 10 ** 6))
    elif s in SECTIONS:
        if not ID_RE.match(i):
            raise ApiError('id')
        at = next((n for n, x in enumerate(c[s]) if x['id'] == i), None)
        if v is None:
            if at is not None:
                c[s].pop(at)
        else:
            x = clean(s, i, v)
            if at is not None:
                c[s][at] = x
            else:
                if len(c[s]) >= LIMITS[s]:
                    raise ApiError('many')
                c[s].insert(op['at'] if isinstance(op.get('at'), int) and 0 <= op['at'] <= len(c[s]) else len(c[s]), x)
    else:
        raise ApiError('section')


def a_patch(b, ip):
    """Правки по одной карточке: двое могут работать одновременно и не затирают друг друга."""
    ops, base, force = b.get('ops') or [], int(b.get('base') or 0), bool(b.get('force'))
    if not isinstance(ops, list) or len(ops) > 200:
        raise ApiError('many')

    def tx(o):
        uid, u = auth(o, b)
        d = o.get('doc', 'draft')
        if not force:
            for op in ops:
                m = d['meta'].get(f"{op.get('s')}/{op.get('id')}")
                if m and m['rev'] > base and m['u'] != uid and op.get('s') != 'order':
                    raise ApiError('conflict', name=m['name'], at=m['at'], s=op['s'], id=op['id'], **state(o))
        d['rev'] += 1
        for op in ops:
            apply_op(d['c'], op)
            d['meta'][f"{op['s']}/{op['id']}"] = {'rev': d['rev'], 'u': uid, 'name': u['name'], 'at': now()}
        other = any(m['rev'] > base and m['u'] != uid for m in d['meta'].values())
        o.put([('doc', 'draft', d)])
        return {'rev': d['rev'], **({'draft': d['c']} if other else {})}
    return store().run(tx)


# ───────────── Публикация и версии ─────────────

def push_site(c):
    bucket().put('content/site.json', json.dumps(c, ensure_ascii=False, separators=(',', ':')).encode(),
                 'application/json; charset=utf-8', 'no-cache')


def commit(o, c, uid, u, note):
    n = o.get('doc', 'pub')['n'] + 1
    p = {'n': n, 'at': now(), 'by': u['name'], 'c': c}
    o.put([('doc', 'pub', p), ('ver', f'{n:06d}', {**p, 'note': s_(note, 300)})])
    if n > KEEP_VERSIONS:
        o.delete('ver', f'{n - KEEP_VERSIONS:06d}')
    return p


def a_publish(b, ip):
    d = store().run(lambda o: (auth(o, b), o.get('doc', 'draft'))[1], write=False)
    if d['rev'] != b.get('rev'):      # пока человек смотрел, черновик изменил кто-то ещё
        raise ApiError('stale', **store().run(state, write=False))
    bad = ready(d['c'])
    if bad:
        raise ApiError('incomplete', items=bad)
    push_site(d['c'])

    def tx(o):
        uid, u = auth(o, b)
        commit(o, d['c'], uid, u, b.get('note'))
        return state(o)
    return store().run(tx)


def a_versions(b, ip):
    def tx(o):
        auth(o, b)
        return {'versions': [{k: v.get(k) for k in ('n', 'at', 'by', 'note')} for _, v in reversed(o.scan('ver'))]}
    return store().run(tx, write=False)


def a_version(b, ip):
    def tx(o):
        auth(o, b)
        v = o.get('ver', f"{int(b.get('n') or 0):06d}")
        if not v:
            raise ApiError('nover')
        return {'c': v['c']}
    return store().run(tx, write=False)


def a_restore(b, ip):
    """Вернуть прошлую версию сразу на сайт. Текущий черновик становится такой же версией."""
    n = int(b.get('n') or 0)
    c = a_version(b, ip)['c']
    push_site(c)

    def tx(o):
        uid, u = auth(o, b)
        commit(o, c, uid, u, f'Возврат к версии {n}')
        d = o.get('doc', 'draft')
        o.put([('doc', 'draft', {'rev': d['rev'] + 1, 'c': c, 'meta': {}})])
        return state(o)
    return store().run(tx)


# ───────────── Фото ─────────────

def a_upload(b, ip):
    store().run(lambda o: auth(o, b), write=False)
    limit('up:' + sha(b['t']), 600, 3600)
    parts = {}
    for k in ('l', 'm'):
        try:
            raw = base64.b64decode(b.get(k) or '', validate=True)
        except ValueError:
            raise ApiError('photo')
        if raw[:3] != b'\xff\xd8\xff' or not 500 < len(raw) < 2_400_000:
            raise ApiError('photo')
        parts[k] = raw
    i = datetime.now(timezone.utc).strftime('%y%m%d') + secrets.token_hex(8)
    for k, raw in parts.items():
        bucket().put(f'media/{i}-{k}.jpg', raw, 'image/jpeg', 'public, max-age=31536000, immutable')
    return {'src': 'up/' + i}


# ───────────── Установка (ключ есть только в Cloud Shell) ─────────────

def a_setup(b, ip):
    key = os.environ.get('SETUP_KEY') or ''
    if not key or not hmac.compare_digest(str(b.get('key') or ''), key):
        raise ApiError('auth')
    store().ensure()
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'default-content.json'), encoding='utf-8') as f:
        c0 = json.load(f)

    def tx(o):
        out = {}
        if not o.get('doc', 'pub'):
            p = {'n': 1, 'at': now(), 'by': 'DGC Interactive', 'c': c0}
            o.put([('doc', 'draft', {'rev': 1, 'c': c0, 'meta': {}}), ('doc', 'pub', p),
                   ('ver', '000001', {**p, 'note': 'Первая версия сайта'})])
            out['seeded'] = True
        else:                              # новые поля текстов после обновления сайта
            d = o.get('doc', 'draft')
            add = {k: v for k, v in c0['texts'].items() if k not in d['c']['texts']}
            if add:
                d['c']['texts'].update(add)
                o.put([('doc', 'draft', d)])
        if not o.get('user', 'tima'):
            o.put([('user', 'tima', {'name': 'Тимофей', 'role': 'owner'})])
        if not (o.get('user', 'tima') or {}).get('pw') or b.get('reset'):
            out['code'] = make_invite(o, 'tima')
        out['pub'] = o.get('doc', 'pub')['c']
        return out
    out = store().run(tx)
    push_site(out.pop('pub'))
    return out


ACTIONS = {n[2:]: f for n, f in list(globals().items()) if n.startswith('a_')}


def reply(code, obj, origin=''):
    allow = origin if origin in ORIGINS else (ORIGINS[0] if ORIGINS else '*')
    return {'statusCode': code, 'headers': {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
                                            'Access-Control-Allow-Origin': allow, 'Vary': 'Origin',
                                            'X-Content-Type-Options': 'nosniff'},
            'body': json.dumps(obj, ensure_ascii=False)}


def handler(event, context=None):
    h = {k.lower(): v for k, v in (event.get('headers') or {}).items()}
    origin = h.get('origin', '')
    ip = ((event.get('requestContext') or {}).get('identity') or {}).get('sourceIp') or ''
    b = {}
    try:
        if event.get('httpMethod') == 'GET':
            if (event.get('queryStringParameters') or {}).get('a') == 'content':
                r = reply(200, store().run(lambda o: o.get('doc', 'pub')['c'], write=False), origin)
                r['headers'].update({'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=60'})
                return r
            return reply(200, {'ok': True, 'service': 'kolton-admin'}, origin)
        if event.get('httpMethod') == 'OPTIONS':
            r = reply(200, {}, origin)
            r['headers'].update({'Access-Control-Allow-Methods': 'POST, GET', 'Access-Control-Allow-Headers': 'Content-Type'})
            return r
        body = event.get('body') or ''
        if event.get('isBase64Encoded'):
            body = base64.b64decode(body).decode('utf-8')
        b = json.loads(body)
        fn = ACTIONS.get(b.get('a')) if isinstance(b, dict) else None
        if not fn:
            raise ApiError('action')
        return reply(200, {'ok': True, **(fn(b, ip) or {})}, origin)
    except ApiError as e:
        return reply(200, {'ok': False, 'error': e.code, **e.extra}, origin)
    except Exception as e:  # noqa: BLE001 — человеку нужен ответ, подробности только с ключом установки
        traceback.print_exc()
        key = os.environ.get('SETUP_KEY') or ''
        det = {'detail': repr(e)[:600]} if key and isinstance(b, dict) and hmac.compare_digest(str(b.get('key') or ''), key) else {}
        return reply(200, {'ok': False, 'error': 'server', **det}, origin)
