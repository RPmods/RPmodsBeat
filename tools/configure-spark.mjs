// Offline only. Public web config is shipped to players. Reject service accounts and mixed projects.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import environment from '../dev/alpha035/spark-environment.js';

const root=new URL('../',import.meta.url);
const base='dev/alpha035/';
export function plan(config,read=file=>readFileSync(new URL(file,root),'utf8')){
 if(!config||Object.keys(config).sort().join(',')!=='apiKey,databaseURL,projectId')
  throw Error('Usa solamente los tres campos web públicos. No pases archivos de servicio ni copias privadas.');
 const {projectId,apiKey}=config;
 const databaseURL=String(config.databaseURL).replace(/\/$/,'');
 if(typeof apiKey!=='string'||!/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey))throw Error('Revisa la clave web de Firebase.');
 const site=new URL('https://rpmods.github.io/RPmodsBeat/');
 const target=environment.resolveAccount(site,{projectId,databaseURL,apiKey,secureAccounts:true});
 if(!target||target.protectedProject!==projectId||projectId==='rpmodsbeat'||projectId.startsWith('demo-'))
  throw Error('Verifica el ID del proyecto nuevo y la URL HTTPS de su Realtime Database predeterminada.');
 const files=new Map();
 function change(file,re,replacement){
  const content=read(file);
  if([...content.matchAll(re)].length!==1)throw Error('Revisa la referencia en '+file+' antes de continuar.');
  files.set(file,content.replace(re,()=>replacement));
 }
 const json=JSON.stringify({projectId,databaseURL,apiKey});
 const version=createHash('sha256').update(json).digest('hex').slice(0,12);
 change(base+'secure-project.js',/^window\.RPBSecureProject=(?:null|\{[^\r\n]*\});$/gm,'window.RPBSecureProject='+json+';');
 // Once switched, startup must not silently fall back to the old database if the new file fails.
 change(base+'profile-account.js',/(?:await load\("firebase-config\.js"\);)?await load\("dev\/alpha035\/secure-project\.js\?v=[\w.-]+"\);/g,
  'await load("dev/alpha035/secure-project.js?v='+version+'");');
 change(base+'spark-lab.html',/(?:<script src="\.\.\/\.\.\/firebase-config\.js"><\/script>)?<script src="secure-project\.js\?v=[\w.-]+"><\/script>/g,
  '<script src="secure-project.js?v='+version+'"></script>');
 for(const file of ['index.html','alpha035.html']){
  change(file,/dev\/alpha035\/profile-account\.js\?v=[\w.-]+/g,base+'profile-account.js?v='+version);
 }
 if(files.get('index.html')!==files.get('alpha035.html'))throw Error('Los dos puntos de entrada deben coincidir.');
 return files;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [file,mode='--check',...extra]=process.argv.slice(2);
  if(!file||extra.length||!['--write','--check'].includes(mode))throw Error('Uso: node tools/configure-spark.mjs ../privado/web.json [--write]');
  let config;
  try{config=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));}
  catch{throw Error('No se pudo leer el JSON web. Comprueba la ruta y el formato.');}
  const changes=plan(config);
  if(mode==='--write')for(const [path,text] of changes)writeFileSync(new URL(path,root),text);
  console.log(mode==='--write'?'Revisa git diff antes de publicar.':'Formato válido. No se modificó ningún archivo.');
  console.log('No se contactó con Firebase. Comprueba el inicio de sesión y las reglas en el proyecto de destino.');
 }catch(error){console.error(error.message);process.exitCode=1;}
}
