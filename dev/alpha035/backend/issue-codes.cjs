/* Operator-only command for the existing RPmods Beat RTDB codes collection. */
"use strict";
const {randomBytes}=require("node:crypto");
const {parseArgs}=require("node:util");
const projectId="rpmodsbeat";
const databaseURL="https://rpmodsbeat-default-rtdb.firebaseio.com";

function plan({count,coins,tickets,days},now=Date.now()){
 const bounded=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
 if(!bounded(count,1,20)||!bounded(coins,0,100000)||!bounded(tickets,0,100)||!(coins||tickets)||!bounded(days,1,90)){
  throw Error("Indica entre 1 y 20 códigos, una recompensa válida y de 1 a 90 días.");
 }
 const records={};
 const expiresAt=now+days*86400000;
 while(Object.keys(records).length<count){
  const code="rpb-"+randomBytes(12).toString("hex");
  records[code]={enabled:true,repeatable:false,coins,tickets,expiresAt};
 }
 return records;
}
async function issue(records){
 if(process.env.FIREBASE_DATABASE_EMULATOR_HOST||process.env.FIREBASE_AUTH_EMULATOR_HOST)throw Error("Quita la configuración de emuladores para emitir códigos de producción.");
 const {initializeApp,applicationDefault,deleteApp}=require("firebase-admin/app");
 const {getDatabase}=require("firebase-admin/database");
 const app=initializeApp({credential:applicationDefault(),projectId,databaseURL});
 try{
  const result=await getDatabase(app).ref("codes").transaction(existing=>{
   const codes=existing??{};
   if(typeof codes!=="object"||Array.isArray(codes)||Object.keys(records).some(key=>Object.hasOwn(codes,key)))return;
   return {...codes,...records};
  });
  if(!result.committed)throw Error("La emisión se canceló. Los códigos existentes siguen intactos.");
 }finally{await deleteApp(app);}
}
async function main(args){
 const {values}=parseArgs({args,options:{count:{type:"string"},coins:{type:"string",default:"0"},tickets:{type:"string",default:"0"},days:{type:"string"},apply:{type:"boolean"}}});
 const records=plan({count:Number(values.count),coins:Number(values.coins),tickets:Number(values.tickets),days:Number(values.days)});
 if(values.apply){await issue(records);console.log(JSON.stringify(records,null,2));}
 else console.log(JSON.stringify({projectId,quantity:Object.keys(records).length,reward:Object.values(records)[0],applied:false},null,2));
}
module.exports={plan};
if(require.main===module)main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
