// Обмен с ЭБУ через ELM327: K-line, KWP2000. Транспорт (Bluetooth) снаружи: send(text), входящее в feed(text).
class Elm{
 constructor(send){this.tx=send;this.buf='';this.wait=null;this.log=[];this.mode=null;this.busy=Promise.resolve()}
 // Журнал не растёт бесконечно: начало обмена и свежий хвост
 note(x){this.log.push(x);if(this.log.length>1600)this.log.splice(300,600,'...')}
 feed(s){this.buf+=s.replace(/\0/g,'');const i=this.buf.indexOf('>');if(i<0||!this.wait)return;const r=this.buf.slice(0,i);this.buf='';const w=this.wait;this.wait=null;clearTimeout(w.t);this.note('< '+r.replace(/[\r\n]+/g,' | ').trim());w.ok(r)}
 fail(e){const w=this.wait;this.wait=null;if(w){clearTimeout(w.t);w.no(Error(e))}}
 // Одна команда за раз: ELM327 обрывает работу, если писать до приглашения «>»
 cmd(c,ms=3000){const run=()=>new Promise((ok,no)=>{this.buf='';this.note('> '+c);this.wait={ok,no,t:setTimeout(()=>{this.note('< timeout');this.fail('timeout')},ms)};this.tx(c+'\r')});const p=this.busy.then(run,run);this.busy=p.catch(()=>{});return p}
 static lines(r){return r.replace(/BUS INIT:?\s*\.*\s*(OK)?/gi,'\n').replace(/SEARCHING\.*/gi,'\n').split(/[\r\n]+/).map(x=>x.replace(/\s/g,'').toUpperCase()).filter(x=>/^([0-9A-F]{2})+$/.test(x)).map(x=>x.match(/../g).map(h=>parseInt(h,16)))}
 // Запрос к ЭБУ: {ok:[сообщения]} | {nrc} | {none}
 async ask(hex,ms=8000){const sid=parseInt(hex.slice(0,2),16);for(let k=0;k<4;k++){const r=await this.cmd(hex,ms),l=Elm.lines(r),ok=l.filter(b=>b[0]===sid+0x40);if(ok.length)return{ok};
   const n=l.filter(b=>b[0]===0x7F&&b[1]===sid).pop();if(n&&(n[2]===0x78||n[2]===0x21))continue;return n?{nrc:n[2]}:{none:true}}return{none:true}}
 async at(list){for(const c of list){const r=await this.cmd(c);if(/^\s*\?/m.test(r)&&/^AT(SP|SH)/.test(c))throw Error('adapter')}}
 async open(step=()=>{}){step('adapter');let v='';try{v=await this.cmd('ATZ',5000)}catch(e){v=await this.cmd('ATI',3000)}
  await this.at(['ATE0','ATL0','ATS1','ATH0','ATAL']);this.version=(v.match(/ELM\s?327[^\r\n]*/i)||[''])[0].trim();
  const V=await this.cmd('ATRV');this.volt=parseFloat((V.match(/\d+\.\d+/)||[])[0])||null;
  const kwp=['ATIB10','ATSH8110F1','ATST64','ATSW00'];
  const tries=[['kwp','KWP2000',['ATSP5',...kwp]],['kwp','KWP2000, ATFI',['ATSP5',...kwp,'ATFI']],['kwp','KWP2000, 5 baud',['ATSP4','ATIIA10',...kwp]],['obd','OBD-II, KWP fast',['ATD','ATE0','ATH0','ATAL','ATSP5']],['obd','OBD-II, KWP 5 baud',['ATSP4']],['obd','OBD-II, ISO 9141',['ATSP3']]];
  for(const[mode,name,init]of tries){step(name);await this.cmd('ATPC').catch(()=>{});await this.at(init);const r=await this.ask(mode==='kwp'?'1081':'0100',12000);
   if(!r.none){this.mode=mode;this.proto=name;return this}
   if(mode==='kwp'){const q=await this.ask('3E01',12000);if(!q.none){this.mode=mode;this.proto=name;return this}}}
  throw Error('ecu')}
 static code(h,l){return'PCBU'[h>>6]+((h>>4)&3)+(h&15).toString(16).toUpperCase()+l.toString(16).toUpperCase().padStart(2,'0')}
 static state(s){return(s&0x60)===0x60||(s&0x60)===0x40?'now':'old'}
 async ident(){if(this.mode!=='kwp')return'';const o=[];for(const c of['1A80','1A90','1A94']){const r=await this.ask(c);if(r.ok){const s=r.ok[0].slice(2).map(b=>b>31&&b<127?String.fromCharCode(b):' ').join('').replace(/\s+/g,' ').trim();if(s.length>3&&!o.includes(s))o.push(s)}}return o.join(', ')}
 async codes(){if(this.mode==='obd'){const out=[];for(const[c,st]of[['03','old'],['07','now']]){const r=await this.ask(c);if(r.none&&c==='03')throw Error('read');for(const m of r.ok||[])for(let i=1;i+1<m.length;i+=2)if(m[i]||m[i+1]){const k=Elm.code(m[i],m[i+1]);if(!out.some(x=>x.code===k))out.push({code:k,st})}}return out}
  for(const c of['1800FF00','18000000','1802FF00']){const r=await this.ask(c);if(!r.ok)continue;const out=[];for(const m of r.ok)for(let i=2;i+2<m.length&&(i-2)/3<m[1];i+=3)if(m[i]||m[i+1])out.push({code:Elm.code(m[i],m[i+1]),st:Elm.state(m[i+2])});
   const said=r.ok.reduce((a,m)=>a+m[1],0),got=r.ok.reduce((a,m)=>a+Math.floor((m.length-2)/3),0);if(got<said)this.cut=true;return out}
  throw Error('read')}
 async clear(){for(const c of this.mode==='obd'?['04']:['14FF00','140000']){const r=await this.ask(c);if(r.ok)return true}return false}
 // Блок текущих данных Микас: в журнал как есть, расшифровка неизвестна
 async raw(){if(this.mode==='kwp')await this.ask('2101')}
}
if(typeof module!=='undefined')module.exports=Elm;
