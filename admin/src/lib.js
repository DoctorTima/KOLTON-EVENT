// Данные, черновик, отправка на сервер, фото
import { useEffect, useState } from 'preact/hooks';
import fields from './fields.json';
import DEFAULT from './default-content.json';
export const FIELDS = fields;
export const CFG = Object.assign({ api: '', site: '../', demo: false, live: 'https://koltonevent.ru/' }, window.KE_ADMIN || {});
const abs = (u) => new URL(u, location.href.split('#')[0]).href;
export const SITE = abs(CFG.site);

export const CATS = [['kids', 'Детские'], ['private', 'Частные'], ['seasonal', 'Сезонные'], ['shows', 'Шоу']];
export const CAT = Object.fromEntries(CATS);
export const MOODS = [['a', 'Активное'], ['t', 'Театральное'], ['c', 'Творческое']];
export const AUD = [['kids', 'Дети'], ['adults', 'Взрослые'], ['all', 'Все']];
export const GROUPS = [['hero', 'Первый экран', '#top'], ['podbor', 'Умный подбор', '#podbor'], ['prog', 'Программы', '#programmy'], ['cats', 'Направления программ', '#programmy'], ['st', 'Праздники', '#istorii'], ['how', 'Как работаем', '#kak-rabotaem'], ['team', 'Команда', '#komanda'], ['pr', 'Принципы', '#komanda'], ['rev', 'Отзывы', '[aria-labelledby=reviews-title]'], ['ch', 'Фонд «Галчонок»', '#galchonok'], ['form', 'Заявка', '#zayavka'], ['foot', 'Подвал', 'footer']];
export const NAMES = { programs: ['Программы', 'Программа'], stories: ['Праздники', 'Праздник'], team: ['Команда', 'Человек'], reviews: ['Отзывы', 'Отзыв'] };

const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
export const clone = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c); };
export function when(ts) {
  const d = new Date(ts * 1000), n = new Date(), t = d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((day(n) - day(d)) / 864e5);
  return (k === 0 ? 'сегодня' : k === 1 ? 'вчера' : d.toLocaleDateString('ru', { day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() ? { year: 'numeric' } : {}) })) + ' в ' + t;
}

// ───── состояние ─────
export const S = { boot: 'load', user: null, draft: null, pub: null, pubInfo: null, rev: 0, save: 'ok', toast: null, conflict: null, media: '', preview: null, publish: false };
const subs = new Set();
export const emit = () => subs.forEach((f) => f());
export function useStore() { const [, f] = useState(0); useEffect(() => { const g = () => f((x) => x + 1); subs.add(g); return () => subs.delete(g); }, []); return S; }
let toastT;
export function toast(text, action, ms) { clearTimeout(toastT); S.toast = text ? { text, action, k: Date.now() } : null; emit(); if (text) toastT = setTimeout(() => { S.toast = null; emit(); }, ms || (action ? 8000 : 3600)); }

// ───── связь с сервером ─────
let token = ls.get('ke_token');
export async function call(a, data) {
  if (CFG.demo) return demo(a, data || {});
  let r;
  try { r = await fetch(CFG.api, { method: 'POST', body: JSON.stringify({ a, t: token, ...data }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).then((x) => x.json()); } catch (e) { r = { ok: false, error: 'net' }; }
  if (r.error === 'auth' && S.boot === 'ready') { S.boot = 'login'; S.user = null; emit(); }
  return r;
}
export const ERR = { net: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', server: 'На сервере что-то пошло не так. Попробуйте ещё раз через минуту.', login: 'Логин или пароль не подошли. Проверьте раскладку и попробуйте ещё раз.', slow: 'Слишком много попыток. Подождите 15 минут.', invite: 'Ссылка уже использована или устарела. Попросите новую у Тимофея.', weak: 'Нужно хотя бы 8 знаков.', photo: 'Фото не загрузилось. Попробуйте JPG или PNG.', exists: 'Такой логин уже есть.', many: 'Слишком много карточек в разделе.', empty: 'Заполните поле.', role: 'Доступ к этому разделу есть только у владельца.' };
export const errText = (r) => ERR[r && r.error] || ERR.server;

export function enter(r) { if (r.token) { token = r.token; if (!CFG.demo) ls.set('ke_token', token); } return load(); }
export async function load() {
  if (!CFG.demo && (!token || /invite=/.test(location.hash))) { S.boot = 'login'; return emit(); }
  if (CFG.demo && !S.user && S.boot === 'load') { S.boot = 'login'; return emit(); }
  const r = await call('state');
  if (!r.ok) { S.boot = r.error === 'auth' ? 'login' : 'error'; return emit(); }
  Object.assign(S, { draft: r.draft, pub: r.pub, pubInfo: r.pubInfo, rev: r.rev, user: r.user, media: r.media, boot: 'ready' });
  // правки, которые не успели уйти в прошлый раз
  try { const p = JSON.parse(ls.get('ke_pending') || 'null'); if (p && p.u === S.user.id) { p.ops.forEach((op) => { local(op); pend.set(op.s + '/' + op.id, op); }); if (pend.size) schedule(300); } } catch (e) {}
  emit();
}
export async function logout() { await flush(); call('logout'); token = null; ls.set('ke_token', null); ls.set('ke_pending', null); pend.clear(); Object.assign(S, { boot: 'login', user: null, draft: null }); location.hash = '#/'; emit(); }

// ───── черновик: правка видна сразу, на сервер уходит через секунду ─────
const pend = new Map(); let timer, flying = null, force = false;
function local(op) {
  const c = S.draft, { s, id, v } = op;
  if (s === 'texts') c.texts[id] = v; else if (s === 'contacts') c.contacts[id] = v;
  else if (s === 'order') { const p = new Map(v.map((x, i) => [x, i])); c[id] = [...c[id]].sort((a, b) => (p.get(a.id) ?? 1e6) - (p.get(b.id) ?? 1e6)); }
  else { const i = c[s].findIndex((x) => x.id === id); if (v === null) { if (i >= 0) c[s] = c[s].filter((x) => x.id !== id); } else if (i >= 0) { c[s] = c[s].slice(); c[s][i] = v; } else { c[s] = c[s].slice(); c[s].splice(op.at ?? c[s].length, 0, v); } }
}
const keep = () => ls.set('ke_pending', pend.size && S.user ? JSON.stringify({ u: S.user.id, ops: [...pend.values()] }) : null);
const schedule = (ms) => { clearTimeout(timer); timer = setTimeout(flush, ms); };
export function put(s, id, v, at) {
  const op = { s, id, v, ...(at != null ? { at } : {}) }, k = s + '/' + id, was = pend.get(k);
  if (was && was.at != null && v !== null && op.at == null) op.at = was.at;
  local(op); pend.delete(k); pend.set(k, op); keep(); S.save = 'wait'; emit(); schedule(900);
}
export const find = (s, id) => S.draft && S.draft[s].find((x) => x.id === id);
export const upd = (s, id, patch) => put(s, id, { ...find(s, id), ...patch });
export const reorder = (s, ids) => put('order', s, ids);
export function removeItem(s, id) {
  const at = S.draft[s].findIndex((x) => x.id === id), v = S.draft[s][at];
  put(s, id, null);
  toast((NAMES[s][1]) + ' «' + (v.title || v.name || 'Без названия') + '» — в черновике больше нет', { label: 'Вернуть', run: () => { put(s, id, v, at); toast('Вернули на место'); } });
}
export async function flush() {
  clearTimeout(timer);
  if (flying) { await flying; }
  if (!pend.size || !S.draft) return true;
  const ops = [...pend.values()]; S.save = 'send'; emit();
  flying = call('patch', { base: S.rev, ops, force });
  const r = await flying; flying = null;
  if (r.ok) {
    force = false; ops.forEach((op) => { const k = op.s + '/' + op.id; if (pend.get(k) === op) pend.delete(k); });
    S.rev = r.rev; if (r.draft) { S.draft = r.draft; pend.forEach(local); }
    keep(); S.save = pend.size ? 'wait' : 'ok'; emit(); if (pend.size) schedule(400); return !pend.size;
  }
  if (r.error === 'conflict') { S.conflict = { ...r, ops }; S.save = 'conflict'; emit(); return false; }
  if (r.error === 'net' || r.error === 'server') { S.save = 'offline'; emit(); schedule(6000); return false; }
  // сервер не принял правку: показываем и берём его вариант, чтобы экран не врал
  if (r.error !== 'auth') { pend.clear(); keep(); toast('Правка не сохранилась. ' + errText(r)); const q = await call('state'); if (q.ok) Object.assign(S, { draft: q.draft, pub: q.pub, pubInfo: q.pubInfo, rev: q.rev }); S.save = 'ok'; emit(); }
  return false;
}
export function resolveConflict(mine) {
  const c = S.conflict; S.conflict = null;
  if (mine) { force = true; schedule(0); emit(); return; }
  pend.delete(c.s + '/' + c.id); S.draft = c.draft; S.rev = c.rev; S.pub = c.pub; S.pubInfo = c.pubInfo; pend.forEach(local); keep(); S.save = pend.size ? 'wait' : 'ok'; emit(); schedule(0);
}
addEventListener('beforeunload', (e) => { if (pend.size && !CFG.demo) { flush(); e.preventDefault(); e.returnValue = ''; } });
addEventListener('online', () => pend.size && flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) pend.size && flush(); else if (S.boot === 'ready' && !pend.size && !flying && !CFG.demo) call('state').then((q) => { if (q.ok && !pend.size && q.rev !== S.rev) { Object.assign(S, { draft: q.draft, pub: q.pub, pubInfo: q.pubInfo, rev: q.rev }); emit(); } }); });

// ───── что изменилось относительно сайта ─────
const FL = { title: 'название', text: 'текст', price: 'цена', cat: 'направление', moods: 'характер', aud: 'для кого', photo: 'фото', pos: 'кадр', sub: 'подзаголовок', theme: 'тема', chip: 'ярлык', tags: 'что делали', cover: 'обложка', slides: 'фото', name: 'имя', role: 'роль', caption: 'подпись' };
export function changes() {
  const a = S.pub, b = S.draft, out = []; if (!a || !b) return out;
  for (const s of ['stories', 'programs', 'team', 'reviews']) {
    const A = new Map(a[s].map((x) => [x.id, x])), B = new Map(b[s].map((x) => [x.id, x]));
    b[s].forEach((x) => { const o = A.get(x.id), nm = x.title || x.name || 'Без названия';
      if (!o) { if (x.title || x.name || x.text || x.photo || (x.slides || []).length) out.push({ s, id: x.id, kind: 'new', name: nm, note: x.hidden ? 'скрыто' : 'новое' }); return; }
      if (same(o, x)) return;
      const f = [...new Set(Object.keys(FL).filter((k) => !same(o[k] ?? null, x[k] ?? null)).map((k) => FL[k]))];
      const h = !!o.hidden !== !!x.hidden ? [x.hidden ? 'скрыто с сайта' : 'снова на сайте'] : [];
      out.push({ s, id: x.id, kind: 'edit', name: nm, note: s === 'programs' && !same(o.price, x.price) && f.length === 1 && !h.length ? priceText(o.price) + ' → ' + priceText(x.price) : [...h, ...f].join(', ') }); });
    a[s].forEach((x) => { if (!B.has(x.id)) out.push({ s, id: x.id, kind: 'del', name: x.title || x.name, note: 'удалено' }); });
    const oa = a[s].filter((x) => B.has(x.id)).map((x) => x.id), ob = b[s].filter((x) => A.has(x.id)).map((x) => x.id);
    if (!same(oa, ob)) out.push({ s: 'order', id: s, kind: 'edit', name: NAMES[s][0], note: 'порядок' });
  }
  FIELDS.forEach((f) => { if ((a.texts[f.key] ?? f.def) !== b.texts[f.key]) out.push({ s: 'texts', id: f.key, kind: 'edit', name: GROUPS.find((g) => g[0] === f.group)[1], note: f.label.toLowerCase() }); });
  [['phone', 'телефон'], ['telegram', 'Telegram'], ['email', 'почта']].forEach(([k, l]) => { if (a.contacts[k] !== b.contacts[k]) out.push({ s: 'contacts', id: k, kind: 'edit', name: 'Контакты', note: l }); });
  return out;
}
export function revert(ch) {
  const { s, id, kind } = ch, a = S.pub;
  if (s === 'texts' || s === 'contacts') put(s, id, a[s][id]);
  else if (s === 'order') put('order', id, a[id].map((x) => x.id));
  else if (kind === 'new') put(s, id, null);
  else put(s, id, clone(a[s].find((x) => x.id === id)), kind === 'del' ? a[s].findIndex((x) => x.id === id) : undefined);
}
export function problems() {
  const c = S.draft, out = [], vis = (s) => c[s].filter((x) => !x.hidden);
  vis('stories').forEach((x) => { const m = [!x.title && 'название', !x.video && !x.slides.length && 'хотя бы одно фото'].filter(Boolean); if (m.length) out.push({ s: 'stories', id: x.id, name: x.title || 'Новый праздник', need: m }); });
  vis('programs').forEach((x) => { const m = [!x.title && 'название', !x.text && 'описание', !x.moods.length && 'характер'].filter(Boolean); if (m.length) out.push({ s: 'programs', id: x.id, name: x.title || 'Новая программа', need: m }); });
  vis('team').forEach((x) => { const m = [!x.name && 'имя', !x.photo && 'фото'].filter(Boolean); if (m.length) out.push({ s: 'team', id: x.id, name: x.name || 'Новый человек', need: m }); });
  vis('reviews').forEach((x) => { const m = [!x.name && 'имя', !x.text && 'текст'].filter(Boolean); if (m.length) out.push({ s: 'reviews', id: x.id, name: x.name || 'Новый отзыв', need: m }); });
  [['stories', 'праздник'], ['programs', 'программа'], ['team', 'человек']].forEach(([s, w]) => { if (!vis(s).length) out.push({ s, id: '', name: NAMES[s][0], need: ['на сайте должен остаться хотя бы один ' + w] }); });
  return out;
}
export async function publish() {
  if (!(await flush())) return { ok: false, error: S.conflict ? 'conflict' : 'net' };
  const note = changes().slice(0, 6).map((c) => (c.s === 'texts' ? 'Текст: ' : '') + c.name + (c.note ? ' (' + c.note + ')' : '')).join('; ').slice(0, 290);
  const r = await call('publish', { rev: S.rev, note });
  if (r.draft) { Object.assign(S, { draft: r.draft, pub: r.pub, pubInfo: r.pubInfo, rev: r.rev }); emit(); }
  return r;
}

// ───── цена ─────
export const priceParts = (p) => { if (!p) return { mode: 'none', n: '' }; const m = /^от\s+(.*)$/.exec(p); return m ? { mode: 'from', n: m[1] } : { mode: 'exact', n: p }; };
export const priceJoin = (mode, n) => { const d = String(n).replace(/\D/g, '').replace(/^0+/, ''); const v = d.replace(/\B(?=(\d{3})+$)/g, ' '); return mode === 'none' || !v ? null : (mode === 'from' ? 'от ' : '') + v; };
export const priceText = (p) => (p ? p + ' ₽' : 'по запросу');

// ───── фото ─────
const mem = {}; // демо: фото живут в памяти страницы
export function photo(src, w) {
  if (!src) return ''; if (/^(https?:|blob:|data:)/.test(src)) return src;
  if (src.startsWith('up/')) return mem[src] || S.media + src.slice(3) + (w <= 800 ? '-m' : '-l') + '.jpg';
  if (src.startsWith('assets/')) return SITE + src;
  if (CFG.stock) return SITE + CFG.stock[[...src].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % CFG.stock.length]; // закрытое демо: чужие адреса там не открываются
  const i = src.indexOf('/'); return 'https://thb.tildacdn.com/' + src.slice(0, i) + '/-/resize/' + w + 'x' + src.slice(i);
}
async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
  const u = URL.createObjectURL(file);
  try { const im = new Image(); im.src = u; await im.decode(); return im; } catch (e) { throw new Error(/heic|heif/i.test(file.type + file.name) ? 'heic' : 'photo'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
}
function shrink(im, W, H, q, cap) {
  const w0 = im.width || im.naturalWidth, h0 = im.height || im.naturalHeight, k = Math.min(1, W / w0, H / h0), c = document.createElement('canvas');
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
  return new Promise((ok, no) => { const go = (qq) => c.toBlob((b) => (!b ? no(new Error('photo')) : b.size > cap && qq > 0.5 ? go(qq - 0.1) : ok(b)), 'image/jpeg', qq); go(q); });
}
const b64 = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
// уменьшаем на устройстве: место съёмки и другие служебные данные из файла при этом исчезают
export async function upload(file) {
  if (file.size > 60e6) throw new Error('big');
  const im = await decode(file), l = await shrink(im, 1500, 2100, 0.84, 1.6e6), m = await shrink(im, 720, 1280, 0.8, 5e5); if (im.close) im.close();
  if (CFG.demo) { const s = 'up/' + uid('d').padEnd(10, '0'); mem[s] = URL.createObjectURL(l); await new Promise((r) => setTimeout(r, 500)); return s; }
  const r = await call('upload', { l: await b64(l), m: await b64(m) }); if (!r.ok) throw new Error(r.error); return r.src;
}
export const upErr = (e) => ({ heic: 'Формат HEIC этот браузер не открывает. Сохраните фото как JPG.', big: 'Файл больше 60 МБ. Возьмите поменьше.', net: 'Нет связи. Повторите, когда появится интернет.' }[e.message] || ERR.photo);
export const forPreview = (c) => { const x = clone(c), f = (v) => (v && (v.startsWith('up/') || (CFG.stock && v.startsWith('til'))) ? photo(v, 1400) : v); x.stories.forEach((s) => s.slides.forEach((p) => { p.src = f(p.src); })); x.programs.forEach((p) => { p.photo = f(p.photo); }); x.team.forEach((p) => { p.photo = f(p.photo); }); return x; };

// ───── демо: тот же порядок действий без сервера ─────
const D = { rev: 1, n: 1, draft: clone(DEFAULT), vers: null, users: [{ id: 'tima', name: 'Тимофей', role: 'owner', ready: true }, { id: 'sasha', name: 'Саша', role: 'editor', ready: true }, { id: 'egor', name: 'Егор', role: 'editor', ready: false, invited: true }] };
async function demo(a, b) {
  await new Promise((r) => setTimeout(r, 250)); const t = Math.floor(Date.now() / 1000);
  if (!D.vers) D.vers = [{ n: 1, at: t - 86400, by: 'DGC Interactive', note: 'Первая версия сайта', c: clone(DEFAULT) }];
  const st = () => ({ ok: true, draft: clone(D.draft), rev: D.rev, pub: clone(D.vers[0].c), pubInfo: { n: D.vers[0].n, at: D.vers[0].at, by: D.vers[0].by }, media: '', user: { id: 'tima', name: 'Тимофей', role: 'owner' } });
  const rel = (c, note) => { D.vers.unshift({ n: ++D.n, at: t, by: 'Тимофей', note, c: clone(c) }); };
  switch (a) {
    case 'login': return { ok: true, token: 'demo' };
    case 'state': return st();
    case 'patch': { const keepS = S.draft; S.draft = D.draft; b.ops.forEach((o) => local(clone(o))); D.draft = clone(S.draft); S.draft = keepS; return { ok: true, rev: ++D.rev }; }
    case 'publish': rel(D.draft, b.note); return st();
    case 'versions': return { ok: true, versions: D.vers.map(({ c, ...x }) => x) };
    case 'version': return { ok: true, c: clone(D.vers.find((x) => x.n === b.n).c) };
    case 'restore': D.draft = clone(D.vers.find((x) => x.n === b.n).c); D.rev++; rel(D.draft, 'Возврат к версии ' + b.n); return st();
    case 'users': return { ok: true, users: clone(D.users) };
    case 'user_save': { let u = D.users.find((x) => x.id === b.id); if (b.new && u) return { ok: false, error: 'exists' }; if (!u) D.users.push(u = { id: b.id, name: b.name, role: 'editor' }); u.invited = true; u.off = false; return { ok: true, code: 'demo-' + b.id }; }
    case 'user_off': { const u = D.users.find((x) => x.id === b.id); u.off = true; u.ready = false; return { ok: true }; }
    default: return { ok: true };
  }
}
