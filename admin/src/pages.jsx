import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { S, CATS, CAT, MOODS, AUD, GROUPS, FIELDS, CFG, NAMES, put, upd, find, reorder, removeItem, uid, changes, problems, revert, plural, when, priceParts, priceJoin, priceText, photo, call, errText, toast, emit, flush } from './lib.js';
import { Icon, Btn, Field, Choice, Switch, Dialog, Sortable, Img, PickPhotos, useUploads, Consent, Focus, look } from './ui.jsx';

export const go = (h) => { location.hash = h; };
const Badge = ({ x, s }) => { const o = S.pub[s].find((y) => y.id === x.id); const ch = !o ? 'Новый черновик' : JSON.stringify(o) !== JSON.stringify(x) ? 'Изменено' : ''; return <>{x.hidden && <span class="bdg bdg-h"><Icon n="off" s={14} />Скрыто</span>}{ch && <span class="bdg bdg-c">{ch}</span>}</>; };

export function Head({ title, back, children, sub }) {
  return <div class="ph">{back && <a class="ph-back" href={back[0]}><Icon n="back" s={18} />{back[1]}</a>}<div class="ph-row"><h1 tabindex="-1">{title}</h1>{children && <div class="ph-act">{children}</div>}</div>{sub && <p class="ph-sub">{sub}</p>}</div>;
}

// ───── Обзор ─────
export function Home({ nav }) {
  const ch = changes();
  const Q = [['party', 'Добавить праздник', () => newStory()], ['price', 'Поменять цены', () => go('#/prices')], ['list', 'Добавить программу', () => newProgram()], ['text', 'Исправить текст', () => go('#/texts')]];
  return <><Head title={'Здравствуйте, ' + S.user.name + '!'} />
    <section class={'state ' + (ch.length ? 'has' : '')}>
      {ch.length ? <><h2>{plural(ch.length, 'правка ждёт', 'правки ждут', 'правок ждут')} публикации</h2><p>Их видите только вы и команда. На сайте пока прежняя версия.</p><ChangeList list={ch.slice(0, 5)} />{ch.length > 5 && <p class="mute">и ещё {ch.length - 5}</p>}</>
        : <><h2><Icon n="check" s={24} />На сайте всё свежее</h2><p>Последняя публикация: {when(S.pubInfo.at)}, {S.pubInfo.by}.</p></>}</section>
    <h2 class="h2">Что сделать</h2>
    <div class="quick">{Q.map(([i, t, f]) => <button type="button" key={t} onClick={f}><Icon n={i} s={26} /><span>{t}</span></button>)}</div>
    <div class="only-desk"><div class="h2-r"><h2 class="h2">Первые на сайте</h2><a class="lnk" href="#/stories">Все праздники</a></div><div class="strip">{S.draft.stories.filter((x) => !x.hidden).slice(0, 5).map((x) => <a class="gcard" href={'#/stories/' + x.id} key={x.id}><StoryCard x={x} /></a>)}</div></div>
    <div class="only-phone"><h2 class="h2">Разделы</h2><nav class="rows" aria-label="Разделы">{nav.map(([h, i, t, n]) => <a href={h} key={h}><Icon n={i} /><span>{t}</span><small>{n}</small><Icon n="next" s={18} /></a>)}</nav></div></>;
}
const HREF = (c) => (c.s === 'texts' ? '#/texts/' + FIELDS.find((f) => f.key === c.id).group : c.s === 'contacts' ? '#/contacts' : c.s === 'order' ? '#/' + c.id : c.kind === 'del' ? null : '#/' + c.s + '/' + c.id);
export function ChangeList({ list, undo, onGo }) {
  return <ul class="chg">{list.map((c) => { const h = HREF(c), k = c.kind; return <li key={c.s + c.id}><i class={'dot ' + k} aria-hidden="true" /><span>{h ? <a href={h} onClick={onGo}>{c.name}</a> : <b>{c.name}</b>}<small>{c.note}</small></span>{undo && <button type="button" class="lnk" onClick={() => revert(c)}>Отменить</button>}</li>; })}</ul>;
}

// ───── Праздники ─────
export function newStory() { const id = uid('s'); put('stories', id, { id, title: '', sub: '', theme: '', chip: '', tags: [], cover: 0, slides: [] }, 0); go('#/stories/' + id); }
const StoryCard = ({ x }) => { const c = x.video ? { src: x.poster } : x.slides[x.cover] || x.slides[0] || {}; return <span class="card916"><Img src={c.src} pos={c.pos} w={600} /><span class="shade" />{(x.chip || x.theme) && <span class="c-chip">{x.chip || x.theme}</span>}<span class="c-t"><b>{x.title || 'Без названия'}</b><small>{x.sub}</small></span></span>; };
export function Stories() {
  const L = S.draft.stories;
  return <><Head title="Праздники" sub={<>Порядок здесь такой же, как на сайте. {matchMedia('(pointer:coarse)').matches ? 'Подержите карточку пальцем' : 'Потяните карточку мышью'}, чтобы переставить.</>}><Btn kind="navy" icon="plus" onClick={newStory}>Добавить праздник</Btn></Head>
    <Sortable class="grid916" onSort={(ids) => reorder('stories', ids)}>{L.map((x) => <a class={'gcard' + (x.hidden ? ' off' : '')} data-id={x.id} key={x.id} href={'#/stories/' + x.id} draggable={false}><StoryCard x={x} /><span class="gc-m"><span>{x.video ? 'Видео' : plural(x.slides.length, 'фото', 'фото', 'фото')}</span><Badge x={x} s="stories" /></span></a>)}</Sortable></>;
}
const TAGS = ['Декор', 'Артисты', 'Ведущие', 'Шоу', 'Квест'];
function Place({ s, id }) {
  const L = S.draft[s].map((x) => x.id), i = L.indexOf(id), pid = 'pl' + id;
  return <div class="f place"><label for={pid}>Место в списке</label><select id={pid} value={i} onChange={(e) => { const l = L.filter((x) => x !== id); l.splice(+e.currentTarget.value, 0, id); reorder(s, l); }}>{L.map((_, n) => <option value={n} key={n}>{n + 1} из {L.length}</option>)}</select></div>;
}
function Bottom({ s, x, w }) {
  return <section class="box box-end"><Switch label="Показывать на сайте" hint={x.hidden ? 'Сейчас скрыто: карточка есть только здесь.' : 'Выключите, чтобы временно убрать. Данные останутся.'} on={!x.hidden} onChange={(v) => { const y = { ...x }; if (v) delete y.hidden; else y.hidden = true; put(s, x.id, y); }} />
    <Btn kind="del" icon="trash" onClick={() => { removeItem(s, x.id); go('#/' + s); }}>Удалить {w}</Btn></section>;
}
const Need = ({ x, s, list }) => { const pub = S.pub[s].some((y) => y.id === x.id), left = list.filter((l) => !l[1]); if (pub && !left.length) return null; return <div class={'need' + (left.length ? '' : ' ok')} role="status"><ol>{list.map(([t, ok]) => <li key={t} class={ok ? 'ok' : ''}>{ok ? <Icon n="check" s={16} /> : <i />}{t}</li>)}</ol><p>{left.length ? 'Заполните это, и карточка готова.' : 'Всё готово. Можно посмотреть на сайте и публиковать.'}</p></div>; };

export function StoryEdit({ id }) {
  const x = find('stories', id), [open, setOpen] = useState(-1), cur = useRef(x); cur.current = x;
  const up = useUploads((src) => { const y = find('stories', id); if (y) put('stories', id, { ...y, slides: [...y.slides, { src, cap: '', pos: '50% 50%' }] }); });
  const [own, setOwn] = useState('');
  if (!x) return <Gone s="stories" />;
  const set = (p) => upd('stories', id, p), isNew = !S.pub.stories.some((y) => y.id === id);
  const slides = (f) => { const y = find('stories', id), c = y.slides[y.cover], n = f(y.slides.slice()); set({ slides: n, cover: Math.max(0, n.indexOf(c)) }); };
  const theme = (v) => set({ theme: v, ...(!x.chip || x.chip === x.theme.slice(0, 16).trim() ? { chip: v.slice(0, 16).trim() } : {}) });
  const p = open >= 0 ? x.slides[open] : null;
  // обложка меняется вместе с правкой самого кадра, поэтому номер держим отдельно
  const editP = (q) => { const y = find('stories', id), l = y.slides.slice(); l[open] = { ...l[open], ...q }; if (q.fit === 0) delete l[open].fit; set({ slides: l }); };
  const del = (i) => { const y = find('stories', id), was = y; const l = y.slides.filter((_, k) => k !== i); set({ slides: l, cover: y.cover === i ? 0 : y.cover > i ? y.cover - 1 : y.cover }); setOpen(-1); toast('Фото убрано из праздника', { label: 'Вернуть', run: () => { put('stories', id, { ...find('stories', id), slides: was.slides, cover: was.cover }); toast('Фото на месте'); } }); };
  return <div class="ed"><div class="ed-m"><Head back={['#/stories', 'Праздники']} title={x.title || (isNew ? 'Новый праздник' : 'Без названия')} />
    <Need x={x} s="stories" list={[['Название', !!x.title], ['Повод', !!x.sub], ['Фото', !!(x.video || x.slides.length)]]} />
    <section class="box"><h2>Главное</h2>
      <Field big area one label="Название" value={x.title} onInput={(v) => set({ title: v })} max={32} placeholder="Например: Морская пати" />
      <Field area one label="Повод, возраст, год" value={x.sub} onInput={(v) => set({ sub: v })} max={44} placeholder="Детский день рождения, 5 лет · 2027" />
      <div class="two"><Field label="Тема" value={x.theme} onInput={theme} max={40} placeholder="Пираты" hint="Попадёт в заявку, если гость нажмёт «Хочу такой праздник»" /><Field label="Ярлык на обложке" value={x.chip} onInput={(v) => set({ chip: v })} max={16} placeholder="Пираты" hint="Жёлтый ярлык, одно-два слова" /></div>
      <Choice multi label="Что делали вы" hint={'На сайте будет строка «Делали мы: …». Можно не отмечать.'} value={x.tags} onChange={(v) => set({ tags: v })} options={[...new Set([...TAGS, ...x.tags])].map((t) => [t, t])} />
      <form class="own" onSubmit={(e) => { e.preventDefault(); const v = own.trim().slice(0, 24); if (v && !x.tags.includes(v)) set({ tags: [...x.tags, v] }); setOwn(''); }}><input aria-label="Своё слово" placeholder="Своё слово" value={own} onInput={(e) => setOwn(e.currentTarget.value)} /><Btn kind="line" type="submit" onClick={null} disabled={!own.trim()}>Добавить</Btn></form>
    </section>
    <section class="box"><h2>{x.video ? 'Видео' : 'Фото'}{!x.video && x.slides.length > 0 && <small>{x.slides.length}</small>}</h2>
      {x.video ? <div class="vid"><video src={photo(x.video)} poster={photo(x.poster, 720)} controls playsinline preload="none" /><div><Field area label="Подпись" value={x.caption} onInput={(v) => set({ caption: v })} max={120} /><p class="mute">Сам ролик меняет студия: его нужно сжать под телефон. Пришлите новый в общий чат.</p></div></div>
        : <><p class="mute">Нажмите на фото, чтобы подписать его, выбрать обложку или кадр. Порядок как в сторис.</p>
          <Sortable class="photos" onSort={(ids) => slides((l) => ids.map((k) => l[+k]))}>
            {x.slides.map((s, i) => <button type="button" class="ph-i" data-id={i} key={s.src + i} onClick={() => setOpen(i)} aria-label={'Фото ' + (i + 1) + (s.cap ? ': ' + s.cap : '') + (i === x.cover ? ', обложка' : '')}><Img src={s.src} pos={s.pos} w={300} />{i === x.cover && <span class="cov"><Icon n="star" s={14} />Обложка</span>}{!s.cap && <span class="nocap">Без подписи</span>}</button>)}
            {up.q.map((it) => <div class={'ph-i up ' + it.st} key={it.id}><img src={it.url} alt="" />{it.st === 'err' ? <span class="up-e"><b>{it.err}</b><Btn onClick={() => up.retry(it)}>Ещё раз</Btn><Btn kind="ghost" onClick={() => up.drop(it)}>Убрать</Btn></span> : <span class="up-w"><i class="spin" /></span>}</div>)}
            <PickPhotos multi onFiles={up.add} class="ph-i"><Icon n="up" s={26} /><b>Добавить фото</b><small>можно сразу много</small></PickPhotos>
          </Sortable><Consent /></>}
    </section>
    <section class="box"><Place s="stories" id={id} /></section>
    <Bottom s="stories" x={x} w="праздник" /></div>
    <aside class="ed-p"><p>Карточка на сайте</p><StoryCard x={x} /><Btn icon="eye" onClick={() => look({ sel: '#istorii', story: id })} disabled={!x.title || !(x.video || x.slides.length) || x.hidden}>Открыть на сайте</Btn></aside>
    <Dialog open={!!p} onClose={() => setOpen(-1)} title={p ? 'Фото ' + (open + 1) + ' из ' + x.slides.length : ''} wide foot={p && <><Btn kind="del" icon="trash" onClick={() => del(open)}>Убрать</Btn><span class="grow" /><Btn icon="back" aria-label="Предыдущее фото" disabled={open === 0} onClick={() => setOpen(open - 1)} /><Btn icon="next" aria-label="Следующее фото" disabled={open === x.slides.length - 1} onClick={() => setOpen(open + 1)} /><Btn kind="navy" onClick={() => setOpen(-1)}>Готово</Btn></>}>
      {p && <><Field area label="Подпись" value={p.cap} onInput={(v) => editP({ cap: v })} max={110} placeholder="Что происходит на снимке" hint="Видна под фото, когда гость листает историю" />
        {open === x.cover ? <p class="iscov"><Icon n="star" s={18} />Это обложка праздника</p> : <Btn icon="star" onClick={() => set({ cover: open })}>Сделать обложкой</Btn>}
        {!p.fit && <p class="mute">Нажмите на самое важное место снимка: оно останется в кадре на любом экране.</p>}
        <Focus key={open} src={p.src} pos={p.pos} fit={p.fit} onChange={(v) => editP({ pos: v })} />
        <Switch label="Показывать целиком" hint="Для широких снимков: по краям будет тёмный фон, зато ничего не обрежется." on={!!p.fit} onChange={(v) => editP({ fit: v ? 1 : 0 })} /></>}</Dialog></div>;
}
const Gone = ({ s }) => <><Head back={['#/' + s, NAMES[s][0]]} title="Этой карточки больше нет" /><p class="mute">Её удалили. Если это случайность, верните прошлую версию в «Истории».</p></>;

// ───── Программы и цены ─────
export function newProgram() { const id = uid('p'); put('programs', id, { id, cat: S.pcat || 'kids', title: '', text: '', price: null, moods: [], aud: 'all', photo: null, pos: '50% 50%' }, 0); go('#/programs/' + id); }
const Tabs = ({ on }) => <nav class="seg" aria-label="Вид"><a href="#/programs" aria-current={on === 'list' ? 'page' : undefined}>Карточки</a><a href="#/prices" aria-current={on === 'price' ? 'page' : undefined}>Цены списком</a></nav>;
function useProgs() {
  const [cat, setCat] = useState(S.pcat || 'all'), [q, setQ] = useState(''), L = S.draft.programs, t = q.trim().toLowerCase();
  const list = L.filter((p) => (cat === 'all' || p.cat === cat) && (!t || (p.title + ' ' + p.text).toLowerCase().includes(t)));
  const bar = <div class="bar"><div class="chips tight">{[['all', 'Все'], ...CATS].map(([k, l]) => <button type="button" class={'chip' + (cat === k ? ' on' : '')} aria-pressed={cat === k} key={k} onClick={() => { S.pcat = k === 'all' ? null : k; setCat(k); }}>{l}<small>{k === 'all' ? L.length : L.filter((p) => p.cat === k).length}</small></button>)}</div>
    <label class="srch"><Icon n="search" s={18} /><input type="search" placeholder="Найти программу" aria-label="Найти программу" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label></div>;
  return { list, bar, cat, q: t };
}
const Empty = ({ q }) => <p class="empty">{q ? 'По запросу «' + q + '» ничего нет. Попробуйте другое слово.' : 'Здесь пока пусто.'}</p>;
export function Programs() {
  const { list, bar, cat, q } = useProgs();
  return <><Head title="Программы"><Btn kind="navy" icon="plus" onClick={newProgram}>Добавить программу</Btn></Head><Tabs on="list" />{bar}
    {!list.length && <Empty q={q} />}
    <Sortable class="rows prg" off={!!q} key={cat + !!q} onSort={(ids) => { const all = S.draft.programs.map((p) => p.id), set = new Set(ids); let i = 0; reorder('programs', all.map((x) => (set.has(x) ? ids[i++] : x))); }}>{list.map((p) => <a data-id={p.id} key={p.id} href={'#/programs/' + p.id} draggable={false} class={p.hidden ? 'off' : ''}><span class="th"><Img src={p.photo} pos={p.pos} w={200} /></span><span class="tx"><b>{p.title || 'Без названия'}</b><small>{p.text}</small></span><Badge x={p} s="programs" /><span class={'pr' + (p.price ? '' : ' no')}>{priceText(p.price)}</span><Icon n="next" s={18} /></a>)}</Sortable></>;
}
const PM = [['none', 'По запросу'], ['from', 'От'], ['exact', 'Ровно']];
function Price({ p, row }) {
  const { mode, n } = priceParts(p.price), [m, setM] = useState(mode), [v, setV] = useState(n), id = 'pr' + p.id;
  useEffect(() => { const q = priceParts(p.price); if (p.price !== priceJoin(m, v)) { setM(q.mode); setV(q.n); } }, [p.price]);
  const set = (mm, vv) => { setM(mm); setV(vv); const j = priceJoin(mm, vv); if (j !== p.price) upd('programs', p.id, { price: j }); };
  return <div class={'price' + (row ? ' row' : '')}><div class="seg" role="radiogroup" aria-label={'Цена: ' + p.title}>{PM.map(([k, l]) => <label key={k} class={m === k ? 'on' : ''}><input type="radio" name={id} checked={m === k} onChange={() => set(k, v)} />{l}</label>)}</div>
    <label class={'rub' + (m === 'none' ? ' dis' : '')}><input inputmode="numeric" aria-label={'Сумма в рублях: ' + p.title} placeholder="0" disabled={m === 'none'} value={m === 'none' ? '' : v} onInput={(e) => { const j = priceJoin('exact', e.currentTarget.value.slice(0, 11)) || ''; e.currentTarget.value = j; set(m, j); }} onFocus={(e) => e.currentTarget.select()} />₽</label></div>;
}
export function Prices() {
  const { list, bar, q } = useProgs();
  return <><Head title="Цены" sub="Меняйте прямо в списке. На сайт новые цены попадут, когда нажмёте «Опубликовать»." /><Tabs on="price" />{bar}{!list.length && <Empty q={q} />}
    <div class="rows prices">{list.map((p) => { const o = S.pub.programs.find((x) => x.id === p.id); return <div key={p.id} class={p.hidden ? 'off' : ''}><span class="tx"><b>{p.title || 'Без названия'}</b>{o && o.price !== p.price ? <small class="was">на сайте: {priceText(o.price)}</small> : <small>{CAT[p.cat]}</small>}</span><Price p={p} row /></div>; })}</div></>;
}
const ProgCard = ({ p }) => <span class="card916 pc"><Img src={p.photo} pos={p.pos} w={600} /><span class="shade" /><span class="c-chip lt">{CAT[p.cat]}</span><span class="c-t"><b>{p.title || 'Название программы'}</b><span class="c-r"><span>{p.price ? p.price + ' ₽' : 'Уточним под ваш праздник'}</span></span></span></span>;
function OnePhoto({ x, s, ratio }) {
  const up = useUploads((src) => upd(s, x.id, { photo: src, pos: '50% 50%' })), it = up.q[0];
  return <>{x.photo && <><p class="mute">Нажмите на самое важное место снимка: оно останется в кадре на любом экране.</p><Focus src={x.photo} pos={x.pos} ratio={ratio} onChange={(v) => upd(s, x.id, { pos: v })} /></>}
    {it && it.st === 'err' && <p class="f-h bad">{it.err} <button type="button" class="lnk" onClick={() => up.retry(it)}>Ещё раз</button></p>}
    <PickPhotos onFiles={(f) => { up.q.forEach(up.drop); up.add([f[0]].filter(Boolean)); }} class="wide">{it && it.st !== 'err' ? <><i class="spin" /><b>Загружаем…</b></> : <><Icon n="up" s={22} /><b>{x.photo ? 'Заменить фото' : 'Загрузить фото'}</b></>}</PickPhotos></>;
}
export function ProgramEdit({ id }) {
  const x = find('programs', id); if (!x) return <Gone s="programs" />;
  const set = (p) => upd('programs', id, p);
  return <div class="ed"><div class="ed-m"><Head back={['#/programs', 'Программы']} title={x.title || 'Новая программа'} />
    <Need x={x} s="programs" list={[['Название', !!x.title], ['Описание', !!x.text], ['Характер', !!x.moods.length], ['Фото', !!x.photo]]} />
    <section class="box"><h2>Главное</h2><Field big area one label="Название" value={x.title} onInput={(v) => set({ title: v })} max={36} placeholder="Например: Шоу мыльных пузырей" />
      <Field area label="Описание" value={x.text} onInput={(v) => set({ text: v })} max={280} placeholder="Одно-два предложения: что увидят и что будут делать гости" />
      <div class="f"><span class="lb">Цена</span><Price p={x} key={id} /></div></section>
    <section class="box"><h2>Где показывать</h2><Choice label="Направление" options={CATS} value={x.cat} onChange={(v) => set({ cat: v })} />
      <Choice multi label="Характер" hint="Можно два. По нему гости выбирают программы на сайте." options={MOODS} value={x.moods} onChange={(v) => set({ moods: MOODS.map((m) => m[0]).filter((k) => v.includes(k)) })} />
      <Choice label="Для кого" hint="Помогает умному подбору на сайте." options={AUD} value={x.aud} onChange={(v) => set({ aud: v })} /></section>
    <section class="box"><h2>Фото</h2><OnePhoto x={x} s="programs" ratio="3/4" /><Consent /></section>
    <Bottom s="programs" x={x} w="программу" /></div>
    <aside class="ed-p"><p>Карточка на сайте</p><ProgCard p={x} /><Btn icon="eye" onClick={() => look({ sel: '#programmy', program: id })} disabled={!x.title || x.hidden}>Открыть на сайте</Btn></aside></div>;
}

// ───── Тексты ─────
export function Texts({ id }) {
  const T = S.draft.texts, [bad, setBad] = useState({});
  useEffect(() => { if (id) { const e = document.getElementById('g-' + id); e && e.scrollIntoView({ block: 'start' }); } }, [id]);
  return <><Head title="Тексты" sub="Разделы идут сверху вниз, как на сайте." /><nav class="chips tight jump" aria-label="Раздел сайта">{GROUPS.map(([k, l]) => <a class="chip" href={'#/texts/' + k} key={k} onClick={() => { const e = document.getElementById('g-' + k); e && e.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}>{l}</a>)}</nav>
    {GROUPS.map(([k, l, sel]) => <section class="box" id={'g-' + k} key={k}><h2>{l}<Btn kind="ghost" icon="eye" onClick={() => look({ sel })}>На сайте</Btn></h2>
      {FIELDS.filter((f) => f.group === k).map((f) => { const was = S.pub.texts[f.key] ?? f.def, v = bad[f.key] != null ? bad[f.key] : T[f.key]; return <Field key={f.key} label={f.label} value={v} area one={f.kind !== 'area'} max={f.max} big={/title$/.test(f.key)} err={bad[f.key] != null && 'Пустым оставить нельзя. На сайте останется прежний текст.'}
        onInput={(x) => { if (!x.trim()) return setBad({ ...bad, [f.key]: x }); if (bad[f.key] != null) { const b = { ...bad }; delete b[f.key]; setBad(b); } put('texts', f.key, x); }} onBlur={() => bad[f.key] != null && setBad({})}
        after={T[f.key] !== was && <button type="button" class="lnk" onClick={() => put('texts', f.key, was)}>Вернуть как на сайте</button>} />; })}</section>)}
    <p class="mute">Политику данных и согласие меняет студия: это юридические тексты.</p></>;
}

// ───── Команда и отзывы ─────
export function People() {
  const add = () => { const id = uid('t'); put('team', id, { id, name: '', role: '', text: '', photo: null, pos: '50% 30%' }); go('#/team/' + id); };
  return <><Head title="Команда"><Btn kind="navy" icon="plus" onClick={add}>Добавить человека</Btn></Head><Sortable class="rows prg" onSort={(ids) => reorder('team', ids)}>{S.draft.team.map((p) => <a data-id={p.id} key={p.id} href={'#/team/' + p.id} draggable={false} class={p.hidden ? 'off' : ''}><span class="th rd"><Img src={p.photo} pos={p.pos} w={200} /></span><span class="tx"><b>{p.name || 'Без имени'}</b><small>{p.role}</small></span><Badge x={p} s="team" /><Icon n="next" s={18} /></a>)}</Sortable></>;
}
export function PersonEdit({ id }) {
  const x = find('team', id); if (!x) return <Gone s="team" />; const set = (p) => upd('team', id, p);
  return <div class="ed one"><div class="ed-m"><Head back={['#/team', 'Команда']} title={x.name || 'Новый человек'}><Btn icon="eye" onClick={() => look({ sel: '#komanda' })}>На сайте</Btn></Head><Need x={x} s="team" list={[['Имя', !!x.name], ['Роль', !!x.role], ['Фото', !!x.photo]]} />
    <section class="box"><Field big label="Имя и фамилия" value={x.name} onInput={(v) => set({ name: v })} max={28} /><Field label="Роль" value={x.role} onInput={(v) => set({ role: v })} max={60} placeholder="Актёр, ведущий" /><Field area label="Пара слов" value={x.text} onInput={(v) => set({ text: v })} max={140} /></section>
    <section class="box"><h2>Фото</h2><p class="mute">На сайте портреты чёрно-белые, цвет уберётся сам.</p><OnePhoto x={x} s="team" ratio="4/5" /></section><Bottom s="team" x={x} w="из команды" /></div></div>;
}
export function Reviews() {
  const add = () => { const id = uid('r'); put('reviews', id, { id, name: '', text: '' }, 0); go('#/reviews/' + id); };
  return <><Head title="Отзывы" sub="На сайте сначала видны первые четыре, остальные по кнопке «Ещё отзывы»."><Btn kind="navy" icon="plus" onClick={add}>Добавить отзыв</Btn></Head><Sortable class="rows rv" onSort={(ids) => reorder('reviews', ids)}>{S.draft.reviews.map((p) => <a data-id={p.id} key={p.id} href={'#/reviews/' + p.id} draggable={false} class={p.hidden ? 'off' : ''}><span class="tx"><b>{p.name || 'Без имени'}</b><small>{p.text}</small></span><Badge x={p} s="reviews" /><Icon n="next" s={18} /></a>)}</Sortable></>;
}
export function ReviewEdit({ id }) {
  const x = find('reviews', id); if (!x) return <Gone s="reviews" />; const set = (p) => upd('reviews', id, p);
  return <div class="ed one"><div class="ed-m"><Head back={['#/reviews', 'Отзывы']} title={x.name || 'Новый отзыв'} /><section class="box"><Field big label="Имя" value={x.name} onInput={(v) => set({ name: v })} max={30} /><Field area label="Отзыв" value={x.text} onInput={(v) => set({ text: v.replace(/^[«"]|[»"]$/g, '') })} max={400} hint="Так, как написал клиент. Кавычки на сайте появятся сами." /></section><section class="box"><Place s="reviews" id={id} /></section><Bottom s="reviews" x={x} w="отзыв" /></div></div>;
}

// ───── Контакты ─────
const CT = [['phone', 'Телефон', /^\+?[\d\s()\-]{7,24}$/, 'Только цифры, например +7 909 942-51-15', 'tel'], ['telegram', 'Telegram', /^[A-Za-z0-9_]{4,32}$/, 'Имя без @, латиницей', 'text'], ['email', 'Почта', /^[\w.+\-]+@[\w\-]+(\.[\w\-]+)+$/, 'Проверьте адрес: нужна @ и точка', 'email']];
export function Contacts() {
  const [v, setV] = useState({ ...S.draft.contacts }), [bad, setBad] = useState({});
  return <><Head title="Контакты" sub="Меняются сразу везде: в меню, заявке, подвале и политике данных."><Btn icon="eye" onClick={() => look({ sel: '#zayavka' })}>На сайте</Btn></Head><section class="box">{CT.map(([k, l, re, e, type]) => <Field key={k} type={type} label={l} value={v[k]} err={bad[k] && e} onInput={(x) => { const y = k === 'telegram' ? x.replace(/^(https?:\/\/)?(t\.me\/)?@?/, '') : x; setV({ ...v, [k]: y }); if (re.test(y.trim())) { setBad({ ...bad, [k]: false }); put('contacts', k, y.trim()); } }} onBlur={() => setBad({ ...bad, [k]: !re.test((v[k] || '').trim()) })} />)}</section>
    <p class="note"><Icon n="warn" s={18} /><span>Почта здесь нужна гостям. Куда приходят заявки, настраивается в Тильде.</span></p></>;
}

// ───── История ─────
export function History() {
  const [L, setL] = useState(null), [ask, setAsk] = useState(null), [busy, setBusy] = useState(false), n = changes().length;
  const load = () => call('versions').then((r) => setL(r.ok ? r.versions : r)); useEffect(() => { load(); }, []);
  const back = async () => { setBusy(true); await flush(); const r = await call('restore', { n: ask.n }); setBusy(false); setAsk(null); if (!r.ok) return toast(errText(r)); Object.assign(S, { draft: r.draft, pub: r.pub, pubInfo: r.pubInfo, rev: r.rev }); emit(); load(); toast('Версия вернулась на сайт'); };
  return <><Head title="История" sub="Каждая публикация хранится здесь. Любую можно вернуть." />{!L ? <p class="mute"><i class="spin" /> Загружаем…</p> : L.error ? <p class="empty">{errText(L)}</p> : <ol class="rows hist">{L.map((x, i) => <li key={x.n}><span class="tx"><b>{when(x.at)}<em>{x.by}</em></b><small>{x.note || 'Без описания'}</small></span>{i === 0 ? <span class="bdg bdg-ok">Сейчас на сайте</span> : <Btn onClick={() => setAsk(x)}>Вернуть</Btn>}</li>)}</ol>}
    <Dialog open={!!ask} onClose={() => setAsk(null)} title="Вернуть эту версию?" foot={<><span class="grow" /><Btn onClick={() => setAsk(null)}>Не надо</Btn><Btn kind="red" busy={busy} onClick={back}>Вернуть на сайт</Btn></>}>{ask && <><p>Сайт сразу станет таким, каким был {when(ask.at)}.</p>{n > 0 && <p class="f-h bad">Неопубликованные правки пропадут, сейчас их {n}. Если нужны, сначала опубликуйте: они сохранятся в истории.</p>}</>}</Dialog></>;
}

// ───── Доступ ─────
export function Access() {
  const [L, setL] = useState(null), [add, setAdd] = useState(null), [link, setLink] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const load = () => call('users').then((r) => setL(r.ok ? r.users : r)); useEffect(() => { load(); }, []);
  const mk = async (d, name) => { setBusy(true); const r = await call('user_save', d); setBusy(false); if (!r.ok) return setErr(errText(r)); setAdd(null); setErr(''); setLink({ name, url: location.href.split('#')[0] + '#invite=' + r.code }); load(); };
  const copy = async () => { try { await navigator.clipboard.writeText(link.url); toast('Ссылка скопирована'); } catch (e) { toast('Выделите ссылку и скопируйте вручную'); } };
  return <><Head title="Доступ" sub="У каждого свой логин и пароль: в истории видно, кто что менял."><Btn kind="navy" icon="plus" onClick={() => setAdd({ name: '', id: '' })}>Добавить человека</Btn></Head>
    {!L ? <p class="mute"><i class="spin" /> Загружаем…</p> : L.error ? <p class="empty">{errText(L)}</p> : <ul class="rows hist">{L.map((u) => <li key={u.id} class={u.off ? 'off' : ''}><span class="tx"><b>{u.name}<em>логин {u.id}</em></b><small>{u.off ? 'Доступ закрыт' : u.role === 'owner' ? 'Владелец: правит сайт и выдаёт доступ' : u.ready ? 'Правит сайт' : u.invited ? 'Ссылка отправлена, пароль ещё не придуман' : 'Нужна новая ссылка'}</small></span>{u.id !== S.user.id && <><Btn icon="link" onClick={() => mk({ id: u.id }, u.name)}>{u.off ? 'Вернуть доступ' : 'Новая ссылка'}</Btn>{!u.off && <Btn kind="del" onClick={async () => { const r = await call('user_off', { id: u.id }); toast(r.ok ? u.name + ': доступ закрыт' : errText(r)); load(); }}>Закрыть</Btn>}</>}</li>)}</ul>}
    <Dialog open={!!add} onClose={() => setAdd(null)} title="Кому дать доступ" foot={<><span class="grow" /><Btn kind="navy" busy={busy} disabled={!add || !add.name.trim() || !/^[a-z0-9][a-z0-9_-]{1,30}$/.test(add.id)} onClick={() => mk({ id: add.id, name: add.name.trim(), new: true }, add.name)}>Создать ссылку</Btn></>}>{add && <><Field label="Имя" value={add.name} onInput={(v) => setAdd({ ...add, name: v })} placeholder="Саша" /><Field label="Логин" value={add.id} onInput={(v) => { setErr(''); setAdd({ ...add, id: v.toLowerCase().trim() }); }} placeholder="sasha" hint="Латиницей, без пробелов" err={err} autocapitalize="none" /></>}</Dialog>
    <Dialog open={!!link} onClose={() => setLink(null)} title={link ? 'Ссылка для входа: ' + link.name : ''} foot={<><span class="grow" /><Btn kind="navy" icon="copy" onClick={copy}>Скопировать</Btn></>}>{link && <><p>Отправьте её лично. По ссылке человек придумает пароль. Она сработает один раз и действует трое суток.</p><input class="lk" readonly value={link.url} onFocus={(e) => e.currentTarget.select()} aria-label="Ссылка" /></>}</Dialog></>;
}
