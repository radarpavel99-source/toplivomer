// Копия, фото, документы, газ, АЗС, виджет, экран бортового компьютера. Подключается после app.js и запускает приложение.
// ---- Автоматическая копия ----
let bkT=0;
function dirty(){LS('bkDirty',1);clearTimeout(bkT);bkT=setTimeout(bkRun,4000)}
function bkRun(){clearTimeout(bkT);if(LS('bkDirty')&&S.cars.length&&N?.backupName?.()){LS('bkDirty',0);N.backup(JSON.stringify(S))}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)bkRun()});
window.appBackup=ev=>{if(ev==='picked'){LS('bkDirty',1);LS('bkErr',0);return bkRun()}if(ev==='ok'){LS('bkAt',Date.now());LS('bkErr',0)}else{LS('bkErr',1);LS('bkDirty',1)}if($('#ov').hidden&&(page==='set'||page==='home'))render()};
const bkSet=()=>{const n=N?.backupName?.();return`<p class="mut">${n?t('Файл: {0}',esc(n))+'<br>'+(LS('bkErr')?`<span class="warn">${t('Остання копія не записалася. Виберіть файл ще раз.')}</span>`:LS('bkAt')?t('Остання копія: {0}',dstr(Core.day(LS('bkAt')))+' '+tm(LS('bkAt'))):''):t('Застосунок сам оновлюватиме файл після кожної зміни. Збережіть його на Google Диск, щоб дані вціліли, якщо телефон загубиться. Фото до копії не входять.')}</p><div class="stack"><button class="s" data-a="bkpick">${n?t('Вибрати інше місце'):t('Увімкнути')}</button>${n?`<button class="s" data-a="bkoff">${t('Вимкнути')}</button>`:''}</div>`};
const bkNote=()=>LS('bkErr')&&N?.backupName?.()?`<div class="note"><b>${t('Автоматична копія не записалася')}</b><div class="act"><button class="s" data-a="bkpick">${t('Вибрати файл ще раз')}</button></div></div>`:'';

// ---- Фото ----
let ph=null;
function photoF(e){ph={cur:e?.img||'',orig:e?.img||'',made:[]};return N?.photoPick?`<div class="ph" id="ph">${phHtml()}</div>`:''}
const phHtml=()=>{const d=ph.cur&&N.photo(ph.cur);return(d?`<img src="${d}" alt="${t('Фото')}">`:ph.cur?`<p class="mut">${t('Фото не знайдено в цьому телефоні.')}</p>`:'')+`<div class="act"><button type="button" class="s" data-a="phcam">${t('Сфотографувати')}</button><button type="button" class="s" data-a="phgal">${t('З галереї')}</button></div>${ph.cur?`<button type="button" class="d w" data-a="phdel">${t('Прибрати фото')}</button>`:''}`};
const phShow=()=>{const e=$('#ph');if(e&&ph)e.innerHTML=phHtml()};
window.appPhoto=n=>{if(!n)return toast(t('Не вдалося додати фото'));if(!ph)return N.photoDel(n);ph.made.push(n);ph.cur=n;phShow()};
function phSave(){if(!ph)return;const c=ph.cur;for(const x of new Set([...ph.made,ph.orig]))if(x&&x!==c)N?.photoDel?.(x);ph=null;return c||undefined}
function phDrop(){if(ph)for(const x of ph.made)N.photoDel(x);ph=null}

// ---- Документы ----
const docLeft=d=>d.days>0?t('ще {0}',pl(d.days,'день|дні|днів')):d.days===0?t('закінчується сьогодні'):t('прострочено на {0}',pl(-d.days,'день|дні|днів'));
const docList=c=>`<h2>${t('Документи')}</h2>`+(Core.docs(c,today()).map(x=>`<button class="ev" data-a="doc" data-id="${x.d.id}"><span class="ico">${ic('list')}</span><span class="a"><b>${esc(x.d.name)}</b><span class="mut num">${t('діє до {0}',dstr(x.d.until))}${x.d.note?'<br>'+esc(x.d.note):''}</span></span><span class="b num ${x.days<=14?'warn':'mut'}">${docLeft(x)}</span></button>`).join('')||`<p class="mut">${t('Додайте страховку чи техогляд, і застосунок нагадає за 30 і 7 днів.')}</p>`)+`<button class="s w" style="margin-top:12px" data-a="doc">${t('Додати документ')}</button>`;
const docNote=()=>S.cars.length?Core.docs(car(),today()).filter(x=>x.days<=14).map(x=>`<div class="note"><b>${esc(x.d.name)}</b><p class="${x.days<=0?'warn':'mut'}">${docLeft(x)}</p><div class="act"><button class="s" data-a="doc" data-id="${x.d.id}">${t('Продовжити')}</button></div></div>`).join(''):'';

// ---- АЗС ----
const stNames=c=>{const m={};for(const e of Core.sort(c.refills))if(e.st)m[e.st]=e.date;return Object.keys(m).sort((a,b)=>m[a]<m[b]?1:-1).slice(0,8)};
const stPick=c=>{const a=stNames(c);return a.length?`<div class="chips">${a.map(x=>`<button type="button" data-a="stset" data-k="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''};
function stStat(c){const a=Core.stations(c);if(!a.length)return`<h2>${t('Порівняння АЗС')}</h2><p class="mut">${t('Вказуйте АЗС під час заправки, і тут з’явиться, де кілометр дешевший.')}</p>`;
 return`<h2>${t('Порівняння АЗС')}</h2>`+a.map(z=>kv(esc(z.st)+(z.g?', '+(z.g==='gas'?t('газ'):t('бензин')):'')+`<br><span class="mut">${pl(z.n,'заправка|заправки|заправок')}, ${mny(z.price,2)}/${t('л')}</span>`,z.ckm===null?'—':mny(z.ckm,2)+'/'+t('км'),z.rate===null?t('чекаємо наступну заправку'):f(z.rate,1)+' '+t('л/100 км')+(z.legs<3?', '+t('мало даних'):''))).join('')+`<p class="mut">${t('Порівнюйте після трьох і більше заправок на кожній: на витрату впливають ще погода й дорога.')}</p>`}

// ---- Газ и бензин ----
const lvl=c=>Core.dual(c)?Core.level(Core.only(c,'gas')):Core.level(c);
const dualTxt=c=>{if(!Core.dual(c))return'';const b=Core.level(Core.only(c,'pet'));return`<br>${t('Показано запас на газі.')}${b?' '+t('Бензину близько {0} л.',f(b.l,1)):''}`};
function fuelStat(c){if(!c.refills.some(e=>Core.isGas(e.fuel)))return'';let h=`<div class="hh"><h2>${t('Газ і бензин')}</h2><button data-a="lpg">${t('Налаштувати')}</button></div>`;
 if(Core.dual(c)){for(const[g,n]of[['gas',t('Газ')],['pet',t('Бензин')]]){const q=Core.rates(Core.legs(Core.only(c,g))),r=c.refills.filter(e=>Core.isGas(e.fuel)===(g==='gas'));h+=kv(n,q.rate?f(q.rate,2)+' '+t('л/100 км'):t('мало даних'),f(Core.sum(r,e=>e.l))+' '+t('л')+', '+mny(Core.sum(r,e=>e.sum)))}h+=`<p class="mut">${t('Літри кожного пального поділено на весь пробіг, бо частку шляху на газі невідомо.')}</p>`}
 const z=Core.lpg(c);if(z.need)return h+`<p class="mut">${z.need==='rate'?t('Щоб порахувати економію, вкажіть витрату на бензині до встановлення газу.'):t('Економія з’явиться, коли будуть записані ціна бензину й пробіг на газі.')}</p>`;
 return h+kv(t('Економія на газі'),mny(z.save),t('{0} на 1 км, бензин {1} л/100 км',mny(z.per,2),f(z.base,1)))+(z.cost?z.left>0?kv(t('До окупності ГБО'),mny(z.left),z.leftKm?t('ще близько {0} км',f(z.leftKm)):''):kv(t('ГБО окупилося'),t('так'),t('зверху {0}',mny(-z.left))):'')}
const tfuel=c=>Core.dual(c)?localStorage.getItem('tfuel')==='pet'?'pet':'gas':c.refills.some(e=>Core.isGas(e.fuel))?'gas':'';
const tprice=c=>{const g=tfuel(c);return Core.stats(g&&Core.dual(c)?Core.only(c,g):c)?.last||0};

// ---- Поправка и предупреждения поездки ----
const tcorr=c=>{const k=opt().corr&&Core.corr(c,Core.dual(c)?tfuel(c):'');return k?k.k:tfuel(c)==='gas'?1.15:1};
const corrTxt=c=>{if(!opt().corr)return t('Поправку за чеками вимкнено.');const k=Core.corr(c,Core.dual(c)?tfuel(c):'');return k?t('Поправка за чеками: {0} % ({1})',(k.k>=1?'+':'−')+f(Math.abs(k.k-1)*100,1),pl(k.n,'проміжок|проміжки|проміжків')):t('Поправка за чеками з’явиться, коли між двома заправками до повного бака буде записано майже всі поїздки.')+(tfuel(c)==='gas'?' '+t('Поки що для газу додано 15 %.'):'')};
const AL={};
function talert(x,now){const hold=(k,on,ms,title,text)=>{const a=AL[k]??={};if(!on){a.from=0;return''}a.from||=now;if(now-a.from<ms)return'';if(!a.at||now-a.at>180000||now<a.at){a.at=now;N?.alert?.(title,text)}return title+'. '+text};
 const run=!x.off&&x.rpm>900;tr.al=hold('hot',x.t!==null&&x.t>=opt().hot&&x.t<140,2000,t('Двигун перегрівається: {0} °C',f(x.t)),t('Зупиніться й дайте йому охолонути.'))||hold('low',run&&x.volt&&x.volt<12.8,20000,t('Низька напруга: {0} В',f(x.volt||0,1)),t('Можливо, генератор не заряджає акумулятор.'))||hold('high',run&&x.volt>15.3,20000,t('Висока напруга: {0} В',f(x.volt||0,1)),t('Перевірте регулятор напруги.'))}

// ---- Автозапись ----
function known(){const a=localStorage.getItem('elm');let d='';try{d=N?.btDevices?.()||''}catch(e){}return a&&d.startsWith('[')&&JSON.parse(d).some(x=>x.addr===a)?a:''}
function autoTrip(){if(!opt().auto||!S.cars.length||tr.st!=='idle'||elm||dg.st==='busy'||Math.abs(Date.now()-LS('autoAt'))<300000)return;const a=known();if(a)A.tgo(0,a,true)}

// ---- Экран бортового компьютера ----
function hud(on){if($('#hud').hidden===!on)return;$('#hud').hidden=!on;N?.keepScreen?.(on);if(on)hudDraw();else theme()}
function hudDraw(){if($('#hud').hidden||!tr.o)return;const o=tr.o,x=tr.x||{},mv=x.v>5&&!x.off,c=(v,l)=>`<div><b class="num">${v}</b><span class="u">${l}</span></div>`;
 $('#hud').innerHTML=`<button class="x" data-a="hudoff">${t('Закрити')}</button>${tr.al?`<div class="al" role="alert">${tr.al}</div>`:tr.note==='silent'?`<div class="u">${t('Немає зв’язку з блоком')}</div>`:''}<div><div class="n num">${o.rate===null?'—':f(o.rate,1)}</div><div class="u">${t('л/100 км, середня')}</div></div><div class="r">${c(mv?f(x.lph/x.v*100,1):f(x.off?0:x.lph||0,1),mv?t('зараз, л/100 км'):t('зараз, л/год'))}${c(f(o.sum,o.sum<100?1:0),esc(tcar().cur))}${c(f(o.km,1),t('км'))}${c(x.t==null?'—':f(x.t)+'°',t('двигун'))}</div>`}

// ---- Графики поездки: три отдельных, общее время ----
let LN=null;
function lines(x){if(!x.s||x.s.length<3)return'';LN=x.s;const T=x.s[x.s.length-1][0]||1,W=340,H=92;
 const one=(i,n,u,d)=>{const p=x.s.filter(q=>q[i]!==null);if(p.length<3)return'';const v=p.map(q=>q[i]),hi=Math.max(...v),lo=i===2?Math.min(...v):0,Y=z=>H-6-(z-lo)/(hi-lo||1)*(H-14);
  return`<div class="ln" data-i="${i}" data-u="${u}" data-d="${d}" data-lo="${lo}" data-hi="${hi}"><div class="hd"><span class="mut">${n}, ${u}</span><b class="num">${t('найбільше {0}',f(hi,d))}</b></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${n}: ${t('від {0} до {1}',f(Math.min(...v),d),f(hi,d))}"><path d="M0 ${H-6}H${W}" stroke="var(--line)" vector-effect="non-scaling-stroke"/><path d="${p.map((q,k)=>(k?'L':'M')+(q[0]/T*W).toFixed(1)+' '+Y(q[i]).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path class="cur" stroke="var(--ink)" vector-effect="non-scaling-stroke"/></svg></div>`};
 return`<h2>${t('Графіки')}</h2><p class="mut num" id="lnr" aria-live="polite">${t('Проведіть пальцем по графіку, щоб побачити значення.')}</p>`+one(1,t('Швидкість'),t('км/год'),0)+one(2,t('Температура двигуна'),'°C',0)+one(3,t('Витрата'),t('л/год'),1)+`<div class="hd mut num" style="display:flex;justify-content:space-between"><span>0</span><span>${dur(T)}</span></div>`}
const lnMove=e=>{const b=e.target.closest?.('.ln');if(!b||!LN)return;const r=b.getBoundingClientRect(),T=LN[LN.length-1][0]||1,at=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*T,q=LN.reduce((a,z)=>Math.abs(z[0]-at)<Math.abs(a[0]-at)?z:a);
 for(const c of $('#sh').querySelectorAll('.ln .cur'))c.setAttribute('d',`M${(q[0]/T*340).toFixed(1)} 0V86`);$('#lnr').textContent=`${Math.floor(q[0]/60)}:${String(q[0]%60).padStart(2,'0')}: ${f(q[1])} ${t('км/год')}, ${q[2]===null?'':f(q[2])+' °C, '}${f(q[3],1)} ${t('л/год')}`};
for(const k of['pointerdown','pointermove'])$('#sh').addEventListener(k,lnMove);

// ---- Виджет ----
function widget(){if(!N?.widget)return;const c=car();if(!c)return N.widget('{}');const L=lvl(c),d=Core.due(c,today()).find(x=>x.late||x.soon),o=Core.docs(c,today()).find(x=>x.days<=14);
 N.widget(JSON.stringify({name:c.name,big:L?f(L.km)+' '+t('км'):'—',sub:o?o.d.name+': '+docLeft(o):d?d.r.text+': '+left(d):L?t('близько {0} л',f(L.l,1)):t('Запас ходу'),btn:t('Заправка')}))}
// Введённый вручную пробег точнее посчитанного по поездкам
const real=(c,d)=>{if(c.mark?.auto&&d>=c.mark.date)c.mark=null};

Object.assign(A,{bkpick(){N?.backupPick?N.backupPick('toplivomer-auto.json'):toast(t('Доступно в застосунку'))},bkoff(){if(confirm(t('Вимкнути автоматичну копію? Уже записаний файл залишиться.'))){N.backupOff();LS('bkErr',0);render()}},
 phcam(){N.photoPick(true)},phgal(){N.photoPick(false)},phdel(){ph.cur='';phShow()},stset(_,k){$('#sh').elements.st.value=k},tf(_,k){localStorage.setItem('tfuel',k);render()},hud(){hud(true)},hudoff(){hud(false)},
 doc(id){const c=car(),a=c.docs??=[],e=a.find(x=>x.id===id);sheet(e?t('Змінити документ'):t('Новий документ'),(e?'':`<div class="chips">${['Автоцивілка','Техогляд','КАСКО','Посвідчення водія'].map(n=>`<button type="button" data-a="docpre" data-k="${t(n)}">${t(n)}</button>`).join('')}</div>`)+F('name',t('Назва'),e?e.name:'','maxlength="60"')+D(e?e.until:'',t('Діє до'),'')+F('note',t('Номер або коментар'),e?e.note:'',TX)+photoF(e),()=>{const n=val('name'),d=val('date');if(!n)return t('Введіть назву');if(!d)return E().date;put(a,e,{name:n,until:d,note:val('note'),img:phSave()});N?.askNotify?.()},e&&drop(a,e))},
 docpre(_,k){$('#sh').elements.name.value=k;$('#sh').elements.date.focus()},
 lpg(){const c=car();sheet(t('Газове обладнання'),F('gtank',t('Об’єм газового балона, л'),c.gtank?inp(c.gtank):'')+F('grate',t('Витрата на бензині до газу, л/100 км'),c.grate?inp(c.grate):'')+F('gcost',t('Вартість ГБО з установленням')+', '+esc(c.cur),c.gcost?inp(c.gcost):'')+`<p class="mut">${t('Якщо витрату не вказати, застосунок візьме її із заправок до першої заправки газом.')}</p>`,()=>{const o={};for(const k of['gtank','grate','gcost']){o[k]=val(k)?nv(k):0;if(!(o[k]>=0))return t('Перевірте числа')}Object.assign(c,o);toast(t('Збережено'))})},
 topt(){const o=opt();let d=[];try{d=JSON.parse(N?.btDevices?.()||'[]')}catch(e){}
  sheet(t('Налаштування поїздок'),ck('auto',t('Починати запис, коли відкриваю застосунок біля адаптера'),o.auto)+ck('corr',t('Виправляти витрату за чеками'),o.corr)+ck('odo',t('Додавати кілометри поїздок до пробігу'),o.odo)+'<div style="height:12px"></div>'+F('hot',t('Попереджати про перегрів від, °C'),inp(o.hot))+`<label>${t('Нагадувати про запис, коли телефон під’єднався до')}<select name="link"><option value="">${t('не нагадувати')}</option>${d.map(x=>`<option value="${esc(x.addr)}" ${x.addr===o.link?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><p class="mut">${t('Виберіть магнітолу. Сам адаптер ELM327 до телефона не під’єднується.')}</p>`,()=>{const h=nv('hot');if(!(h>=80&&h<=130))return t('Вкажіть температуру від 80 до 130 °C');S.opt={auto:on('auto'),corr:on('corr'),odo:on('odo'),hot:h,link:val('link')};N?.link?.(S.opt.link,t('Почати запис поїздки?'),t('Торкніться, щоб під’єднатися до ELM327'));if(S.opt.link)N?.askNotify?.();LS('autoAt',Date.now());toast(t('Збережено'))})}});
render();sync();ucheck(false);autoTrip();if(LS('bkDirty'))bkRun();
// Первый запуск после обновления
{const v=N?.version?.();if(v&&localStorage.getItem('ver')!==v){if(S.cars.length)toast(t('Оновлено до версії {0}',v));localStorage.setItem('ver',v)}}
