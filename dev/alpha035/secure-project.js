// Public web settings only. Pin ONE new project here after deploying database.rules.json on Spark.
// Example: {projectId:"my-game-prod",databaseURL:"https://my-game-prod-default-rtdb.firebaseio.com",apiKey:"PUBLIC_WEB_KEY"}
window.RPBSecureProject=null;
if(window.RPBSecureProject)window.CB_FIREBASE=Object.freeze({...window.RPBSecureProject,secureAccounts:true});
