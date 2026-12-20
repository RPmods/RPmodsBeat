const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const room={};
function client(uid,kind){
 const nodes={};
 const node=()=>({style:{},dataset:{},children:[],setAttribute(){},querySelectorAll(){return []},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},append(e){this.children.push(e);this.lastElementChild=e},remove(){}});
 const get=id=>nodes[id]??=node();
 const api={uid,now:()=>Date.now()+4500,request:async(path,method,value,root)=>{
  assert.equal(root,'rpbSynthDuels1');
  const [code,key]=path.split('/');
  if(method==='GET')return room[code];
  const data=room[code]??={}; assert(!data[key]);data[key]={...value,at:Date.now()};
 }};
 const ctx={CHERRY_LEVELS:[],document:{getElementById:get,createElement:node,body:node()},CBGame:{canSwitch:()=>true,profile:()=>({name:uid})},RPBAccountProfile:{guard:()=>true,synthTransport:()=>api},crypto:require('node:crypto').webcrypto,performance,setTimeout:fn=>setTimeout(fn,2)};
 ctx.window=ctx;
 for(const path of ['assets/levels/synth-wars/data.js','dev/alpha035/synth-duel.js'])vm.runInNewContext(fs.readFileSync(path,'utf8'),ctx);
 const d=ctx.SynthDuel;d.bind(side=>ctx.side=side);d.open();get('swOpponent').value=kind;
 return {ctx,d,get,start:()=>get('swStart').onclick()};
}
(async()=>{
 const a=client('Rod','host'),b=client('Max','join');
 const created=a.start();await new Promise(r=>setTimeout(r,1));b.get('swCode').value=a.get('swInvite').textContent;
 await Promise.all([created,b.start()]);assert.equal(a.ctx.side,'David');assert.equal(b.ctx.side,'Gary');
 assert.deepEqual(await Promise.all([a.d.ready(),b.d.ready()]),[true,true]);
 await Promise.all([a.d.settle(9040),b.d.settle(8830)]);
 assert.equal(a.d.current.score,8830);assert.equal(b.d.current.score,9040);
 for(const kind of ['easy','standard','expert']){
  const bot=client('Rod',kind);await bot.start();assert(bot.d.current.score>0&&bot.d.current.score<=10000);
  const wall=bot.get('synthBackdrop');wall.append({style:{}});wall.append({style:{}});
  bot.d.scene('David');assert.deepEqual([17,60,160].map(t=>{bot.d.draw(t,true,'David');return bot.get('game').dataset.synth}),['david','gary','both']);
  bot.d.reset();assert.equal(bot.d.current,null);
 }
 console.log('PASS room join, ready, cross-scores, three bots, three board turns, reset');
})().catch(error=>{console.error(error);process.exitCode=1});