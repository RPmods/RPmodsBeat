import assert from "node:assert/strict";
import {createRequire} from "node:module";
const P=createRequire(import.meta.url)("./render-preferences.js");
for(const device of ["pc","mobile"]){
 assert.deepEqual(P.resolve({},device,"",true),{notes:true,characters:true});
 assert.deepEqual(P.resolve({pcPixiNotes:false,mobilePixiNotes:false,pcPixiCharacters:false,mobilePixiCharacters:false},device,"",true),{notes:true,characters:true});
 assert.deepEqual(P.resolve({},device,"",false),{notes:false,characters:false});
 assert.deepEqual(P.resolve({},device,"?rpb-pixi=0&rpb-pixi-characters=1",true),{notes:false,characters:true});
 assert.deepEqual(P.resolve({},device,"?rpb-pixi=1&rpb-pixi-characters=1",false),{notes:false,characters:false});
 assert.deepEqual(P.resolve({},device,"?rpb-pixi=invalid",true),{notes:true,characters:true});
}
const settings={pcPixiNotes:false,mobilePixiCharacters:true,video:true,offset:17};
assert.deepEqual(P.migrate(settings),{video:true,offset:17});
assert.deepEqual(P.normalize(settings),{});
assert.equal(P.probe(),false);
P.apply({},"pc");assert.equal(P.enabled("notes"),false);
P.reportNotes("fallback");assert.equal(P.status().characters,"rigid-sprites");
console.log("PASS automatic renderer selection, unsupported GPU, old settings migration and diagnostic overrides");
