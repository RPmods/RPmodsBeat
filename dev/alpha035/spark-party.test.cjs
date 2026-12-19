/* Party orchestration regression, using isolated fake transports and DOM. */
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const src=["artists.js","spark-party.js"].map(name=>fs.readFileSync(path.join(__dirname,name),"utf8")).join("\n");
let clock=10000,sequence=0,nextRoom=0,published=null;
const db={},rooms={},invites={};
const copy=v=>v==null?null:JSON.parse(JSON.stringify(v));
function get(base,parts){return parts.reduce((o,k)=>o?.[k],base);}
function put(base,parts,value){const key=parts.pop();let o=base;for(const k of parts)o=o[k]??={};if(value===null)delete o[key];else o[key]=copy(value);}
function client(uid){
 const elements={},storage={},node=()=>({children:[],dataset:{},textContent:"",value:"5",hidden:false,disabled:false,setAttribute(){},append(...c){this.children.push(...c)},replaceChildren(...c){this.children=c}});
 const $=id=>elements[id]??=node();$("roomSetup").dataset.mode="public";const format=$("rpbPartyFormat");format.value="duel";format.children=[node(),node(),node()];Object.defineProperty(format,"selectedOptions",{get:()=>[format.children[0]]});
 const profile=uid==="Host"?{name:uid,char:"neko",looks:{neko:{cloth:"winter-neko",hair:"silver",outfit:"original"}}}:{name:uid,char:"ruby",looks:{ruby:{cloth:"violet",hair:"peach",eyes:"aqua",accessory:"moon"}}};
 let rejectLooks=uid==="Host";
 let session=null,groupError="",joinedSlot=null;
 const t={uid,now:()=>clock,readProfile:async()=>({value:{profile:copy(profile)}}),request:async(p,m="GET",v,root="rpbSparkV1",opts={})=>{
  const base=root==="rpbSparkPartyV1"?db:root==="rpbPartyInvitesV1"?invites:rooms,parts=p.split("/");
  if(m==="GET"){const value=copy(get(base,parts));return opts.versioned?{value,etag:"fixture"}:value;}
  if(v?.look){assert.equal(opts.etag,"fixture");if(rejectLooks)throw Object.assign(Error("Reglas anteriores"),{status:403});}
  if(v&&typeof v==="object"){v=copy(v);if(v.at?.[".sv"])v.at=clock;if(v.createdAt?.[".sv"])v.createdAt=clock;}
  put(base,parts,v);return v;
 },create:async(meta)=>{const id="ABCDEF"+String(++nextRoom).padStart(6,"0");rooms[id]={meta:{...meta,host:uid},slots:{0:{uid}}};return {id,slot:0}},join:async(id,preferred)=>{const slot=preferred??1;assert.ok(!rooms[id].slots[slot]);rooms[id].slots[slot]={uid};joinedSlot=slot;return {id,slot}},publishPartyMatch:async(id,size)=>{assert.equal(size,5);assert.equal(rooms[id].slots[1].uid,"Peer");published=id;return true}};
 const window={addEventListener(){},CherryMotion:{applyStatic(el,char,look){el.preview=copy({char,look});}}};
 vm.runInNewContext(src,{window,document:{getElementById:$,createElement:node},sessionStorage:{setItem:(k,v)=>storage[k]=v,getItem:k=>storage[k]||null,removeItem:k=>delete storage[k]},crypto:{getRandomValues:a=>{a.fill(++sequence);return a}},setInterval:()=>1,clearInterval(){},navigator:{clipboard:{writeText:async()=>{}}},JSON,Object,Array,Number,String,Math,Error});
 const controller=window.RPBSparkParty.mount({transport:t,assign:s=>session=s,getSession:()=>session,getRoom:()=>session?rooms[session.id]:null,config:(mode,size)=>({mode,size,publicMatch:mode==="public",difficulty:"hard"}),notice:s=>groupError=s,leaveMatch:async()=>{if(session)delete rooms[session.id];session=null}});
 return {$,controller,t,profile,allowLooks:()=>{rejectLooks=false;},preview:(i)=>$("rpbPartySlots").children[i].children[0].preview,get session(){return session},get joinedSlot(){return joinedSlot},get error(){return groupError},returned:()=>{session=null}};
}
(async()=>{
 const a=client("Host"),b=client("Peer"),c=client("Observer");
 assert.equal(a.$("rpbPartySlots").children[0].dataset.occupied,"yes");assert.equal(a.controller.count(),1);assert.equal(a.$("rpbPartyShare").hidden,true);assert.equal(a.$("rpbPartyJoinBox").hidden,false);
 assert.equal(a.$("rpbPartySlots").children[1].dataset.occupied,"no");
 await a.controller.tick();assert.equal(a.$("rpbPartySlots").children[0].children[1].textContent,"Host");
 assert.deepEqual(a.preview(0),{char:"neko",look:{cloth:"winter-neko",hair:"silver"}});
 await a.$("rpbPartyCreatePrivate").onclick();assert.ok(a.controller.has());await a.controller.inviteFriend("Peer");const privateId=Object.keys(db)[0];assert.equal(invites.Peer[privateId],"Host");assert.match(a.$("rpbPartyCode").textContent,/Solo amigos/);
 b.$("rpbPartyInput").value=privateId;await b.$("rpbPartyJoin").onclick();assert.equal(b.controller.has(),false);
 await a.$("rpbPartyCreate").onclick();const id=a.$("rpbPartyCode").textContent;assert.equal(id,privateId);assert.match(id,/^[A-F0-9]{12}$/);assert.equal(a.$("rpbPartyShare").hidden,false);assert.equal(a.$("rpbPartyJoinBox").hidden,true);
 b.$("rpbPartyInput").value=id;await b.$("rpbPartyJoin").onclick();assert.ok(b.controller.has());await a.controller.tick();
 assert.equal(a.$("rpbPartySlots").children.length,5);assert.equal(a.controller.count(),2);assert.equal(b.controller.count(),2);assert.equal(b.$("rpbPartyFriends").disabled,true);
 assert.deepEqual(a.preview(0),{char:"neko",look:{cloth:"winter-neko",hair:"silver"}});
 assert.deepEqual(b.preview(0),{char:"neko",look:{}});
 assert.equal(a.error,"Grupo abierto por código.");
 await b.controller.tick();await a.controller.tick();
 assert.deepEqual(a.preview(1),{char:"ruby",look:b.profile.looks.ruby});
 a.allowLooks();clock+=61000;await a.controller.tick();await b.controller.tick();
 assert.deepEqual(b.preview(0),{char:"neko",look:{cloth:"winter-neko",hair:"silver"}});
 // Winter combinations also survive a subsequent profile edit and still filter invalid values.
 a.profile.looks.neko={cloth:"winter-neko",hair:"silver",eyes:"aqua",accessory:"bad/value"};
 clock+=16000;await a.controller.tick();await b.controller.tick();
 assert.deepEqual(b.preview(0),{char:"neko",look:{cloth:"winter-neko",hair:"silver",eyes:"aqua"}});
 assert.deepEqual(db[id].members[0].look,{cloth:"winter-neko",hair:"silver",eyes:"aqua"});
 b.profile.looks.ruby={cloth:"original",accessory:"bad/value"};clock+=16000;await b.controller.tick();await a.controller.tick();
 assert.deepEqual(a.preview(1),{char:"ruby",look:{}});
 assert.equal(db[id].members[1].look,undefined);
 await a.$("rpbPartyStart").onclick();assert.ok(a.session);assert.ok(a.controller.blocks());
 await a.controller.tick();assert.equal(published,null);
 await b.controller.tick();assert.equal(b.joinedSlot,1);assert.equal(b.session.id,a.session.id);
 await a.controller.tick();assert.equal(published,a.session.id);assert.ok(a.controller.blocks());
 clock+=9000;await a.controller.tick();assert.equal(a.controller.blocks(),false);
 const room=a.session.id;rooms[room].start=clock;await a.controller.complete(room);await b.controller.complete(room);a.returned();b.returned();await a.controller.tick();await a.controller.tick();await b.controller.tick();
 assert.ok(a.controller.has()&&b.controller.has());assert.equal(a.controller.active(),false);assert.equal(b.controller.active(),false);
 c.$("rpbPartyInput").value=id;await c.$("rpbPartyJoin").onclick();await a.controller.tick();
 assert.equal(a.$("rpbPartyDuel").hidden,false);
 a.$("rpbPartyDuelOpponent").value="Peer";
 await a.$("rpbPartyDuelForm").onsubmit({preventDefault(){}});
 assert.equal(db[id].launch.opponent,"Peer");assert.equal(rooms[a.session.id].meta.size,1);
 await c.controller.tick();assert.equal(c.session,null);
 assert.match(c.$("rpbPartyState").textContent,/partida interna en curso/);
 await b.controller.tick();await a.controller.tick();assert.equal(b.session.slot,1);
 const duel=a.session.id;clock+=1000;rooms[duel].start=clock;
 await c.controller.complete(duel);assert.equal(db[id].done.Observer,undefined);
 await a.controller.complete(duel);await b.controller.complete(duel);
 a.returned();b.returned();await a.controller.tick();await c.controller.tick();
 assert.equal(c.controller.active(),false);assert.equal(a.controller.count(),3);
 await c.$("rpbPartyLeave").onclick();
 await b.controller.tick();await b.$("rpbPartyLeave").onclick();assert.equal(b.controller.has(),false);await a.controller.tick();assert.equal(a.$("rpbPartyStart").disabled,true);
 console.log("PASS party creation, equipped outfits, legacy fallback, outfit removal, invite join, matchmaking, reserved duel and departure");
})().catch(e=>{console.error(e);process.exit(1)});
