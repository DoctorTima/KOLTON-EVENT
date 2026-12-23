import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import css from './style.css';
import { S, CFG, SITE, useStore, load, enter, logout, call, errText, changes, problems, publish, flush, resolveConflict, plural, when, emit, revert, toast } from './lib.js';
import { Icon, Btn, Field, Dialog, Toast, Preview, look } from './ui.jsx';
import { Home, Stories, StoryEdit, Programs, Prices, ProgramEdit, Texts, People, PersonEdit, Reviews, ReviewEdit, Contacts, History, Access, ChangeList, go } from './pages.jsx';

const route = () => { const h = location.hash.replace(/^#\/?/, '').split('/'); return { p: h[0] || 'home', id: h[1] ? decodeURIComponent(h[1]) : null }; };
const nav = () => { const d = S.draft; return [['#/stories', 'party', 'Праздники', d.stories.length], ['#/programs', 'list', 'Программы', d.programs.length], ['#/texts', 'text', 'Тексты', ''], ['#/team', 'team', 'Команда', d.team.length], ['#/reviews', 'quote', 'Отзывы', d.reviews.length], ['#/contacts', 'phone', 'Контакты', '']]; };
const nav2 = () => [['#/history', 'clock', 'История', ''], ...(S.user.role === 'owner' ? [['#/access', 'key', 'Доступ', '']] : [])];
const Mark = ({ s = 40 }) => <img class="mark" src={SITE + 'assets/kolton-mark.svg'} width={s} height={s} alt="" />;

function Login() {
  const inv = /invite=([\w-]+)/.exec(location.hash), [who, setWho] = useState(inv ? null : false), [f, setF] = useState({ login: '', pass: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  useEffect(() => { if (inv) call('invite', { code: inv[1] }).then((r) => (r.ok && r.login ? (setWho(r), setF({ login: r.login, pass: '' })) : (setWho(false), setErr(errText(r))))); }, []);
  const send = async (e) => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); const r = who ? await call('setpass', { code: inv[1], pass: f.pass }) : await call('login', { login: f.login.trim(), pass: f.pass }); if (!r.ok) { setBusy(false); return setErr(errText(r)); } if (who) history.replaceState(null, '', location.pathname + location.search + '#/'); await enter(r); setBusy(false); };
  return <main class="login"><form onSubmit={send}><Mark s={72} /><h1>{who ? 'Здравствуйте, ' + who.name + '!' : 'Kolton Event'}</h1><p>{who ? 'Придумайте пароль. Дальше вы будете входить с ним и логином ниже.' : CFG.demo ? 'Это демонстрация: пробуйте всё подряд, на сайт ничего не попадёт. После перезагрузки страницы правки сбросятся.' : 'Вход для команды: здесь меняют сайт.'}</p>
    {!CFG.demo && <><Field label="Логин" name="username" autocomplete="username" autocapitalize="none" spellcheck={false} readonly={!!who} value={f.login} onInput={(v) => setF({ ...f, login: v })} />
      <Field label={who ? 'Новый пароль' : 'Пароль'} name="password" type={show ? 'text' : 'password'} autocomplete={who ? 'new-password' : 'current-password'} value={f.pass} onInput={(v) => setF({ ...f, pass: v })} hint={who ? 'Не короче 8 знаков' : ''} after={<button type="button" class="lnk" onClick={() => setShow(!show)}>{show ? 'Скрыть' : 'Показать'}</button>} /></>}
    {err && <p class="f-h bad" role="alert">{err}</p>}
    <Btn kind="navy" type="submit" class="b-big" busy={busy} disabled={!CFG.demo && (!f.login || !f.pass || who === null)}>{who ? 'Сохранить и войти' : CFG.demo ? 'Открыть демо' : 'Войти'}</Btn>
    {!who && !CFG.demo && <p class="mute">Забыли пароль? Тимофей пришлёт новую ссылку для входа.</p>}</form></main>;
}

const Saved = () => { const t = { ok: ['check', 'Черновик сохранён'], wait: ['cloud', 'Сохраняем…'], send: ['cloud', 'Сохраняем…'], offline: ['warn', 'Нет связи. Правки сохранены на этом устройстве'], conflict: ['warn', 'Нужно ваше решение'] }[S.save]; return <span class={'saved ' + S.save} role="status"><Icon n={t[0]} s={18} />{t[1]}</span>; };

function Publish() {
  const [st, setSt] = useState('ask'), ch = changes(), bad = problems(), close = () => { S.publish = false; emit(); };
  const run = async () => { setSt('busy'); const r = await publish(); if (r.ok) return setSt('done'); if (r.error === 'conflict') return close(); setSt(r.error === 'stale' ? 'stale' : 'err:' + errText(r)); };
  if (st === 'done') return <Dialog key="ok" open onClose={close} title="Опубликовано" cls="dlg-ok" foot={<><span class="grow" /><Btn onClick={close}>Готово</Btn>{!CFG.demo && <Btn kind="navy" icon="site" href={CFG.live} target="_blank" rel="noopener">Открыть сайт</Btn>}</>}><p class="big-ok"><Icon n="check" s={30} /></p><p>{CFG.demo ? 'В рабочей версии гости увидели бы это сразу.' : 'Гости уже видят новую версию. Если сайт был открыт, обновите страницу.'}</p><p class="mute">Прошлая версия лежит в «Истории».</p></Dialog>;
  return <Dialog open onClose={close} title="Опубликовать на сайт" foot={<><Btn icon="eye" onClick={() => { close(); look({}); }}>Посмотреть</Btn><span class="grow" /><Btn kind="red" busy={st === 'busy'} disabled={!!bad.length || !ch.length} onClick={run}>Опубликовать</Btn></>}>
    {bad.length > 0 && <div class="stop"><h3>Сначала нужно дозаполнить</h3><ul>{bad.map((b) => <li key={b.s + b.id}><a href={'#/' + b.s + (b.id ? '/' + b.id : '')} onClick={close}>{b.name}</a><small>{b.id ? 'не хватает: ' + b.need.join(', ') : b.need[0]}</small></li>)}</ul><p class="mute">Или выключите у карточки «Показывать на сайте».</p></div>}
    {st === 'stale' && <p class="f-h bad" role="alert">Пока вы смотрели, черновик изменил кто-то из команды. Проверьте список ещё раз.</p>}{st.startsWith('err') && <p class="f-h bad" role="alert">{st.slice(4)}</p>}
    {ch.length ? <><p>{plural(ch.length, 'правка появится', 'правки появятся', 'правок появятся')} на сайте сразу:</p><ChangeList list={ch} undo onGo={close} /></> : <p>Неопубликованных правок нет.</p>}</Dialog>;
}

function App() {
  useStore(); const [r, setR] = useState(route()), main = useRef(), first = useRef(true);
  useEffect(() => { load(); const f = () => { setR(route()); S.preview = null; }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (S.boot !== 'ready') return; if (first.current) { first.current = false; return; } if (r.p !== 'texts') scrollTo(0, 0); const h = main.current && main.current.querySelector('h1'); h && h.focus({ preventScroll: true }); const t = h ? h.textContent : ''; document.title = (t ? t + ' · ' : '') + 'Kolton Event'; }, [r.p, r.id]);
  if (S.boot === 'load') return <div class="boot"><Mark s={72} /><i class="spin" /></div>;
  if (S.boot === 'error') return <div class="boot"><Mark s={72} /><p>Не получается связаться с сервером.</p><Btn kind="navy" onClick={() => { S.boot = 'load'; emit(); load(); }}>Попробовать ещё раз</Btn></div>;
  if (S.boot === 'login') return <><Login /><Toast /></>;
  const { p, id } = r, n = changes().length, N = nav(), N2 = nav2(), at = p === 'prices' ? 'programs' : p;
  const page = { home: () => <Home nav={[...N, ...N2]} />, stories: () => (id ? <StoryEdit id={id} key={id} /> : <Stories />), programs: () => (id ? <ProgramEdit id={id} key={id} /> : <Programs />), prices: () => <Prices />, texts: () => <Texts id={id} />, team: () => (id ? <PersonEdit id={id} key={id} /> : <People />), reviews: () => (id ? <ReviewEdit id={id} key={id} /> : <Reviews />), contacts: () => <Contacts />, history: () => <History />, access: () => <Access /> }[p] || (() => <Home nav={[...N, ...N2]} />);
  const A = ([h, i, t, c]) => <a href={h} key={h} aria-current={h === '#/' + at ? 'page' : undefined}><Icon n={i} /><span>{t}</span>{c !== '' && <small>{c}</small>}</a>, c = S.conflict;
  const pub = <Btn kind="red" class="b-pub" disabled={!n} onClick={() => { S.publish = true; emit(); }}>{n ? <>Опубликовать<em>{n}</em></> : 'Всё опубликовано'}</Btn>;
  return <div class="app"><a class="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current.focus(); }}>К содержимому</a>
    <aside class="side"><a class="logo" href="#/" aria-label="Обзор"><Mark /><span>KOLTON <i>EVENT</i></span></a><nav aria-label="Разделы">{A(['#/home', 'home', 'Обзор', ''])}{N.map(A)}</nav><nav class="n2" aria-label="Служебное">{N2.map(A)}</nav>
      <div class="me"><span><b>{S.user.name}</b><small>{CFG.demo ? 'демо' : 'логин ' + S.user.id}</small></span><Btn kind="ghost" icon="out" aria-label="Выйти" title="Выйти" onClick={logout} /></div></aside>
    <div class="col"><header class="top">{p === 'home' ? <span class="t-logo"><Mark s={36} /></span> : <a class="t-back" href={id && p !== 'texts' ? '#/' + p : '#/'} aria-label="Назад"><Icon n="back" /></a>}<Saved /><span class="grow" /><Btn icon="eye" class="t-look" aria-label="Посмотреть сайт" onClick={() => look({})}>Посмотреть сайт</Btn>{pub}{p === 'home' && <Btn kind="ghost" icon="out" class="t-out" aria-label="Выйти" onClick={logout} />}</header>
      <main id="main" ref={main} tabindex="-1">{page()}</main>
      <div class="dock"><Btn icon="eye" onClick={() => look({})}>Посмотреть</Btn>{pub}</div></div>
    {S.preview && <Preview />}{S.publish && <Publish />}<Toast />
    <Dialog open={!!c} onClose={() => {}} title="Эту карточку правили вдвоём" cls="dlg-c" foot={c && <><span class="grow" /><Btn onClick={() => resolveConflict(false)}>Оставить вариант: {c.name}</Btn><Btn kind="navy" onClick={() => resolveConflict(true)}>Оставить мой</Btn></>}>{c && <p>Пока вы работали, её сохранили ещё раз: {c.name}, {when(c.at)}. Останется один вариант. Выберите какой.</p>}</Dialog></div>;
}

const boot = () => { const st = document.createElement('style'); st.textContent = css.replace(/%SITE%/g, SITE); document.head.appendChild(st); let el = document.getElementById('ke-admin'); if (!el) { el = document.createElement('div'); el.id = 'ke-admin'; document.body.appendChild(el); } render(<App />, el); };
if (document.body) boot(); else addEventListener('DOMContentLoaded', boot);
