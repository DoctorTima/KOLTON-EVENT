import { useEffect, useRef, useState, useLayoutEffect } from 'preact/hooks';
import SortableJS from 'sortablejs';
import { S, emit, photo, SITE, CFG, forPreview, upload, upErr, toast } from './lib.js';

const P = {
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5', party: 'M4 5h16v14H4zM4 15l4.5-4.5 4 4L15 12l5 5M15.5 8.5h.01', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', text: 'M5 7V5h14v2M12 5v14M9 19h6', team: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.6-3.6 3-5.5 6.5-5.5s5.900 1.900 6.500 5.500M16 4.300a3.500 3.500 0 010 6.400M18 14.800c2 .7 3.200 2.400 3.500 5.200',
  quote: 'M4 5h16v11H11l-4.500 4V16H4zM8.500 9h7M8.500 12h4', phone: 'M6 3.500h3l1.500 4.500-2 1.500a11 11 0 006 6l1.500-2 4.500 1.500v3a2 2 0 01-2 2A16 16 0 014 5.500a2 2 0 012-2z', clock: 'M4 12a8 8 0 108-8 8 8 0 00-6.500 3.300M5 3.500v4h4M12 8v4.500l3 1.500', key: 'M14.500 14a5 5 0 10-4.600-3L4 17v3h3l1-1v-2h2l1.700-1.700c.8.400 1.800.700 2.800.700zM16 8.500h.01',
  plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 100-6 3 3 0 000 6z', off: 'M4 4l16 16M9.500 5.900A9 9 0 0112 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 01-3 3.700M6.300 7.500A17 17 0 002.500 12S6 18.500 12 18.500a9 9 0 004-.9M10 10a3 3 0 004 4', trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5',
  up: 'M12 16V5M7 10l5-5 5 5M5 19h14', star: 'M12 4l2.500 5.200 5.600.8-4 4 .9 5.700-5-2.700-5 2.700.9-5.700-4-4 5.600-.8z', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l4.500 4.500', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', price: 'M4 12V4h8l8.500 8.500-8 8zM8.500 8.500h.01', link: 'M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1', warn: 'M12 4l9 16H3zM12 10v4.500M12 17.300h.01', phonedev: 'M7 3h10v18H7zM11 18h2', desk: 'M3 5h18v11H3zM9 20h6M12 16v4', cloud: 'M7 18a4 4 0 01-.5-8A6 6 0 0118 11a3.500 3.500 0 01-.5 7z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', site: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.500 2.500 3.500 5.500 3.500 9s-1 6.500-3.500 9c-2.500-2.500-3.500-5.500-3.500-9S9.500 5.500 12 3z', play: 'M8 5.500v13l10.500-6.500z',
};
export const Icon = ({ n, s = 20 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;

export function Btn({ kind = 'line', icon, busy, children, class: c = '', ...p }) {
  const T = p.href ? 'a' : 'button';
  return <T {...(p.href ? {} : { type: 'button' })} class={'b b-' + kind + ' ' + c + (children ? '' : ' b-ico')} aria-busy={busy ? 'true' : undefined} disabled={busy || p.disabled} {...p}>{busy ? <i class="spin" aria-hidden="true" /> : icon && <Icon n={icon} />}{children && <span>{children}</span>}</T>;
}

let fid = 0; const useId = () => useRef('f' + ++fid).current;
export function Field({ label, hint, value, onInput, max, area, err, placeholder, type, after, big, one, onBlur, ...p }) {
  const id = useId(), ref = useRef(), v = value ?? '', over = max && v.length > max;
  useLayoutEffect(() => { const e = ref.current; if (area && e) { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; } }, [v, area]);
  const pr = { id, ref, value: v, placeholder, onInput: (e) => onInput(one ? e.currentTarget.value.replace(/\s*\n\s*/g, ' ') : e.currentTarget.value), onKeyDown: one ? (e) => { if (e.key === 'Enter') e.preventDefault(); } : undefined, onBlur, 'aria-describedby': id + 'h', 'aria-invalid': err ? 'true' : undefined, ...p };
  return <div class={'f' + (big ? ' f-big' : '')}>
    <div class="f-top"><label for={id}>{label}</label>{after}</div>
    {area ? <textarea rows={one ? 1 : 2} {...pr} /> : <input type={type || 'text'} {...pr} />}
    <p id={id + 'h'} class={'f-h' + (err ? ' bad' : over ? ' over' : '')} aria-live={err ? 'polite' : undefined}>{err || (over ? 'Длиннее обычного: ' + v.length + ' из ' + max + '. Посмотрите, как встаёт на сайте.' : hint)}{!err && !over && max && v.length > max * 0.8 && <span class="cnt">{v.length} из {max}</span>}</p>
  </div>;
}

export function Choice({ label, hint, options, value, onChange, multi, err }) {
  const id = useId(), on = (k) => (multi ? value.includes(k) : value === k);
  return <fieldset class="f"><legend>{label}</legend>
    <div class="chips">{options.map(([k, l]) => <label class={'chip' + (on(k) ? ' on' : '')} key={k}><input type={multi ? 'checkbox' : 'radio'} name={id} checked={on(k)} onChange={() => onChange(multi ? (on(k) ? value.filter((x) => x !== k) : [...value, k]) : k)} />{on(k) && <Icon n="check" s={16} />}<span>{l}</span></label>)}</div>
    {(err || hint) && <p class={'f-h' + (err ? ' bad' : '')}>{err || hint}</p>}</fieldset>;
}

export function Switch({ label, hint, on, onChange }) {
  return <label class="sw"><span><b>{label}</b>{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.currentTarget.checked)} /><i aria-hidden="true" /></label>;
}

export function Dialog({ open, onClose, title, children, foot, wide, cls = '' }) {
  const ref = useRef(), id = useId();
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  if (!open) return null;
  return <dialog ref={ref} class={'dlg ' + (wide ? 'dlg-w ' : '') + cls} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === ref.current && onClose()}>
    <div class="dlg-in"><header><h2 id={id}>{title}</h2><Btn kind="ghost" icon="x" aria-label="Закрыть" onClick={onClose} /></header><div class="dlg-b">{children}</div>{foot && <footer>{foot}</footer>}</div></dialog>;
}

export function Sortable({ onSort, children, class: c, off, ...p }) {
  const ref = useRef(), cb = useRef(onSort); cb.current = onSort;
  useEffect(() => {
    if (off) return; const el = ref.current; let nodes, drag = 0;
    const s = SortableJS.create(el, { draggable: '[data-id]', animation: 220, easing: 'cubic-bezier(.2,.7,.2,1)', delay: 260, delayOnTouchOnly: true, touchStartThreshold: 8, ghostClass: 'ghost', chosenClass: 'chosen',
      onStart: () => { nodes = [...el.childNodes]; drag = 1; },
      onEnd: () => { const ids = [...el.querySelectorAll('[data-id]')].map((x) => x.dataset.id); nodes.forEach((n) => el.appendChild(n)); setTimeout(() => { drag = 0; }, 50); const was = nodes.filter((n) => n.dataset && n.dataset.id).map((n) => n.dataset.id); if (ids.join() !== was.join()) cb.current(ids); } });
    const stop = (e) => { if (drag) { e.preventDefault(); e.stopPropagation(); } }; el.addEventListener('click', stop, true);
    return () => { s.destroy(); el.removeEventListener('click', stop, true); };
  }, [off]);
  return <div ref={ref} class={c} {...p}>{children}</div>;
}

export function Img({ src, w = 400, pos, alt = '' }) { return src ? <img src={photo(src, w)} alt={alt} loading="lazy" decoding="async" draggable={false} style={{ objectPosition: pos }} /> : <span class="noimg"><Icon n="party" s={24} /></span>; }

export function Toast() {
  const t = S.toast; return <div class="toasts" aria-live="polite">{t && <div class="toast" key={t.k}><span>{t.text}</span>{t.action && <button type="button" onClick={() => { t.action.run(); }}>{t.action.label}</button>}</div>}</div>;
}

// выбор и загрузка фото: одинаково для праздника, программы и человека
export function useUploads(onDone) {
  const [q, setQ] = useState([]), box = useRef([]), busy = useRef(0), cb = useRef(onDone); cb.current = onDone;
  const set = (f) => { box.current = f(box.current); setQ(box.current); };
  const run = () => { while (busy.current < 2) { const it = box.current.find((x) => x.st === 'wait'); if (!it) return; busy.current++; it.st = 'go'; set((a) => [...a]);
    upload(it.file).then((src) => { set((a) => a.filter((x) => x !== it)); URL.revokeObjectURL(it.url); cb.current(src); }, (e) => { it.st = 'err'; it.err = upErr(e); set((a) => [...a]); }).finally(() => { busy.current--; run(); }); } };
  return { q, add: (files) => { const l = [...files].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)); if (!l.length) return toast('Здесь можно добавить только фото: JPG, PNG или HEIC.'); set((a) => [...a, ...l.map((file, i) => ({ id: Date.now() + '-' + i, file, url: URL.createObjectURL(file), st: 'wait' }))]); run(); },
    retry: (it) => { it.st = 'wait'; set((a) => [...a]); run(); }, drop: (it) => set((a) => a.filter((x) => x !== it)) };
}
export function PickPhotos({ multi, onFiles, children, class: c = '' }) {
  const ref = useRef(), [over, setOver] = useState(false);
  return <label class={'pick ' + c + (over ? ' over' : '')} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}>
    <input ref={ref} type="file" accept="image/*" multiple={multi} onChange={(e) => { onFiles(e.currentTarget.files); e.currentTarget.value = ''; }} />{children}</label>;
}
export const Consent = () => <p class="note"><Icon n="warn" s={18} /><span>Фото, где видно детей и гостей, публикуйте только с согласия родителей и самих гостей.</span></p>;

// кадрирование: нажать на главное место снимка
export function Focus({ src, pos, onChange, ratio = '9/16', fit }) {
  const ref = useRef(), [x, y] = (pos || '50% 50%').split(' ').map(parseFloat);
  const at = (e) => { const r = ref.current.getBoundingClientRect(); const c = (v) => Math.round(Math.max(0, Math.min(100, v))); onChange(c((e.clientX - r.left) / r.width * 100) + '% ' + c((e.clientY - r.top) / r.height * 100) + '%'); };
  const key = (e) => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (d) { e.preventDefault(); const c = (v) => Math.max(0, Math.min(100, v)); onChange(c(x + d[0]) + '% ' + c(y + d[1]) + '%'); } };
  return <div class="focus"><div class="fo-img" ref={ref} tabindex="0" role="application" aria-label="Главное место снимка. Двигайте стрелками" onKeyDown={key} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={(e) => e.buttons && at(e)}><img src={photo(src, 720)} alt="" draggable={false} />{!fit && <i style={{ left: x + '%', top: y + '%' }} />}</div>
    <figure><div class="fo-prev" style={{ aspectRatio: ratio }}><img src={photo(src, 720)} alt="" style={{ objectPosition: pos, objectFit: fit ? 'contain' : 'cover' }} /></div><figcaption>Так на сайте</figcaption></figure></div>;
}

// ───── предпросмотр: настоящий сайт с черновиком внутри ─────
export function Preview() {
  const p = S.preview, box = useRef(), wideOk = innerWidth >= 900, [dev, setDev] = useState(wideOk && !(p && p.phone) ? 'desk' : 'phone'), [k, setK] = useState([1, 1280]), [ready, setReady] = useState(false);
  const html = useRef('');
  if (p && !html.current) html.current = '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#F7F5EF}</style></head><body><script>window.KOLTON_PREVIEW=' + JSON.stringify(p.open || {}) + ';window.KOLTON_MEDIA=' + JSON.stringify(S.media) + ';window.KOLTON_CONTENT=' + JSON.stringify(forPreview(S.draft)).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ') + '</scr' + 'ipt><div id="kolton-app"></div><script src="' + SITE + 'app.js?v=16"></scr' + 'ipt></body></html>';
  useEffect(() => { const f = () => { const b = box.current; if (b) setK([Math.min(1, b.clientWidth / 1280), Math.max(1280, b.clientWidth)]); }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, [dev]);
  const close = () => { S.preview = null; emit(); };
  useEffect(() => { const e = (x) => x.key === 'Escape' && close(); addEventListener('keydown', e); document.documentElement.style.overflow = 'hidden'; return () => { removeEventListener('keydown', e); document.documentElement.style.overflow = ''; }; }, []);
  return <div class="pv" role="dialog" aria-modal="true" aria-label="Как это будет на сайте"><header><Btn kind="ghost" icon="back" onClick={close} autofocus>К правкам</Btn>
    {wideOk && <div class="seg" role="group" aria-label="Устройство"><button type="button" aria-pressed={dev === 'desk'} onClick={() => setDev('desk')}><Icon n="desk" s={18} />Компьютер</button><button type="button" aria-pressed={dev === 'phone'} onClick={() => setDev('phone')}><Icon n="phonedev" s={18} />Телефон</button></div>}
    <span class="pv-n">Черновик. Гости сайта это ещё не видят.</span></header>
    <div class={'pv-b ' + dev} ref={box}>{!ready && <p class="pv-l"><i class="spin" />Открываем сайт с вашими правками…</p>}<iframe title="Предпросмотр сайта" key={dev} srcdoc={html.current} onLoad={() => setReady(true)} style={dev === 'desk' ? { width: k[1] + 'px', height: 100 / k[0] + '%', transform: `scale(${k[0]})` } : {}} /></div></div>;
}
export const look = (open, phone) => { S.toast = null; S.preview = { open: open || {}, phone }; emit(); };
