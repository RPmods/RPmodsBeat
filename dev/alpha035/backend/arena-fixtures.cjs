/* Only provision disposable users in the isolated emulator. */
const {initializeApp}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=="127.0.0.1:9099"||process.env.GCLOUD_PROJECT!=="demo-rpb-alpha035")throw Error("Local emulator only");
initializeApp({projectId:"demo-rpb-alpha035"});
(async()=>{
 for(const side of ["pc","mobile",...Array.from({length:8},(_,i)=>"team-"+(i+1))]){
  const email="arena-"+side+"@example.invalid";
  await getAuth().createUser({email,password:"TestOnly-12345",emailVerified:true});
 }
 console.log("PASS disposable arena users provisioned");
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
