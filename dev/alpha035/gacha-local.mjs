// Wallet drops share the ordinary tier. Weights are per 1000 base pulls (885 ordinary).
const walletDrops=[
 ["bc-five",90,"coins",5,"5 Beat Coins"],
 ["bcr-one",30,"tickets",1,"1 ticket BCR"],
 ["bc-ten",80,"coins",10,"10 Beat Coins"],
 ["es-two",100,"shards",2,"2 Echo Shards"],
 ["es-five",30,"shards",5,"5 Echo Shards"]
];
export function walletReward(id){
 const row=walletDrops.find(r=>r[0]===id);
 if(!row)return;
 const [,weight,currency,amount,name]=row;
 return {id,name,currency,amount,weight};
}
function ordinaryReward(roll,pool,pick){
 let bound=0;
 for(const [id,weight] of walletDrops){
  bound+=weight;
  if(roll<bound/885)return id;
 }
 return pick(pool);
}
const bannerExoticRate=p=>p.exotic>=79||p.since>=119?1:.005;
const rates={rare:1,epic:3,legendary:8,exotic:20};
const groups=["limited","standard"];
const counter=(n,max)=>Number.isInteger(n)?Math.max(0,Math.min(max,n)):0;
// Claim legacy shared progress once, on the first banner rolled in its group.
function key(b){return b.group==='standard'?'standard':b.featured}
function normalized(data,b){
 const group=b.group, p=data?.pity?.[key(b)]||data?.pity?.[group]||{};
 const guaranteed=group==='limited'&&p.guaranteed===true;
 const exotic=counter(p.exotic,79);
 const since=Number.isInteger(p.since)?counter(p.since,119):Math.min(119,exotic+(guaranteed?80:0));
 return {exotic,epic:counter(p.epic,9),guaranteed,since};
}
export function bannerFor(selection,pools,winterPools){
 if(selection==="winter"){
  const featured="winter-set-ruby";
  if(!winterPools||!["rare","epic","legendary","exotic"].every(r=>Array.isArray(winterPools[r])&&winterPools[r].length&&winterPools[r].every(id=>typeof id==="string"&&id.startsWith("winter-"))))throw Error("Colección navideña incompleta");
  if(!winterPools.exotic.includes(featured)||!pools.exotic.length)throw Error("Destacado navideño inválido");
  return {group:"limited",featured,offBanner:[...pools.exotic],pools:winterPools};
 }
 if(!["all","classic","zomby"].includes(selection))throw Error("Banner inválido");
 const group=selection==="all"?"standard":"limited",featured=selection==="zomby"?"zomby-nexus":"exotic-galaxy";
 const exotic=[...pools.exotic],pickPool=r=>pools[r].filter(id=>group==="standard"||r==="rare"||(selection==="zomby"?id.startsWith("zomby-"):!id.startsWith("zomby-")));
 if(!exotic.length||!exotic.includes(featured)||exotic.length<2)throw Error("Catálogo exótico incompleto");
 const catalog={rare:pickPool("rare"),epic:pickPool("epic"),legendary:pickPool("legendary"),exotic};
 if(Object.values(catalog).some(a=>!a.length))throw Error("Banner sin catálogo");
 return {group,featured:group==="limited"?featured:null,offBanner:exotic.filter(x=>x!==featured),pools:catalog};
}
export function rollBatch(data,banner,count,balance,rng=Math.random){
 if(![1,10].includes(count)||!Number.isSafeInteger(balance)||balance<count||!groups.includes(banner.group))throw Error("Cristales insuficientes o banner inválido");
 let p=normalized(data,banner);const result=[];
 const random=()=>{const x=rng();if(!Number.isFinite(x)||x<0||x>=1)throw Error("Generador aleatorio inválido");return x};
 const pick=pool=>{if(!Array.isArray(pool)||!pool.length)throw Error("Catálogo vacío");return pool[Math.floor(random()*pool.length)]};
 for(let i=0;i<count;i++){const rate=bannerExoticRate(p),v=random();let rarity,id;
  if(v<rate){rarity="exotic";if(banner.group==="standard"){id=pick(banner.pools.exotic);p.guaranteed=false}else{const win=p.guaranteed||p.since>=119||random()<.5;id=win?banner.featured:pick(banner.offBanner);p.guaranteed=!win}}
  else{rarity=v<.015?"legendary":v<.115||p.epic>=9?"epic":"rare";if(rarity==="rare"){
    id=ordinaryReward(random(),banner.pools.rare,pick);
   }else id=pick(banner.pools[rarity])}
  p={...p,since:rarity==="exotic"&&!p.guaranteed?0:p.since+1,exotic:rarity==="exotic"?0:p.exotic+1,epic:rarity==="rare"?p.epic+1:0};result.push({id,rarity,duplicateShards:rates[rarity]});
 }
 const pity={...(data?.pity||{}),[key(banner)]:p};
 if(banner.group==="limited")delete pity.limited;
 return {pity,result};
}
export function bannerStatus(data,banner){const p=normalized(data,banner);return {...p,rate:bannerExoticRate(p),shards:Number.isSafeInteger(data?.shards)&&data.shards>=0?data.shards:0}}
