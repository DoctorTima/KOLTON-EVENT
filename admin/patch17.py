#!/usr/bin/env python3
"""Сборка 17: правки Колтонов от 23.12.2026. Вход: git show 85e0b67:app.js > /tmp/a15.js (сборка 15, до разметки под редактор), выход: /tmp/a17src.js. Дальше — build_site.py."""
import json,re,sys
a=open('/tmp/a15.js',encoding='utf-8').read()
i=a.index('var DOC = ')+10
doc,end=json.JSONDecoder().raw_decode(a[i:]); head,tail=a[:i],a[i+end:]
def R(old,new,n=1):
    global doc
    c=doc.count(old)
    if c!=n: sys.exit(f'ожидал {n}, нашёл {c}: {old[:140]}')
    doc=doc.replace(old,new)
nb='&nbsp;'
F="'Onest',Arial,sans-serif"
# ── подбор по шагам
R("sub: 'День рождения, семейный праздник для детей'","sub: 'День рождения, выписка, гендер-пати, семейный праздник, крещение'")
R("sub: 'Юбилей, свадьба, корпоратив, тимбилдинг'","sub: 'Юбилей, свадьба, корпоратив, спортивный тимбилдинг, выставка'")
R("sub: 'Новый год, Масленица, выпускной и другие даты'","sub: 'Новый год, Рождество, Масленица, выпускной'")
R("sub: 'Яркий номер к уже задуманному событию'","sub: 'Яркий номер, который можно добавить в любой праздник'")
R("{ v: 'кафе или ресторан', label: 'Кафе или ресторан' }, { v: 'на улице', label: 'На улице' }, { v: 'зал или офис', label: 'Зал или офис' }","{ v: 'ресторан или лофт', label: 'Ресторан или лофт' }, { v: 'на улице', label: 'На улице' }, { v: 'спортивная арена', label: 'Спортивная арена' }")
R("title = 'Каким должно быть настроение?'","title = 'Какой формат вам ближе?'")
R("""      { v: 'a', label: 'Активное', sub: 'Игры, движение, шоу-эффекты' },
      { v: 't', label: 'Театральное', sub: 'Персонажи, сюжет, спектакль' },
      { v: 'c', label: 'Творческое', sub: 'Мастер-классы, опыты, образы' },""","""      { v: 'a', label: 'Активное', sub: 'Спорт, интерактив, шоу' },
      { v: 'c', label: 'Творческое', sub: 'Мастер-классы, опыты, квесты' },
      { v: 't', label: 'Театральное', sub: 'Спектакли, мюзиклы, сюжеты' },""")
# ── направления
R("lead: 'Детский день рождения — настоящее событие. Образ собирается с художником-визажистом, сценарий прописывает режиссёр, танцы ставятся с хореографом.'","lead: 'Детский день рождения — настоящее событие. Есть много готовых сценариев с импровизацией, а можно разработать свой: с режиссёром, художником и хореографом.'")
R("lead: 'Юбилеи, свадьбы, корпоративы и тимбилдинги с ведущим, который","lead: 'Юбилеи, свадьбы, корпоративы, выставки и выездные спортивные тимбилдинги с ведущим, который")
R("lead: 'Спектакли, иллюзии, научные и бумажные шоу, мастер-классы. Можно выбрать одно яркое событие или добавить его к празднику.'","lead: 'Спектакли, иллюзии, научные и бумажные шоу, мастер-классы. Можно выбрать одно яркое событие или добавить его в любой праздник.'")
# ── программы
R("['k3','kids','Star Kids',","['k3','kids','Челленджи',")
R("['p4','private','Тимбилдинг','Командные игры и приключения, в которых участвует каждый гость.'","['p4','private','Тимбилдинг','Выездной спортивный тимбилдинг: командные игры и приключения, в которых участвует каждый гость.'")
# выписка и гендер-пати — к детским праздникам, как в подборе
s5="    ['s5','seasonal','Малышник','Праздник, на котором гости узнают пол будущего малыша: декор, фотозона, конкурсы.',null,'c','adults'],\n"
s6="    ['s6','seasonal','Выписка','Красивая встреча мамы и малыша из роддома.',null,'t','adults'],\n"
R(s5,''); R(s6,'')
k5="    ['k5','kids','Мастер-класс граффити','Городская графика переносится на футболки гостей.',null,'c','kids'],\n"
R(k5,k5+s5.replace("'seasonal'","'kids'").replace("'Праздник, на котором","'Гендер-пати: праздник, на котором")+s6.replace("'seasonal'","'kids'"))
# Новый год: первым в сезонных
s2="    ['s2','seasonal','Новый год','Дед Мороз и Снегурочка приходят в выбранные дату и время.',null,'t','kids'],\n"
R(s2,'')
s1="    ['s1','seasonal','Выпускной',"
R(s1,"    ['s2','seasonal','Новогодняя сказка у вас дома','Новый год 2026–2027. Дед Мороз и Снегурочка приедут к вам в гости! Подарите детям настоящее волшебство: весёлые игры, хоровод, загадки, поздравление и, конечно, подарки. Праздник пройдёт прямо у вас дома — тепло, весело и по-настоящему сказочно.',null,'t','all'],\n"
     "    ['s9','seasonal','Ёлка на улице','Новогодний праздник на свежем воздухе: Дед Мороз, эльфы, катание на упряжке с хаски, олени и дрессированные животные, горячее угощение.',null,'a','all'],\n"+s1)
h2="    ['h2','shows','Кукольный спектакль','Музыкальные истории"
R(h2,"    ['h35','shows','Спектакль на заказ','Придумаем и поставим выездной спектакль под ваш праздник: драматический, кукольный или музыкальный. С режиссёром, художником, хореографом и профессиональными актёрами.',null,'t','all'],\n"+h2)
TH=lambda p:"Component.TH('%s', 720)"%p
R("s2: [Component.TH('tild3935-3438-4034-b733-363138643136/photo-0030.jpg', 720), '50% 35%'],","s2: ['assets/photos/ny-dm-snegurochka.jpg', '50% 40%'],\n    s9: ['assets/photos/ny-dm-street.jpg', '50% 40%'],\n    h35: ["+TH('tild3638-3662-4765-a564-383038613966/-1394.JPG')+", '50% 40%'],")
R("      if (q.occasion === 'kids' && p.aud === 'kids') s += 1;","      if (q.occasion === 'kids' && p.aud === 'kids') s += 1;\n      if (q.occasion === 'kids' && p.aud === 'adults') s -= 3; // выписка и гендер-пати — не к дню рождения ребёнка")
# умный подбор
R("[/нов(ый|ого|ым|огодн)|дед(а)? мороз|снегурочк|елк/, ['s2']]","[/нов(ый|ого|ым|огодн)|дед(а)? мороз|снегурочк|елк|рождеств/, ['s2', 's9']], [/олен|хаски|упряжк/, ['s9', 'h17']]")
R("[/тренд|блогер|звезд/, ['k3']]","[/тренд|блогер|звезд|челлендж/, ['k3']]")
R("[/иммерсив|спектакл/, ['h1']]","[/спектакл/, ['h35', 'h1', 'h2']], [/иммерсив/, ['h1']]")
R("[/пол (будущего )?(малыша|ребенка)|гендер|малышник/, ['s5']]","[/пол (будущего )?(малыша|ребенка)|гендер|малышник/, ['s5']], [/спортивн/, ['p4']]")
R("first ? first.title : null;","first ? (/^s[29]$/.test(first.id) ? 'Новый год' : first.title) : null;")
# ── праздники: без числа
R("{{ stCountLabel }}, которые сделала команда Kolton. Откройте","Праздники, которые сделала команда Kolton. Откройте")
# «Очень странные дела»: два кадра с гостями убраны, подписи — по содержанию снимков
R("""      ['tild3761-6534-4664-a231-366338323633/A-112.jpg', 'Реквизит для заданий квеста', '50% 50%'],
      ['tild6365-3130-4436-b731-636135323335/A-9.jpg', 'Эмоции настоящие', '50% 30%'],
      ['tild3533-3638-4366-b338-613333343631/A-124.jpg', 'Торт в стиле сериала', '50% 35%'],
""","""      ['tild3761-6534-4664-a231-366338323633/A-112.jpg', 'Торт в стиле сериала', '50% 50%'],
      ['tild6365-3130-4436-b731-636135323335/A-9.jpg', 'Шары и декор в красно-чёрной гамме', '50% 30%'],
""")
R("""      ['tild6139-6262-4431-b662-346533633366/A-244.jpg', 'Шары и декор в красно-чёрной гамме', '50% 50%', 1],
""","")
# «Волшебник Изумрудного города»: только артисты и детали, без гостей и имени ребёнка
OZ=[('tild6238-6332-4633-b261-613831663735/-1304.JPG','Саксофонист встречает музыкой','50% 35%'),
 ('assets/photos/oz-poodle.jpg','Артист и дрессированный пудель','50% 50%'),
 ('assets/photos/oz-poodles.jpg','Номер с дрессированными пуделями','50% 50%'),
 ('tild3638-3662-4765-a564-383038613966/-1394.JPG','Страшила — один из героев сказки','50% 50%',1),
 ('assets/photos/oz-white-poodle.jpg','Белый пудель слушается с одного жеста','50% 50%'),
 ('tild3064-3861-4437-b734-343764393134/-1036.JPG','Артист в цилиндре с букетом','50% 35%'),
 ('tild6237-6538-4162-b430-313561616231/-1301.JPG','Живой вокал на лужайке','50% 35%'),
 ('tild3231-3764-4835-b435-336461306564/-1303.JPG','Живая гитара','50% 35%'),
 ('tild3130-3237-4435-b866-353939396630/-1091.JPG','Образы продуманы до деталей','50% 35%'),
 ('tild3631-3039-4435-b865-356236343137/-1277.JPG','Артист между выходами','50% 50%',1),
 ('tild6564-3665-4164-b866-333536306666/-1160.JPG','Сладкая вата','50% 35%'),
 ('tild3762-3262-4861-a432-623433613566/-1324.JPG','Мишка из сладкой ваты','50% 35%'),
 ('tild3339-3264-4663-a662-653831383238/-1017.JPG','Всё готово к мастер-классу','50% 35%'),
 ('tild3636-6535-4666-a465-373135623537/-1762.JPG','Торт в тему праздника','50% 35%')]
m=re.search(r'    \{"id":"c05", title: "Волшебник Изумрудного города".*?"slides":(\[\[.*?\]\])\}',doc)
old=json.loads(m.group(1)); assert len(old)==26
keep={x[0].split('/')[0] for x in OZ if x[0].startswith('tild')}|{'tild6562-3363-4432-a531-666434383937','tild3130-3233-4161-b763-613137373530','tild3039-6361-4938-b838-613465666536'}
print('убрано кадров c05:',[x[0].split('/')[1] for x in old if x[0].split('/')[0] not in keep])
R(m.group(0),m.group(0).replace(m.group(1),json.dumps([list(x) for x in OZ],ensure_ascii=False,separators=(',',':'))).replace('"cover":8','"cover":0'))
# «Ёлки» — первой
NY=[('ny-team','Дед Мороз, Снегурочка и эльфы',1,'42%'),('ny-dm-snegurochka','Дед Мороз и Снегурочка приедут к вам в гости'),('ny-gift','И, конечно, с подарками'),('ny-snegurochka','Снегурочка у камина'),
 ('ny-guitar','Дед Мороз ещё и на гитаре играет'),('ny-elves','Эльфы разбирают подарки',1),('ny-stage','Выход на сцену: праздник для большого зала'),('ny-dm-street','Ёлка на улице, в снегопад'),
 ('ny-husky','Хаски ждут гостей у саней',0,'12%'),('ny-rabbit','Кролик в корзинке',1),('ny-goat','Козочка в снегу'),('ny-straw','Соломенные фигурки в декоре'),
 ('ny-cocoa','Горячий напиток на морозе'),('ny-plov','Плов из казана'),('ny-close','С Новым годом!')]
st="  static STORIES = [\n"
R(st,st+"    { id: 'elki', title: \"Ёлки\", sub: \"Дома, на сцене и на улице\", theme: \"Новый год\", chip: \"Новый год\", tags: [\"Артисты\",\"Шоу\"], cover: 0, slides: [\n"
  +''.join("      ['assets/photos/%s.jpg', '%s', '%s 50%%'%s],\n"%(n[0],n[1],n[3] if len(n)>3 else '50%',', 1' if len(n)>2 and n[2] else '') for n in NY)+"    ] },\n")
# ── полный цикл
R("Подбираем программу под ваши вкусы и бюджет.</p>","Мы агентство полного цикла: делаем праздник от&nbsp;и&nbsp;до. Подбираем программу под ваши вкусы и бюджет.</p>")
full=[('Сценарий и режиссура','Готовая программа или своя история'),('Артисты и ведущие','Театральные актёры, музыканты, шоу'),('Спектакли на заказ','Выездные: драматические, кукольные'),('Декор и оформление','Фотозоны, шары, реквизит в тему'),('Торт и сладости','Сладкий стол в стиле праздника')]
how_end="<p style=\"margin:0;max-width:36em;font:400 17px/1.55 'Onest',Arial,sans-serif\">Всё идёт по согласованному графику, а вам остаётся получать удовольствие.</p></div>\n      </li>\n    </ol>\n  </div>\n</section>"
R(how_end,how_end.replace("\n  </div>\n</section>","""
    <div data-reveal="up" style="min-width:0;display:flex;flex-direction:column;gap:clamp(18px,2vw,24px)">
      <h3 style="margin:0;font:700 clamp(24px,2.2vw,32px)/1.1 'Onest',Arial,sans-serif;letter-spacing:-.015em">Праздник от&nbsp;и&nbsp;до</h3>
      <ul style="margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:0 clamp(16px,2vw,32px);border-bottom:1px solid rgba(23,27,86,.35)">
"""+''.join(f"""        <li style="min-width:0;padding:18px 0 22px;border-top:1.5px solid #171B56"><h4 style="margin:0 0 6px;font:700 19px/1.2 'Onest',Arial,sans-serif">{t}</h4><p style="margin:0;font:400 16px/1.45 'Onest',Arial,sans-serif">{p}</p></li>
""" for t,p in full)+"""      </ul>
    </div>
    </div>
  </div>
</section>"""))
R("""    <ol style="flex:1.5 1 480px;min-width:0;margin:0;padding:0;""","""    <div style="flex:1.5 1 480px;min-width:0;display:flex;flex-direction:column;gap:clamp(36px,4vw,56px)">
    <ol style="min-width:0;margin:0;padding:0;""")
# ── адрес с якорем: на Тильде до загрузки сайта прокрутку занимает текст для поисковиков
R("""{ const h = location.hash.slice(1), el = h && h[0] !== '/' && h !== 'top' ? document.getElementById(h) : null; if (el && scrollY < 8) setTimeout(() => { if (scrollY < 8) scrollTo(0, el.getBoundingClientRect().top - 72 + scrollY); }, 0); }""",
  """{ const h = location.hash.slice(1), seo = !!document.querySelector('.kolton-seo'); if (h && h[0] !== '/' && h !== 'top') setTimeout(() => { const el = document.getElementById(h); if (el && (seo || scrollY < 8)) scrollTo(0, el.getBoundingClientRect().top - 72 + scrollY); }, seo ? 80 : 0); }""")
# ── фонд
R("""text-transform:uppercase">Партнёрство</p>""","""text-transform:uppercase">Волонтёрство</p>""")
R("Kolton Event&nbsp;— партнёр благотворительного фонда «ГАЛЧОНОК». Фонд","Больше 10&nbsp;лет мы&nbsp;— волонтёры-актёры благотворительного фонда «ГАЛЧОНОК»: участвуем в&nbsp;его спектаклях. Фонд")
i=doc.index("  wantCharity = () => {"); j=doc.index("\n  };\n",i)+6; doc=doc[:i]+doc[j:]
doc=re.sub(r"\s*wantCharity: this\.wantCharity,","",doc)
# ── контакты
R("Работаем в&nbsp;основном в&nbsp;Москве и&nbsp;выезжаем в&nbsp;другие города и&nbsp;страны: проводили праздники в&nbsp;Греции, Хорватии и&nbsp;ОАЭ.","Работаем в&nbsp;Москве и&nbsp;по&nbsp;всей России, в&nbsp;Черногории и&nbsp;Дубае, выезжаем и&nbsp;в&nbsp;другие страны: проводили праздники в&nbsp;Греции и&nbsp;Хорватии.")
R("""+7 909 942-51-15<span style="font:500 14px/1 'Onest',Arial,sans-serif">Телефон</span>""","""<span style="white-space:nowrap">+7 909 942-51-15</span><span style="font:500 clamp(13px,3.6vw,14px)/1.35 'Onest',Arial,sans-serif;text-align:right">Телефон, <span style="white-space:nowrap">WhatsApp, MAX</span></span>""")
R("""font:700 clamp(20px,1.8vw,24px)/1.2 'Onest',Arial,sans-serif;overflow-wrap:anywhere" style-hover="color:#EBB82D">koltonevent@gmail.com<span style="font:500 14px/1""","""font:700 clamp(17px,max(5.2vw - 1px,1.8vw - 3px),20px)/1.2 'Onest',Arial,sans-serif;overflow-wrap:anywhere" style-hover="color:#EBB82D">koltonevent@gmail.com<span style="flex:none;font:500 14px/1""")
mail="""koltonevent@gmail.com<span style="flex:none;font:500 14px/1 'Onest',Arial,sans-serif">Почта</span></a></li>
      </ul>"""
R(mail,mail+"""
      <p data-reveal="up" data-reveal-delay="2" style="margin:0;font:500 16px/1.5 'Onest',Arial,sans-serif;color:#F7F5EF">На связи каждый день с&nbsp;10:00 до&nbsp;22:00</p>""")
# мессенджеры в форме
R("[['phone', 'Телефон'], ['telegram', 'Telegram'], ['email', 'Почта']].map(([v, label])","[['phone', 'Телефон'], ['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['max', 'MAX'], ['email', 'Почта']].map(([v, label])")
R("M = { phone: 'Телефон', telegram: 'Telegram', email: 'Почта' }","M = { phone: 'Телефон', telegram: 'Telegram', whatsapp: 'WhatsApp', max: 'MAX', email: 'Почта' }",2)
R("      telegram: { label: 'Ник в Telegram',","      whatsapp: { label: 'Номер в WhatsApp', type: 'tel', mode: 'tel', auto: 'tel', ph: '+7 900 000-00-00' },\n      max: { label: 'Номер в MAX', type: 'tel', mode: 'tel', auto: 'tel', ph: '+7 900 000-00-00' },\n      telegram: { label: 'Ник в Telegram',")
R("if (!c) e.contact = f.method === 'phone' ?","const byPhone = ['phone', 'whatsapp', 'max'].includes(f.method);\n    if (!c) e.contact = byPhone ?")
R("else if (f.method === 'phone' && c.replace(","else if (byPhone && c.replace(")
R('hint-placeholder-count="3">\n                <button type="button" aria-pressed="{{ mo.on }}"','hint-placeholder-count="5">\n                <button type="button" aria-pressed="{{ mo.on }}"')
open('/tmp/a17src.js','w',encoding='utf-8').write(head+json.dumps(doc,ensure_ascii=False).replace('</script','<\\/script')+tail)
print('ok',len(a),len(doc))
