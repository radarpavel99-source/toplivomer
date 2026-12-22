// Расчёты без привязки к интерфейсу.
const DAY=864e5;
const Core={
 TYPES:['Другое','Запчасти','Сервис','Мойка','Парковка','Страхование','Штрафы','Налог'],
 num(v){const s=String(v??'').replace(/[\s\u00a0]/g,'').replace(',','.');return/^-?(\d+\.?\d*|\.\d+)$/.test(s)?+s:NaN},
 sort(a){return a.slice().sort((x,y)=>(x.date<y.date?-1:x.date>y.date?1:0)||(x.odo??0)-(y.odo??0)||x.id-y.id)},
 sum(a,f){return a.reduce((s,x)=>s+f(x),0)},
 odo(c){return Math.max(c.mark?c.mark.odo:0,Core.recOdo(c))},
 recOdo(c){return Math.max(0,...c.refills.map(e=>e.odo),...c.costs.map(e=>e.odo||0),...c.incomes.map(e=>e.odo||0))},
 // Участки между соседними заправками: залитое в начале участка делится на его длину.
 // gap: между заправками была незаписанная, в расчёт расхода участок не берём.
 legs(c){const r=Core.sort(c.refills),o=[];for(let i=1;i<r.length;i++){const km=r[i].odo-r[i-1].odo,gap=r[i].gap===true;if(km>0)o.push({id:r[i-1].id,end:r[i].id,date:r[i].date,from:r[i-1].date,km,l:r[i-1].l,m:r[i-1].sum,gap});
   else if(km===0)r[i]={...r[i],l:r[i].l+r[i-1].l,sum:r[i].sum+r[i-1].sum}}return o},
 rates(g){const S=Core.sum,ok=g.filter(x=>!x.gap),km=S(ok,x=>x.km);return{rate:km?S(ok,x=>x.l)/km*100:null,ckm:km?S(ok,x=>x.m)/km:null}},
 // Точный расход между заправками «до полного»
 fullRate(c){let from=null,sum=0,L=0,K=0;for(const e of Core.sort(c.refills)){if(e.gap===true)from=null;sum+=e.l;if(e.full){if(from!==null&&e.odo>from){L+=sum;K+=e.odo-from}from=e.odo;sum=0}}return K?L/K*100:null},
 stats(c){const r=Core.sort(c.refills),n=r.length;if(!n)return null;const a=r[0],z=r[n-1],S=Core.sum;
  const km=Math.max(...r.map(e=>e.odo))-Math.min(...r.map(e=>e.odo)),days=Math.round((Date.parse(z.date)-Date.parse(a.date))/DAY),l=S(r,e=>e.l),m=S(r,e=>e.sum),costs=S(c.costs,e=>e.sum),inc=S(c.incomes,e=>e.sum);
  const pr=r.filter(e=>e.p>0),d=(x,y)=>y>0?x/y:null,{rate,ckm}=Core.rates(Core.legs(c)),range=rate?z.l/rate*100:null;
  return{n,km,days,l,m,costs,inc,rate,frate:Core.fullRate(c),kml:rate?100/rate:null,range,next:range===null?null:z.odo+range,price:pr.length?S(pr,e=>e.p)/pr.length:null,last:z.p||null,
   mday:d(m,days),lyear:d(l*365,days),lday:d(l,days),kmday:d(km,days),kmyear:d(km*365,days),ckm,ckmall:ckm===null?null:ckm+costs/km}},
 // Остаток: от последнего полного бака, а без него только из последней заправки.
 level(c){const r=Core.sort(c.refills),z=r[r.length-1],q=Core.rates(Core.legs(c)).rate;if(!z||!q)return null;const use=km=>Math.max(0,km)*q/100,now=Math.max(z.odo,Core.odo(c));let l=z.l,cap=z.l,exact=false;
  let k=-1;if(c.tank)r.forEach((e,i)=>{if(e.full)k=i;else if(e.gap===true)k=-1});
  if(k>=0){exact=true;cap=l=c.tank;for(let i=k+1;i<r.length;i++)l=Math.min(c.tank,Math.max(0,l-use(r[i].odo-r[i-1].odo))+r[i].l)}
  l=Math.max(0,l-use(now-z.odo));return{l,cap,exact,km:l/q*100}},
 // Подозрительно длинный участок: вероятно, заправку забыли записать.
 suspect(c){const g=Core.legs(c),q=Core.rates(g).rate;return g.filter(x=>!x.gap&&x.km>900&&x.l/x.km*100<q/3&&c.refills.find(e=>e.id===x.end).gap===undefined).pop()||null},
 // Итоги за период; key = '' | '2025' | '2025-03'
 period(c,key){const S=Core.sum,is=e=>e.date.startsWith(key),r=c.refills.filter(is),g=Core.legs(c).filter(is),km=S(g,x=>x.km),q=Core.rates(g),l=S(r,e=>e.l),m=S(r,e=>e.sum);
  return{n:r.length,l,m,km,rate:q.rate||0,ckm:q.ckm||0,price:l?m/l:0,costs:S(c.costs.filter(is),e=>e.sum),inc:S(c.incomes.filter(is),e=>e.sum)}},
 years(c){return[...new Set([...c.refills,...c.costs,...c.incomes].map(e=>e.date.slice(0,4)))].sort().reverse()},
 // Дата последнего известного пробега и темп за последний год записей
 pace(c){const r=Core.sort(c.refills),z=r[r.length-1];if(!z)return null;const from=Core.day(Date.parse(z.date)-365*DAY),a=r.find(e=>e.date>=from)||r[0],d=(Date.parse(z.date)-Date.parse(a.date))/DAY,all=(Date.parse(z.date)-Date.parse(r[0].date))/DAY;
  const v=d>=30?(z.odo-a.odo)/d:all>=30?(z.odo-r[0].odo)/all:0;if(!(v>0))return null;let date=z.date,odo=z.odo;for(const e of[...c.costs,...c.incomes,...(c.mark?[c.mark]:[])])if(e.odo>odo){odo=e.odo;date=e.date}else if(e.odo===odo&&e.date>date)date=e.date;return{v,date,odo}},
 due(c,today){const o=Core.odo(c),p=Core.pace(c);return c.reminders.filter(r=>!r.done).map(r=>{const km=r.odo?r.odo-o:null,days=r.date?Math.round((Date.parse(r.date)-Date.parse(today))/DAY):null;
   const eta=km!==null&&km>0&&p?new Date(Date.parse(p.date)+Math.min(36500,(r.odo-p.odo)/p.v)*DAY).toISOString().slice(0,10):null;
   return{r,km,days,eta,late:(km!==null&&km<=0)||(days!==null&&days<=0),soon:(km!==null&&km<=500)||(days!==null&&days<=14)||(eta!==null&&eta<=today)}})},
 conflict(c,odo,date,id){for(const e of c.refills){if(e.id===id)continue;if(e.date<date&&e.odo>odo)return{past:true,e};if(e.date>date&&e.odo<odo)return{past:false,e}}return null},
 csv(c,t){const q=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return/[";\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v},N=v=>v===null||v===undefined?'':String(Math.round(v*1e4)/1e4).replace('.',',');
  const a=[...c.refills.map(e=>[e.date,t[0],N(e.odo),N(e.l),N(e.p),N(e.sum),q(e.fuel),q(e.note)]),...c.costs.map(e=>[e.date,t[1],N(e.odo),'','',N(e.sum),q(e.type),q(e.note)]),...c.incomes.map(e=>[e.date,t[2],N(e.odo),'','',N(e.sum),'',q(e.note)])].sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);
  return'\ufeff'+[t[3],...a.map(x=>x.join(';'))].join('\r\n')},
 day(ms){const d=new Date(ms);return new Date(ms-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)},
 // Таблицы базы .db3 прежнего приложения -> наш формат
 fromDb(t){const N=v=>{const n=Core.num(v);return Number.isFinite(n)?n:0},O=v=>v===null||v===undefined||v===''?null:N(v);
  if(!t.cars||!t.refills||!t.cars.length)throw Error('Не та база');
  const fu=Object.fromEntries((t.fuels||[]).map(x=>[x._id,x.fuel])),ty=Object.fromEntries((t.expense_types||[]).map(x=>[x._id,String(x.title||'').replace(/^[\s.]+$/,'')||'Другое'])),cu=Object.fromEntries((t.currencies||[]).map(x=>[x._id,x.title]));
  const mv=(a,id)=>(a||[]).filter(x=>x.car_id===id).map(x=>({id:+x._id,date:Core.day(+x.time),odo:O(x.odometer),sum:N(x.sum),note:x.comment||'',type:x.type}));
  return Core.clean({v:2,active:+t.cars[0]._id,cars:t.cars.map(c=>({id:+c._id,name:[c.brand,c.model].filter(Boolean).join(' ')||'Автомобиль',cur:cu[c.currency_id]||'грн',
   refills:t.refills.filter(x=>x.car===c._id).map(x=>({id:+x._id,date:Core.day(+x.time),odo:N(x.odometer),fuel:fu[x.fuel]||'',l:N(x.amount),p:N(x.price),sum:N(x.sum),note:x.comment||''})),
   costs:mv(t.costs,c._id).map(x=>({...x,type:ty[x.type]||'Другое'})),incomes:mv(t.incomes,c._id).map(x=>({...x,type:''})),
   reminders:(t.reminders||[]).filter(x=>x.car_id===c._id).map(x=>{const done=x.archive==='1',km=String(x.type)==='0';return{id:+x._id,text:x.reminder||'Напоминание',odo:km?O(x.odometer):null,every:km?N(x.every):0,date:km?'':Core.day(+x.time),done:done?Core.day(+x.archive_time||+x.time):''}})}))})},
 clean(d){const bad=()=>{throw Error('Неверные данные')},n=(v,def)=>{const x=typeof v==='number'?v:NaN;if(Number.isFinite(x)&&x>=0)return x;return def===undefined?bad():def},s=(v,k=200)=>String(v??'').slice(0,k),dt=v=>/^\d{4}-\d\d-\d\d$/.test(v)?v:bad();
  if(!d||d.v!==2||!Array.isArray(d.cars)||!d.cars.length)bad();
  const mv=a=>a.map((e,i)=>({id:i+1,date:dt(e.date),odo:n(e.odo,null),type:s(e.type,40),sum:n(e.sum),note:s(e.note)}));
  const pick=(x,o)=>o.includes(x)?x:undefined;return{v:2,lang:pick(d.lang,['uk','ru']),theme:pick(d.theme,['dark','light'])||'auto',noupd:!!d.noupd,active:Math.max(1,d.cars.findIndex(c=>c.id===d.active)+1),tiles:Array.isArray(d.tiles)?d.tiles.map(x=>s(x,20)):null,cars:d.cars.map((c,i)=>({id:i+1,name:s(c.name,40),cur:s(c.cur,6),tank:n(c.tank,0),eng:n(c.eng,0),mark:c.mark?{date:dt(c.mark.date),odo:n(c.mark.odo)}:null,
   refills:c.refills.map((e,j)=>({id:j+1,date:dt(e.date),odo:n(e.odo),fuel:s(e.fuel,20),l:n(e.l),p:n(e.p),sum:n(e.sum),note:s(e.note),...(e.full?{full:true}:{}),...(typeof e.gap==='boolean'?{gap:e.gap}:{})})),costs:mv(c.costs),incomes:mv(c.incomes),
   reminders:c.reminders.map((r,j)=>({id:j+1,text:s(r.text),odo:n(r.odo,null),every:n(r.every,0),date:r.date?dt(r.date):'',done:r.done?dt(r.done):'',at:n(r.at,0)})),trips:(Array.isArray(c.trips)?c.trips:[]).slice(-1000).map((x,j)=>({id:j+1,...Object.fromEntries(['start','sec','km','l','p','wl','ws','il','is','gap','max'].map(k=>[k,n(x[k],0)])),t0:Number.isFinite(x.t0)?x.t0:null,t1:Number.isFinite(x.t1)?x.t1:null,note:s(x.note)})),scans:(Array.isArray(c.scans)?c.scans:[]).slice(0,30).map(x=>({date:dt(x.date),clr:!!x.clr,codes:x.codes.map(k=>({code:s(k.code,5),st:k.st==='now'?'now':'old'}))}))}))}}
};
if(typeof module!=='undefined')module.exports=Core;
