import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {plan} from './configure-spark.mjs';
const config={projectId:'prueba-privada',databaseURL:'https://prueba-privada-default-rtdb.firebaseio.com/',apiKey:'AIza'+'a'.repeat(35)};
const original=plan(config);
for(const edit of [{apiKey:'token'},{private_key:'test'},{databaseURL:config.databaseURL+'extra'},
 {projectId:'otro-proyecto'},{databaseURL:config.databaseURL+'?auth=test'},
 {projectId:'rpmodsbeat',databaseURL:'https://rpmodsbeat-default-rtdb.firebaseio.com'}]){
 assert.throws(()=>plan({...config,...edit}));
}
const read=file=>original.get(file);
assert.deepEqual(plan(config,read),original);
const ctx={window:{}};
runInNewContext(read('dev/alpha035/secure-project.js'),ctx);
assert.equal(ctx.window.CB_FIREBASE.secureAccounts,true);
assert.equal(ctx.window.CB_FIREBASE.databaseURL,config.databaseURL.slice(0,-1));
for(const file of ['dev/alpha035/spark-lab.html','dev/alpha035/profile-account.js']){
 assert.doesNotMatch(read(file),/firebase-config\.js/);
 assert.match(read(file),/secure-project\.js\?v=[a-f0-9]{12}/);
}
const regional=plan({...config,databaseURL:'https://prueba-privada-default-rtdb.europe-west1.firebasedatabase.app'},read);
assert.notEqual(regional.get('index.html'),read('index.html'));
assert.throws(()=>plan(config,()=>''));
console.log('PASS local configuration, URLs, cache versions, both entrypoints and Arena');
