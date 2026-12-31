#!/usr/bin/env python3
"""Сборка 17: сайт читает содержимое из внешнего файла (админка), без него — встроенные тексты, байт в байт как в сборке 15."""
import json,re,html,sys,subprocess,os
SRC=os.environ.get('KE_SRC','/tmp/a17src.js')  # собирает v17/patch17.py
CONTENT_URL=os.environ.get('KE_CONTENT_URL','https://storage.yandexcloud.net/kolton-event-85aaohdp/content/site.json')   # адрес опубликованного content/site.json
MEDIA_URL=os.environ.get('KE_MEDIA_URL','https://storage.yandexcloud.net/kolton-event-85aaohdp/media/')       # адрес папки media/
a=open(SRC,encoding='utf-8').read()
i=a.index('var DOC = ')+10
doc,end=json.JSONDecoder().raw_decode(a[i:]); head,tail=a[:i],a[i+end:]
if 'KOLTON_CONTENT' in a: sys.exit('app.js уже новой сборки')
fields=[];orig={}
def once(s,n=1):
    c=doc.count(s)
    if c!=n: sys.exit(f'ожидал {n}, нашёл {c}: {s[:120]}')
def plain(h): return html.unescape(re.sub(r'<[^>]+>','',h)).replace('\u00a0',' ')
def T(key,group,label,snippet,before='>',after='<',kind='line',max=None,default=None,n=1):
    """snippet — HTML текста в шаблоне; заменяется на метку %%T:key%%"""
    global doc
    full=before+snippet+after; once(full,n)
    doc=doc.replace(full,before+'%%T:'+key+'%%'+after)
    orig[key]=snippet
    fields.append(dict(key=key,group=group,label=label,kind=kind,max=max,def_=default if default is not None else plain(snippet)))
# ── первый экран
T('hero.kicker','hero','Строка над заголовком','Праздники и шоу с участием профессиональных театралов',before="color:#F7F5EF\">",max=70)
m=re.search(r'(<h1 id="hero-title"[^>]*>)(.*?)(</h1>)',doc,re.S); h1=m.group(2)
T('hero.title','hero','Главный заголовок',h1,before=m.group(1),after='</h1>',kind='area',max=60)
# ── подбор
T('podbor.title','podbor','Заголовок','Опишите праздник&nbsp;— подберём программу',max=60)
T('podbor.label','podbor','Подсказка над строкой поиска','Повод, гости, любимые герои, место&nbsp;— как угодно, своими словами',max=90)
# ── программы
T('prog.title','prog','Заголовок','С чего начнётся ваш праздник',max=50)
T('prog.lead','prog','Пояснение','Выберите направление и характер. Не нашли подходящее&nbsp;— соберём программу под вашу идею и бюджет.',kind='area',max=180)
# ── праздники
T('st.title','st','Заголовок','Так это выглядит вживую',max=50)
T('st.lead','st','Пояснение','Праздники, которые сделала команда Kolton. Откройте историю&nbsp;— кадры листаются, как сторис.',kind='area',max=180)
# ── как работаем
T('how.title','how','Заголовок','Как рождается праздник',max=50)
T('how.lead','how','Пояснение','Мы агентство полного цикла: делаем праздник от&nbsp;и&nbsp;до. Подбираем программу под ваши вкусы и бюджет.',kind='area',max=180)
for k,(t,p) in enumerate((('Обсуждаем идею','Разбираем организационные детали и подбираем возможные сценарии под ваши вкусы и бюджет.'),('Готовим сценарий','После предоплаты готовим артистов, костюмы и всё необходимое оборудование.'),('Проводим праздник','Всё идёт по согласованному графику, а вам остаётся получать удовольствие.')),1):
    T(f'how.{k}t','how',f'Шаг {k}: название',t,max=40); T(f'how.{k}p','how',f'Шаг {k}: описание',p,kind='area',max=180)
T('full.title','how','Блок «от и до»: заголовок','Праздник от&nbsp;и&nbsp;до',max=40)
for k,(t,p) in enumerate((('Сценарий и режиссура','Готовая программа или своя история'),('Артисты и ведущие','Театральные актёры, музыканты, шоу'),('Спектакли на заказ','Выездные: драматические, кукольные'),('Декор и оформление','Фотозоны, шары, реквизит в тему'),('Торт и сладости','Сладкий стол в стиле праздника')),1):
    T(f'full.{k}t','how',f'От и до, пункт {k}: название',t,max=30); T(f'full.{k}p','how',f'От и до, пункт {k}: описание',p,max=60)
# ── команда
T('team.title','team','Заголовок','Праздник ведут люди театра',max=50)
T('team.lead','team','Пояснение','Образ собирается с художником-визажистом, сценарий прописывает режиссёр, танцы разучиваются с хореографом.',kind='area',max=200)
# ── отзывы
T('rev.title','rev','Заголовок','Что пишут после праздника',max=50)
T('rev.sub','rev','Откуда отзывы','Отзывы с текущего сайта koltonevent.ru',max=70)
# ── фонд
T('ch.title','ch','Заголовок','Поддерживаем фонд «ГАЛЧОНОК»',max=60)
T('ch.text','ch','Текст','Больше 10&nbsp;лет мы&nbsp;— волонтёры-актёры благотворительного фонда «ГАЛЧОНОК»: участвуем в&nbsp;его спектаклях. Фонд 14&nbsp;лет поддерживает детей и молодёжь с органическими поражениями центральной нервной системы и их семьи.',kind='area',max=320)
# ── заявка и подвал
T('form.title','form','Заголовок','Расскажите о празднике',max=50)
m=re.search(r'Перезвоним, обсудим сценарий и бюджет\.[^<]*',doc)
T('form.lead','form','Пояснение',m.group(0),kind='area',max=260)
T('form.hours','form','Часы работы','На связи каждый день с&nbsp;10:00 до&nbsp;22:00',max=60)
T('foot.line','foot','Строка под названием','Праздники и шоу с участием профессиональных театралов.',max=90)
T('foot.price','foot','Примечание о ценах','Цены на сайте носят справочный характер и не являются публичной офертой.',max=140)

# ── контакты: заменяются только проверенными значениями
C={'tel':'+79099425115','phone':'+7 909 942-51-15','tg':'aleksandra_kolton','email':'koltonevent@gmail.com'}
for k,v in C.items(): doc=doc.replace(v,f'%%C:{k}%%')

# ── скрипт страницы: чтение содержимого
def R(old,new,n=1):
    global doc
    once(old,n); doc=doc.replace(old,new)
R("static TH(p, w) { const i = p.indexOf('/');",
  "static TH(p, w) { if (/^(https?:|blob:|data:)/.test(p)) return p; if (p.slice(0, 3) === 'up/') return (window.KOLTON_MEDIA || '') + p.slice(3) + (w <= 800 ? '-m' : '-l') + '.jpg'; if (p.slice(0, 7) === ('as' + 'sets/')) return 'assets/'.slice(0, -7) + p; const i = p.indexOf('/');")
R("  static QUIZ0 = {","""  // содержимое из админки: заменяет встроенные списки; скрытое не показывается
  static applyContent(c) {
    if (!c || typeof c !== 'object') return;
    const C = Component, vis = (a) => (Array.isArray(a) ? a.filter(x => x && !x.hidden) : null), S = (v) => (v == null ? '' : String(v));
    const TX = c.texts || {}, tx = (k, d) => (TX[k] && TX[k] !== d.replace(/\\u00a0/g, ' ') ? window.KOLTON_TYPO(TX[k]) : d);
    C.CATS.forEach(x => { x.label = tx('cat.' + x.id + '.label', x.label); x.lead = tx('cat.' + x.id + '.lead', x.lead); });
    C.PRINCIPLES.forEach((x, i) => { x.title = tx('pr.' + (i + 1) + 't', x.title); x.text = tx('pr.' + (i + 1) + 'p', x.text); });
    const P = vis(c.programs), CI = C.CATS.map(x => x.id);
    if (P && P.length) {
      C.PROGRAMS = P.filter(p => p.id && p.title && CI.includes(p.cat)).map(p => ({ id: S(p.id), cat: p.cat, title: S(p.title), text: S(p.text), price: p.price ? S(p.price) : null,
        moods: (p.moods || []).filter(m => C.MOODS[m]), aud: p.aud || 'all', photo: p.photo ? C.TH(p.photo, 720) : null, pos: p.pos || '50% 50%', video: null }));
      const have = new Set(C.PROGRAMS.map(p => p.id)), known = new Set([].concat(...C.KW.map(k => k[1])));
      C.KW = C.KW.map(([re, ids]) => [re, ids.filter(id => have.has(id))]).filter(k => k[1].length);
      // новые программы сами попадают в умный подбор: по словам из названия
      const stop = /^(мастер|класс|программа|праздник|праздника|шоу|вечеринка|детский|детская|детское|большой|новый|новая|новое)$/;
      C.PROGRAMS.forEach(p => { if (known.has(p.id)) return; const w = p.title.toLowerCase().replace(/ё/g, 'е').split(/[^а-яa-z0-9]+/).filter(x => x.length > 3 && !stop.test(x)).map(x => (x.length > 6 ? x.slice(0, -2) : x.length > 4 ? x.slice(0, -1) : x)); if (w.length) C.KW.unshift([new RegExp('(^|[^а-яa-z0-9])(' + w.join('|') + ')'), [p.id]]); });
    }
    const ST = vis(c.stories);
    if (ST) {
      const L = ST.filter(s => s.title && (s.video || (s.slides && s.slides.length))).map(s => ({ id: S(s.id), title: S(s.title), sub: S(s.sub), theme: S(s.theme || s.chip || s.title), chip: S(s.chip), tags: (s.tags || []).map(S), cover: Math.min(s.cover || 0, Math.max(0, (s.slides || []).length - 1)),
        slides: (s.slides || []).map(x => [x.src, S(x.cap), x.pos || '50% 50%', x.fit ? 1 : 0]), ...(s.video ? { video: C.TH(s.video), poster: C.TH(s.poster || ''), caption: S(s.caption) } : {}) }));
      if (L.length) C.STORIES = L;
    }
    const TM = vis(c.team); if (TM && TM.length) C.TEAM = TM.map(t => ({ slot: S(t.id), name: S(t.name), photo: t.photo ? C.TH(t.photo, 1080) : '', pos: t.pos || '50% 30%', role: S(t.role), text: S(t.text), placeholder: S(t.name) }));
    const RV = vis(c.reviews); if (RV) C.REVIEWS = RV.map(r => ({ name: S(r.name), text: S(r.text) }));
  }
  static CONTENT_OK = (() => { try { Component.applyContent(window.KOLTON_CONTENT); return true; } catch (e) { console.error('[kolton] содержимое не применено', e); return false; } })();
  static QUIZ0 = {""")
R("  shouldPlayIntro() {\n    try {\n","  shouldPlayIntro() {\n    try {\n      if (window.KOLTON_PREVIEW) return false;\n")
R("    addEventListener('hashchange', this._onHash);\n    setTimeout(this._onHash, 0);","    addEventListener('hashchange', this._onHash);\n    setTimeout(this._onHash, 0);\n    if (window.KOLTON_PREVIEW) setTimeout(() => this.openPreview(window.KOLTON_PREVIEW), 60);")
R("  // ---------- stories ----------\n","""  // предпросмотр из админки: сразу открыть нужное место
  openPreview(p) {
    try {
      if (p.sel) { const el = document.querySelector(p.sel); if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' }); }
      if (p.program && Component.PROGRAMS.some(x => x.id === p.program)) this.openProgram(p.program);
      if (p.story) { const i = Component.STORIES.findIndex(x => x.id === p.story); if (i >= 0) this.openStory(i); }
    } catch (e) {}
  }
  // ---------- stories ----------
""")
R("isTilda: !!s.tilda, notTilda: !s.tilda,","isTilda: !!s.tilda || !!window.KOLTON_PREVIEW, notTilda: !s.tilda && !window.KOLTON_PREVIEW,")
R("    const tf = Component.tildaForm();\n    if (tf) { this.sendTilda(tf); return; }","    if (window.KOLTON_PREVIEW) { this.setState({ errors: {}, tsend: 'ok', demoSent: true }); return; }\n    const tf = Component.tildaForm();\n    if (tf) { this.sendTilda(tf); return; }")
# удалённые программы не должны ломать подбор
R("if (bday && kids && !hits.some(id => byId[id].cat === 'kids')) ['k1', 'k2'].forEach(id => {","if (bday && kids && !hits.some(id => byId[id].cat === 'kids')) ['k1', 'k2'].filter(id => byId[id]).forEach(id => {")
R("if (bday && !kids && !hits.length) {","if (bday && !kids && !hits.length && byId.p2) {")
R('''<sc-if value="{{ hasMoreReviews }}"''','''<sc-if value="{{ hasMoreReviews }}"''')
R("hasMoreReviews: !s.allReviews,","hasMoreReviews: !s.allReviews && Component.REVIEWS.length > 4,")

# ── список направлений и принципов тоже в «Тексты»
js=re.search(r'<script type="text/x-dc"[^>]*>(.*)</script>',doc,re.S).group(1)
open('/tmp/ke_component.js','w',encoding='utf-8').write(js)
node=r'''
const fs=require('fs');const js=fs.readFileSync('/tmp/ke_component.js','utf8');
global.window={KOLTON_TYPO:x=>x};global.document={querySelectorAll:()=>[]};
const React={createRef:()=>({})};class DCLogic{};
const C=new Function('DCLogic','React','window','document','location',js+';return Component;')(DCLogic,React,global.window,global.document,{hostname:'x'});
const un=u=>u.replace(/^https:\/\/thb\.tildacdn\.com\/([^/]+)\/-\/resize\/\d+x\/(.*)$/,'$1/$2');
const programs=C.PROGRAMS.map(p=>({id:p.id,cat:p.cat,title:p.title,text:p.text,price:p.price,moods:p.moods,aud:p.aud,photo:p.photo?un(p.photo):null,pos:p.pos}));
const stories=C.STORIES.map(s=>({id:s.id,title:s.title,sub:s.sub,theme:s.theme,chip:s.chip,tags:s.tags,cover:s.cover||0,slides:(s.slides||[]).map(x=>({src:x[0],cap:x[1],pos:x[2]||'50% 50%',...(x[3]?{fit:1}:{})})),...(s.video?{video:s.video,poster:s.poster,caption:s.caption}:{})}));
const team=C.TEAM.map(t=>({id:t.slot,name:t.name,role:t.role,text:t.text,photo:t.photo,pos:t.pos}));
const reviews=C.REVIEWS.map((r,i)=>({id:'r'+(i+1),name:r.name,text:r.text}));
console.log(JSON.stringify({programs,stories,team,reviews,cats:C.CATS,principles:C.PRINCIPLES}));
'''
d=json.loads(subprocess.run(['node','-e',node],capture_output=True,text=True,check=True).stdout)
CN={'kids':'Детские праздники','private':'Частные мероприятия','seasonal':'Сезонные предложения','shows':'Шоу-программы'}
nb=lambda s:s.replace('\u00a0',' ')
for c in d['cats']:
    fields.append(dict(key=f"cat.{c['id']}.label",group='cats',label='Направление: '+CN[c['id']],kind='line',max=30,def_=nb(c['label'])))
    fields.append(dict(key=f"cat.{c['id']}.lead",group='cats',label='Описание',kind='area',max=220,def_=nb(c['lead'])))
for k,p in enumerate(d['principles'],1):
    fields.append(dict(key=f'pr.{k}t',group='pr',label=f'Принцип {k}: название',kind='line',max=40,def_=nb(p['title'])))
    fields.append(dict(key=f'pr.{k}p',group='pr',label=f'Принцип {k}: описание',kind='area',max=180,def_=nb(p['text'])))
content={'v':1,'texts':{f['key']:f['def_'] for f in fields},'contacts':{'phone':C['phone'],'telegram':C['tg'],'email':C['email']},'programs':d['programs'],'stories':d['stories'],'team':d['team'],'reviews':d['reviews']}

# ── загрузчик в app.js
loader='''
  // ── содержимое из админки ──
  var ORIG = %s, TDEF = %s, CDEF = %s;
  var CONTENT_URL = %s;
  window.KOLTON_MEDIA = window.KOLTON_MEDIA || %s;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\\{\\{/g, '{ {'); }
  // неразрывные пробелы: короткие предлоги не висят в конце строки, тире не начинает строку
  function typo(s) { return String(s).replace(/ (—|–)/g, '\\u00a0$1').replace(/(^|[\\s(«])([а-яёА-ЯЁ]{1,2}) (?=\\S)/g, '$1$2\\u00a0').replace(/(^|[\\s(«\\u00a0])([а-яёА-ЯЁ]{1,2}) (?=\\S)/g, '$1$2\\u00a0').replace(/(\\d) (?=\\d{3}(\\D|$))/g, '$1\\u00a0'); }
  window.KOLTON_TYPO = typo;
  function words(s) { return typo(s).split(/ +/).filter(Boolean).map(function (w) { return '<span style="display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em"><span data-w="" style="display:inline-block">' + esc(w) + '</span></span>'; }).join(' '); }
  function contacts(c) {
    c = c || {}; var o = {}, k; for (k in CDEF) o[k] = CDEF[k];
    if (/^\\+?[\\d\\s()\\-]{7,24}$/.test(c.phone || '')) { o.phone = c.phone; o.tel = (c.phone.trim().charAt(0) === '+' ? '+' : '') + c.phone.replace(/\\D/g, ''); }
    if (/^[A-Za-z0-9_]{4,32}$/.test(c.telegram || '')) o.tg = c.telegram;
    if (/^[\\w.+\\-]+@[\\w\\-]+(\\.[\\w\\-]+)+$/.test(c.email || '')) o.email = c.email;
    return o;
  }
  function fill(doc, c) {
    var t = (c && c.texts) || {}, ct = contacts(c && c.contacts);
    return doc.replace(/%%%%T:([\\w.]+)%%%%/g, function (m, k) { var v = t[k]; if (typeof v !== 'string' || !v.trim() || v === TDEF[k]) return ORIG[k]; return k === 'hero.title' ? words(v) : esc(typo(v)); })
      .replace(/%%%%C:(\\w+)%%%%/g, function (m, k) { return ct[k]; });
  }
  var raw;
  function setContent(c) {
    if (c && c.v !== 1) c = null; // незнакомый формат: берём встроенное
    window.KOLTON_CONTENT = c || null;
    raw = fill(DOC, c).replace(/(["'(])assets\\//g, function (m, q) { return q + BASE + 'assets/'; });
  }
  function getContent(done) {
    if (window.KOLTON_CONTENT) return done(window.KOLTON_CONTENT);
    if (!CONTENT_URL || !window.fetch) return done(null);
    var over = false, fin = function (c) { if (!over) { over = true; done(c); } };
    var get = function (mode) { return fetch(CONTENT_URL, { cache: mode, credentials: 'omit' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
    // нет связи с хранилищем: сначала копия из памяти браузера, потом встроенное содержимое
    setTimeout(function () { if (!over) get('force-cache').then(fin, function () {}); }, 1800);
    setTimeout(function () { fin(null); }, 2600);
    get('no-cache').then(fin, function () { get('force-cache').then(fin, function () { fin(null); }); });
  }'''%(json.dumps(orig,ensure_ascii=False).replace('</','<\\/'),json.dumps({k:content['texts'][k] for k in orig},ensure_ascii=False),json.dumps(C,ensure_ascii=False),json.dumps(CONTENT_URL),json.dumps(MEDIA_URL))
def RT(old,new):
    global tail
    if tail.count(old)!=1: sys.exit(f'хвост: {tail.count(old)} × {old[:90]}')
    tail=tail.replace(old,new)
RT('''  var raw = DOC.replace(/(["'(])assets\\//g, function (m, q) { return q + BASE + 'assets/'; });''',loader)
RT("  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);","""  getContent(function (c) {
    try { setContent(c); } catch (e) { setContent(null); }
    if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
  });""")
out=re.sub(r'\(сборка \d+\)','(сборка 19)',head,count=1)+json.dumps(doc,ensure_ascii=False).replace('</script','<\\/script')+tail
# Telegram: шапка не закреплена, остаётся в начале страницы (правило студии 31.12.2026)
TG="/* Telegram: шапка не закреплена, остаётся в начале страницы (правило студии 31.12.2026) */\nif(window.top===window.self&&(window.TelegramWebviewProxy||/Telegram/i.test(navigator.userAgent)))document.documentElement.classList.add('in-tg');\n(function(){var s=document.createElement('style');s.textContent='html.in-tg #kolton-app header{position:absolute!important}html.in-tg #kolton-app section{scroll-margin-top:0!important}';document.head.appendChild(s)})();\n"
if 'in-tg' not in out: out=out.replace('*/\n','*/\n'+TG,1)
os.makedirs('site',exist_ok=True)
open('site/app.js','w',encoding='utf-8').write(out)
open('src/default-content.json','w',encoding='utf-8').write(json.dumps(content,ensure_ascii=False,indent=1))
for f in fields: f['def']=f.pop('def_')
open('src/fields.json','w',encoding='utf-8').write(json.dumps(fields,ensure_ascii=False,indent=1))
print('app.js',len(a),'→',len(out),'полей',len(fields),{k:len(v) for k,v in content.items() if hasattr(v,'__len__')},'json',len(json.dumps(content,ensure_ascii=False).encode()))
