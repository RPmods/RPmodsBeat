const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const room={};let slot=null,offset=0;
function client(uid,kind,legacy=false){
 const nodes={};
 const node=()=>({set innerHTML(html){if(html.startsWith('<b>')||html.startsWith('<small>'))this.children=[node(),node(),node(),node()]},classList:{add(){},remove(){}},previousElementSibling:{},replaceChildren(){this.children=[]},style:{},dataset:{},children:[],setAttribute(){},querySelectorAll(){return []},querySelector(s){return s==='.swPair'?{}:null},showModal(){this.open=true},close(){this.open=false},append(e){this.children.push(e);this.lastElementChild=e},remove(){}});
 const get=id=>nodes[id]??=node();
 const api={uid,now:()=>Date.now()+offset,request:async(path,method,value,root)=>{
  if(root==='rpbSynthQueue1'){
   if(method==='GET')return slot;
   slot=value;return value;
  }
  assert.equal(root,'rpbSynthDuels1');
  const [code,key]=path.split('/');
  if(method==='GET')return key?room[code]?.[key]:room[code];
  if(legacy&&key.startsWith('ready')&&value.artist)throw Object.assign(Error('Denied'),{status:403});
  const data=room[code]??={}; assert(key.startsWith('live')||!data[key]);return data[key]={...value,at:Date.now()};
 }};
 const ctx={CHERRY_LEVELS:[],document:{querySelector:()=>null,getElementById:get,createElement:node,body:node()},CBGame:{canSwitch:()=>true,profile:()=>({name:uid,char:uid==='Max'?'guizz':'ruby'})},RPBAccountProfile:{guard:()=>true,synthTransport:()=>api},crypto:require('node:crypto').webcrypto,performance,setTimeout:fn=>setTimeout(fn,2)};
 ctx.window=ctx;ctx.RPBArtists={ids:['ruby','guizz']};
 for(const path of ['assets/levels/synth-wars/data.js','dev/alpha035/synth-duel.js'])vm.runInNewContext(fs.readFileSync(path,'utf8'),ctx);
 const d=ctx.SynthDuel;d.bind(side=>ctx.side=side);d.open();get('swOpponent').value=kind;
 return {ctx,d,get,start:()=>get('swStart').onclick()};
}
(async()=>{
 const a=client('Rod','host'),b=client('Max','join');
 const created=a.start();await new Promise(r=>setTimeout(r,1));b.get('swCode').value=a.get('swInvite').textContent;
 await Promise.all([created,b.start()]);assert.equal(a.ctx.side,'David');assert.equal(b.ctx.side,'Gary');
 let started=false;
 const early=a.d.ready().then(ok=>{started=true;return ok});
 await new Promise(r=>setTimeout(r,10));assert.equal(started,false);
 assert.deepEqual(await Promise.all([early,b.d.ready()]),[true,true]);
 assert.equal(a.d.current.avatar,'guizz');
 assert.equal(b.d.current.avatar,'ruby');
 assert.equal(a.d.current.start,b.d.current.start);
 for(const client of [a,b]){
  const s=client.d.current.mine;
  for(let i=0;i<s.total;i++)client.d.hit('perfect');
  assert.equal(s.points,13000);assert.equal(s.bonus,1000);
  for(let i=0;i<2;i++)client.get("synthBackdrop").append({style:{}});
  client.d.scene(client.ctx.side);
  client.d.draw(1,true,client.ctx.side);
  const panel=client.d.current.panel;
  assert.equal(panel.children[2].dataset.artist,client.d.current.avatar);
  client.d.draw(19,true,client.ctx.side);
  assert.equal(panel.dataset.turn,'rest');
  for(const [time,role] of [[25,'David'],[60,'Gary'],[160,'both']]){
   client.d.draw(time,true,client.ctx.side);
   assert.equal(panel.dataset.turn,role==='both'?'both':role===client.ctx.side?'mine':'foe');
   assert.equal(panel.hidden,false);
   const actors=panel.children.filter(el=>el.className?.startsWith('swActor '));
   assert.equal(actors.length,2);
   assert.equal(actors.filter(el=>el.className.includes('swLocal')).length,1);
   assert.equal(actors[1].dataset.artist,client.ctx.CBGame.profile().char);
  }
 }
 await new Promise(r=>setTimeout(r,5));
 assert.equal(b.d.current.foe.points,13000);
 await Promise.all([a.d.settle(9040),b.d.settle(8830)]);
 assert.equal(a.d.current.score,8830);assert.equal(b.d.current.score,9040);
 const x=client('X','quick',true),y=client('Y','quick',true);
 const pending=x.start();await new Promise(r=>setTimeout(r,5));
 await Promise.all([pending,y.start()]);assert.equal(x.d.current.rival,'Y');assert.equal(y.d.current.rival,'X');
 for(const c of [x,y])c.d.scene(c.ctx.side);
 assert.deepEqual(await Promise.all([x.d.ready(),y.d.ready()]),[true,true]);
 for(const c of [x,y])assert.equal(c.d.current.panel.children[2].dataset.artist,'neko');
 offset=13000;
 for(const kind of ['quick']){
  const bot=client('Rod',kind);await bot.start();const s=bot.d.current.mine;
  for(let i=0;i<9;i++)bot.d.hit('perfect');
  bot.d.hit('great');assert.equal(s.streak,0);
  for(let i=0;i<10;i++)bot.d.hit('perfect');
  assert.equal(s.blocks,1);assert(s.bonus>0);
  bot.d.hit('perfect',true);assert.equal(s.streak,0);
  assert.equal(bot.d.current.online,false);assert.equal(await bot.d.ready(),true);
  const wall=bot.get('synthBackdrop');wall.append({style:{}});wall.append({style:{}});
  bot.d.scene('David');bot.d.draw(0,true,'David');assert.equal(bot.d.current.score,0);
  assert.equal(bot.d.current.panel.children[2].dataset.artist,bot.d.current.avatar);
  assert.equal(bot.get('game').dataset.duel,'yes');
  bot.d.draw(30,true,'David');const before=bot.d.current.score;
  bot.d.draw(50,true,'David');assert.equal(bot.d.current.score,before);
  bot.d.draw(65,true,'David');assert(bot.d.current.score>before);
  assert.deepEqual([25,60,160].map(t=>{bot.d.draw(t,true,'David');return bot.get('game').dataset.synth}),['david','gary','both']);
  let writes=0;
  for(const el of wall.children.slice(0,2))el.style=new Proxy({}, {set(obj,key,value){writes++;obj[key]=value;return true}});
  for(let frame=0;frame<120*200;frame++)bot.d.draw(frame/120,true,'David');
  assert(writes<10001);console.log('200 s at simulated 120 Hz, opacity writes:',writes);
  bot.d.complete();
  const duel=bot.d.current, portraits=[];
  bot.d.results(duel,{name:'Rod',char:'ruby'},(art,char)=>portraits.push(char),'ruby',true,false);
  assert.deepEqual(portraits,['ruby',duel.avatar,'ruby',duel.avatar]);
  assert(['guizz','meli','neko','zomby','ruby'].includes(duel.avatar));
  for(const root of ['teamReview','teamWinner']){
   const opponent=bot.get(root).children[0].children[1];
   assert.equal(opponent.children[2].textContent,duel.rival);
   assert.equal(opponent.children[3].textContent,duel.score.toLocaleString('es-PE')+' pts');
  }
  bot.d.reset();assert.equal(bot.d.current,null);
 }
 console.log('PASS room join, ready, cross-scores, quick pairing, expert fallback, three board turns, reset');
})().catch(error=>{console.error(error);process.exitCode=1});