/* Server-pinned catalog derived from levels.js and team33.js. CI checks exact parity. */
const revision="team-sync-v2";
const tracks=Object.freeze([
  {
    "id": "aiscream",
    "title": "AI♡SCREAM！",
    "duration": 261.991,
    "hash": "4b09400d"
  },
  {
    "id": "nakano",
    "title": "Because It Was You",
    "duration": 275.342,
    "hash": "7ff4e961"
  }
].map(Object.freeze));
function configFor(id,difficulty,size){
 if(typeof id!=="string"||!["easy","normal","hard"].includes(difficulty)||!Number.isInteger(size)||size<1||size>5)throw Error("Invalid match config");
 // Deterministic selection from the server-generated reservation UUID, no caller override.
 let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);
 const t=tracks[(h>>>0)%tracks.length];
 return {song:t.id,title:t.title,duration:t.duration,hash:t.hash,revision,difficulty,size,version:"0310"};
}
module.exports={tracks,revision,configFor};
