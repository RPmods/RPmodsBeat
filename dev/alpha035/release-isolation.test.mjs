import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
const root=new URL("../../",import.meta.url);
const stable="f784ee3f36b896abea3bdf72ea6631e76f98f98c",alpha="0b055f13841d51b40dcd04839a8f4c31afbd2c1a";
const read=path=>readFileSync(new URL(path,root),"utf8");
const at=(sha,path)=>execFileSync("git",["show",sha+":"+path],{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
const legacyLink='<a class="secondary" href="alpha035.html" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none">Volver a Alpha 0.35 (versión pública)</a>';
for(const path of ["game.js","motion.js","online.js","team33.js","alpha-notice.js","firebase-config.js"]){
 assert.equal(read(path),at(stable,path),"Stable asset changed: "+path);
 if(!["firebase-config.js","online.js","game.js","motion.js"].includes(path))assert.equal(read("alpha035-"+path),at(alpha,path),"Alpha asset differs from validated commit: "+path);
}
assert.equal(read("alpha0343.html").replace(legacyLink,""),at(stable,"index.html"));
let online=at(alpha,"online.js");
online=online.replace("$('accountOpen').textContent=logged?'Mi cuenta':'Iniciar sesión'","$('accountOpen').textContent=logged?'Mi cuenta':valid?'Iniciar sesión':'Cuenta y progreso'").replace("!valid?'Firebase sin configurar'","!valid?'Progreso local · cuentas anteriores en Alpha 0.34.3'").replace(":'Inicia sesión desde Perfil para buscar jugadores reales.'",":valid?'Inicia sesión desde Perfil para buscar jugadores reales.':'Casual Lite online aún no está habilitado; puedes jugar localmente.'").replace("$('accountLogin').disabled=$('accountRegister').disabled=authBusy;","$('accountLogin').disabled=$('accountRegister').disabled=authBusy||!valid;$('accountReset').disabled=authBusy||!valid;");
online=online.replace("function authView(view){for(","function authView(view){if(!valid)view='offline';$('rpbLegacyAccount').hidden=valid;for(").replace("if(!authBusy)authView(b.dataset.authView)","if(valid&&!authBusy)authView(b.dataset.authView)");
assert.equal(read("alpha035-online.js"),online);
const originalGame=at(alpha,"game.js").replace("document.documentElement.dataset.device=settings.deviceProfile;","document.documentElement.dataset.device=settings.deviceProfile;\n Object.assign(settings,RPBRenderPreferences.normalize(settings));RPBRenderPreferences.apply(settings,settings.deviceProfile);for(const key of RPBRenderPreferences.keys)$(key).checked=settings[key];").replace("videoQualityByDevice:{...draftVideoQuality},mobileLane:","videoQualityByDevice:{...draftVideoQuality},...Object.fromEntries(RPBRenderPreferences.keys.map(k=>[k,$(k).checked])),mobileLane:");
assert.equal(read("alpha035-game.js"),originalGame.replace("$('walletCount').textContent=num(profile.coins);","$('walletCount').textContent=num(profile.coins);$('rpbCrystalBalance').textContent=num(profile.tickets);$('rpbShardBalance').textContent=num(Math.max(0,Number(profile.rpbGacha?.shards)||0));const seasonXP=Math.max(0,Number(profile.rpbProgress?.seasonXP)||0);$('rpbLobbyLevel').textContent='Nivel '+Math.min(50,1+Math.floor(seasonXP/1000));$('rpbLobbyXP').value=seasonXP>=49000?1000:seasonXP%1000;"));
const originalMotion=at(alpha,"motion.js").replace("function wanted(){return typeof location!=='undefined'&&new URLSearchParams(location.search).get('rpb-pixi-characters')==='1'}","function wanted(){return typeof window!=='undefined'&&window.RPBRenderPreferences?window.RPBRenderPreferences.enabled('characters'):typeof location!=='undefined'&&new URLSearchParams(location.search).get('rpb-pixi-characters')==='1'}").replace("function draw(ctx,im,v){\n   if(state==='legacy')warm();","function draw(ctx,im,v){\n   if(!wanted())return false;\n   if(state==='legacy')warm();").replace("status:()=>({state,draws})","status:()=>({state:wanted()?state:'legacy',draws})");
assert.equal(read("alpha035-motion.js"),originalMotion);
assert.ok(read("index.html").includes('id="rpbLegacyAccount"'));
assert.equal(read("index.html"),read("alpha035.html"),"Default page and Alpha entry differ");
assert.ok(read("index.html").includes("<title>RPmods Beat — Alpha 0.35</title>"));
assert.ok(read("index.html").includes('href="alpha0343.html"'));
assert.ok(read("index.html").includes("rpbPublicOnlineNotice"));
assert.ok(!/src=["']firebase-config\.js/.test(read("index.html")));
for(const name of ["index.html","alpha0343.html"])for(const match of read(name).matchAll(/(?:src|href)="([^"]+)"/g)){
 const path=match[1].split("?")[0];
 if(path&&!path.startsWith("#")&&!/^[a-z]+:/i.test(path)&&!path.startsWith("//"))assert.ok(existsSync(new URL(path,root)),"Missing resource: "+path);
}
assert.ok(read("dev/alpha035/spark-staging-config.js").includes("window.RPB_SPARK_STAGING=null"));
const emulator=JSON.parse(read("dev/alpha035/backend/database.emulator.rules.json")).rules;
const spark=JSON.parse(read("dev/alpha035/backend/database.spark-test.rules.json")).rules;
assert.deepEqual(spark,{".read":false,".write":false,rpbSparkV1:emulator.rpbSparkV1,rpbSparkQueueV1:emulator.rpbSparkQueueV1});
console.log("PASS default Alpha 0.35, unchanged legacy accounts, explicit offline status, isolated Spark-only rules and all entrypoint resources");
