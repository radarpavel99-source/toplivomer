// Поездка: текущие данные ЭБУ и накопление расхода. Без интерфейса.
const Live={
 // Ответ 21 01 без «61 01». Раскладка: спецификация KWP2000 АвтоВАЗ (Январь-5.1, M1.5.4N);
 // для Микас она предполагается, поэтому данные принимаются только после Live.check.
 ru(b){const n=b.length,w=i=>b[i]+b[i+1]*256;if(n>=70)return{t:b[2]*.75-48,volt:5.2+b[4]*.05,v:b[5],rpm:b[7]*40,rpm2:null,lph:(b[50]*256+b[51])*.0036};
  if(n<32)return null;return{t:b[8]-40,rpm:b[11]*40,rpm2:b[12]*10,v:b[17],volt:5.2+b[18]*.05,lph:w(n<34?26:28)/50}},
 // true: похоже на правду, false: нет, null: двигатель не работает, судить рано
 check(x,volt){if(!x||x.t<-40||x.t>130||x.v>200||(volt&&Math.abs(x.volt-volt)>1.2))return false;
  if(x.rpm2!==null&&x.rpm<2400&&Math.abs(x.rpm-x.rpm2)>70)return false;if(x.rpm<400)return x.lph<1?null:false;
  if(x.rpm>7500||x.lph>45||(x.v===0&&x.rpm<1200&&(x.lph>4||x.lph<.15)))return false;return true},
 has(m,p){return!!(m[2+((p-1)>>3)]&(128>>((p-1)&7)))},
 maf(rpm,map,iat,eng){return rpm*map/(iat+273)*eng*.8*28.97/8.314/120}, // г/с, наполнение 0,8
 lph(gs){return gs*3600/14.7/745}
};
// Источник данных: сам выбирает блок 21 01 или стандартные PID
class Source{
 constructor(elm,eng){this.e=elm;this.eng=eng;this.kind=elm.mode==='kwp'?'ru':'obd';this.good=0;this.bad=0;this.n=0;this.last={}}
 async read(){if(this.kind==='ru'){const r=await this.e.ask('2101');if(r.none)return null;const x=r.ok&&Live.ru(r.ok[0].slice(2));
   if(this.good<3){const V=await this.e.cmd('ATRV').catch(()=>''),volt=parseFloat((V.match(/\d+\.\d+/)||[])[0])||null,c=r.ok?Live.check(x,volt):false;
    if(c)this.good++;else if(c===false){this.good=0;if(++this.bad>=(r.ok?8:2)){const o=await this.e.ask('0100');if(!o.ok)throw Error('format');this.kind='obd';this.map=o.ok[0]}return{wait:true}}
    if(this.good<3)return c===null?{...x,lph:0,off:true}:{wait:true}}
   return Live.check(x,null)===false?{wait:true}:x}
  if(!this.map){const o=await this.e.ask('0100');if(!o.ok)return null;this.map=o.ok[0]}
  const p=async c=>{const r=await this.e.ask('01'+c);return r.ok?r.ok[0].slice(2):null},h=x=>Live.has(this.map,x),L=this.last,R=await p('0C');if(!R)return null;const rpm=(R[0]*256+R[1])/4,s=h(13)?await p('0D'):null;
  if(this.n++%8===0){const a=await p('05');if(a)L.t=a[0]-40;const V=await this.e.cmd('ATRV').catch(()=>'');L.volt=parseFloat((V.match(/\d+\.\d+/)||[])[0])||null;if(h(15)){const i=await p('0F');if(i)L.i=i[0]-40}}
  let g;if(h(16)){const m=await p('10');if(!m)return null;g=(m[0]*256+m[1])/100}else if(h(11)){if(!this.eng)throw Error('engine');const m=await p('0B');if(!m)return null;g=Live.maf(rpm,m[0],L.i??25,this.eng)}else throw Error('nofuel');
  this.good=3;return{rpm,v:s?s[0]:0,t:L.t??null,volt:L.volt??null,lph:rpm<200?0:Live.lph(g),off:rpm<200}}
}
class Trip{
 constructor(price,o,k=1,fuel){Object.assign(this,o||{k,fuel,s:[],step:5,start:0,sec:0,km:0,l:0,p:price,wl:0,ws:0,il:0,is:0,t0:null,t1:null,warm:null,gap:0,max:0});this.prev=null}
 add(x,now){if(!this.start)this.start=now;const a=this.prev;this.prev={x,now};if(x.t!==null&&!x.off){if(this.t0===null){this.t0=x.t;this.warm=x.t<60}this.t1=x.t;if(x.t>=70)this.warm=false}this.max=Math.max(this.max,x.v);const at=(now-this.start)/1000,z=this.s[this.s.length-1],R=v=>Math.round(v*10)/10;if(!z||at-z[0]>=this.step){this.s.push([Math.round(at),Math.round(x.v),x.t===null||x.t===undefined?null:Math.round(x.t),R(x.off?0:x.lph*this.k)]);if(this.s.length>240){this.s=this.s.filter((_,i)=>i%2===0);this.step*=2}}if(!a)return;
  const dt=(now-a.now)/1000;if(dt<=0)return;if(dt>10){this.gap+=dt;return}const l=(x.lph+a.x.lph)/2*dt/3600*this.k;this.l+=l;this.km+=(x.v+a.x.v)/2*dt/3600;if(x.off&&a.x.off)return;this.sec+=dt;
  if(this.warm){this.wl+=l;this.ws+=dt}else if(x.v<2){this.il+=l;this.is+=dt}}
 get rate(){return this.km>=.3?this.l/this.km*100:null}
 get sum(){return this.l*this.p}
 json(){const r=(v,k=1e4)=>Math.round(v*k)/k;return{k:r(this.k),fuel:this.fuel,s:this.s,start:this.start,sec:Math.round(this.sec),km:r(this.km),l:r(this.l),p:this.p,wl:r(this.wl),ws:Math.round(this.ws),il:r(this.il),is:Math.round(this.is),t0:this.t0,t1:this.t1,warm:this.warm,gap:Math.round(this.gap),max:this.max}}
}
if(typeof module!=='undefined')module.exports={Live,Source,Trip};
