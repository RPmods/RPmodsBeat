import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
const root=new URL("../../",import.meta.url);
const stable="f784ee3f36b896abea3bdf72ea6631e76f98f98c",alpha="0b055f13841d51b40dcd04839a8f4c31afbd2c1a";
const read=path=>readFileSync(new URL(path,root),"utf8");
const at=(sha,path)=>execFileSync("git",["show",sha+":"+path],{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
const stableLink='<a class="secondary" href="alpha035.html" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none">Probar Alpha 0.35 (invitado)</a>';
const returnLink='<a class="secondary" href="index.html" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none">Volver a Alpha 0.34.3 (cuentas actuales)</a>';
for(const path of ["game.js","motion.js","online.js","team33.js","alpha-notice.js","firebase-config.js"]){
 assert.equal(read(path),at(stable,path),"Stable asset changed: "+path);
 if(path!=="firebase-config.js")assert.equal(read("alpha035-"+path),at(alpha,path),"Alpha asset differs from validated commit: "+path);
}
assert.equal(read("index.html").replace(stableLink,""),at(stable,"index.html"));
let expected=at(alpha,"index.html");
for(const path of ["game.js","motion.js","online.js","team33.js","alpha-notice.js"])expected=expected.replace('src="'+path+'?','src="alpha035-'+path+'?');
assert.equal(read("alpha035.html").replace(returnLink,""),expected);
assert.ok(!/src=["']firebase-config\.js/.test(read("alpha035.html")));
for(const match of read("alpha035.html").matchAll(/(?:src|href)="([^"]+)"/g)){
 const path=match[1].split("?")[0];
 if(path&&!path.startsWith("#")&&!/^[a-z]+:/i.test(path)&&!path.startsWith("//"))assert.ok(existsSync(new URL(path,root)),"Missing preview resource: "+path);
}
assert.ok(read("dev/alpha035/spark-staging-config.js").includes("window.RPB_SPARK_STAGING=null"));
console.log("PASS release isolation: stable production scripts unchanged, Alpha scripts match approved build, all static preview references exist, remote staging disabled");
