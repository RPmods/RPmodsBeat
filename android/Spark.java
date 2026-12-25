package io.github.rpmods.beat.player;

import java.io.*;
import java.net.*;
import java.security.SecureRandom;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

/** All calls run on one serial worker. No credentials or player records in the APK or logs. */
final class Spark {
    static final String ROOMS="rpbSparkV1/",PARTY="rpbSparkPartyV1/",INV="rpbPartyInvitesV1/",
        REQUESTS="rpbPartyJoinRequestsV1/",PRESENCE="rpbSocialPresenceV1/",QUEUE="rpbSparkQueueV1/";
    static final class Problem extends IOException {
        final int status;
        Problem(int status,String message){super(message);this.status=status;}
    }
    static final class Reply {
        final Object value;final String tag;
        Reply(Object data,String tag){value=data;this.tag=tag;}
        JSONObject object(){return value instanceof JSONObject?(JSONObject)value:new JSONObject();}
    }
    static JSONObject obj(Object...v)throws JSONException{
        JSONObject o=new JSONObject();
        for(int i=0;i<v.length;i+=2)o.put((String)v[i],v[i+1]);
        return o;
    }
    static JSONObject ts()throws JSONException{return obj(".sv","timestamp");}
    static void require(boolean ok,String text)throws Problem{if(!ok)throw new Problem(0,text);}
    static String enc(String s)throws IOException{return URLEncoder.encode(s,"UTF-8");}
    static String code(){
        byte[] a=new byte[6];new SecureRandom().nextBytes(a);
        StringBuilder s=new StringBuilder();for(byte b:a)s.append(String.format(Locale.ROOT,"%02X",b&255));return s.toString();
    }
    static String valid(String s)throws Problem{require(s.matches("[A-F0-9]{12}"),"El código tiene 12 caracteres.");return s;}
    static String id(String s)throws Problem{require(s.matches("[-_a-zA-Z0-9]{1,128}"),"Identificador inválido.");return s;}
    static JSONObject at(Object slots,int i){
        if(slots instanceof JSONArray)return ((JSONArray)slots).optJSONObject(i);
        return slots instanceof JSONObject?((JSONObject)slots).optJSONObject(""+i):null;
    }
    static String seat(Object seats,int i){
        if(seats instanceof JSONArray)return ((JSONArray)seats).optString(i,"");
        return seats instanceof JSONObject?((JSONObject)seats).optString(""+i,""):"";
    }
    final JSONObject catalog;
    private final String api,db;
    volatile String uid="",name="",character="ruby",party="",room="";
    private String token="",refresh="";
    // Session-only view of the authenticated profile. Never write it back as a save.
    static final class CollectionView {
        final int coins,tickets;
        final String[] names=new String[20],tiers=new String[20];
        int count;
        CollectionView(JSONObject profile){
            coins=profile.optInt("coins");tickets=profile.optInt("tickets");
            for(int i=0;i<names.length;i++){
                JSONObject item=at(profile.opt("gachaHistory"),i);
                if(item==null)continue;
                String name=item.optString("name");
                if(name.isEmpty())continue;
                names[count]=name.substring(0,Math.min(80,name.length()));
                tiers[count++]=item.optString("rarity");
            }
        }
    }
    volatile CollectionView collection;
    void refreshCollection()throws Exception{
        String current=uid;
        require(!current.isEmpty(),"Conecta tu cuenta.");
        JSONObject profile=get("users/"+current).optJSONObject("profile");
        require(profile!=null&&current.equals(uid),"Comprueba tu sesión.");
        collection=new CollectionView(profile);
    }
    private long expires,offset,pulse;
    boolean expanded,trio,calibrated;
    int slot=-1,partySeat=-1,seq;
    long startAt;
    String sent="";
    Spark(JSONObject catalog)throws JSONException{
        this.catalog=catalog;api=catalog.getString("apiKey");db=catalog.getString("database");
    }
    long now(){return System.currentTimeMillis()+offset;}
    private Reply call(String url,String method,String body,String tag,boolean form)throws Exception{
        return call(url,method,body,tag,form,false);
    }
    private Reply call(String url,String method,String body,String tag,boolean form,boolean versioned)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(6500);c.setReadTimeout(8500);c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);c.setRequestMethod(method);
        if(tag!=null)c.setRequestProperty("If-Match",tag);
        if(versioned&&method.equals("GET"))c.setRequestProperty("X-Firebase-ETag","true");
        try{
            if(body!=null){
                byte[] bytes=body.getBytes("UTF-8");
                c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);
                c.setRequestProperty("Content-Type",form?"application/x-www-form-urlencoded":"application/json");
                try(OutputStream os=c.getOutputStream()){os.write(bytes);}
            }
            int status=c.getResponseCode();
            if(status<200||status>299)throw new Problem(status,status==412?"La sala cambió. Vuelve a intentarlo.":
                status==403||status==401?"Acceso denegado. Revisa tu cuenta o la sala.":"El servicio rechazó la solicitud ("+status+").");
            StringBuilder result=new StringBuilder();
            try(Reader reader=new InputStreamReader(c.getInputStream(),"UTF-8")){
                char[] chars=new char[4096];int n;
                while((n=reader.read(chars))!=-1){
                    if(result.length()+n>2000000)throw new IOException();
                    result.append(chars,0,n);
                }
            }
            return new Reply(result.length()==0?JSONObject.NULL:new JSONTokener(result.toString()).nextValue(),c.getHeaderField("ETag"));
        }finally{c.disconnect();}
    }
    private Reply request(String path,String method,Object data,String tag,String query)throws Exception{
        return request(path,method,data,tag,query,false);
    }
    private Reply request(String path,String method,Object data,String tag,String query,boolean versioned)throws Exception{
        require(!uid.isEmpty(),"Entra con tu cuenta de RPmods.");
        if(System.currentTimeMillis()>expires){
            JSONObject r=call("https://securetoken.googleapis.com/v1/token?key="+enc(api),"POST",
                "grant_type=refresh_token&refresh_token="+enc(refresh),null,true).object();
            require(uid.equals(r.optString("user_id")),"Vuelve a iniciar sesión.");
            token=r.getString("id_token");refresh=r.optString("refresh_token",refresh);expires=System.currentTimeMillis()+3300000;
        }
        long before=System.currentTimeMillis();
        Reply reply=call(db+"/"+path+".json?auth="+enc(token)+query,method,
            data==null?null:data instanceof String?JSONObject.quote((String)data):data.toString(),tag,false,versioned);
        long after=System.currentTimeMillis();
        if(method.equals("PUT")&&reply.value instanceof JSONObject){
            JSONObject o=reply.object();long stamp=o.optLong("at",o.optLong("createdAt"));
            if(stamp>0&&(!calibrated||after-before<1000)){
                long estimate=stamp-(before+after)/2;
                offset=calibrated?offset+Math.max(-75,Math.min(75,estimate-offset)):estimate;calibrated=true;
            }
        }
        return reply;
    }
    Reply read(String path)throws Exception{return request(path,"GET",null,null,"",true);}
    JSONObject get(String path)throws Exception{return request(path,"GET",null,null,"").object();}
    void put(String path,Object value)throws Exception{request(path,"PUT",value,null,"");}
    void delete(String path)throws Exception{request(path,"DELETE",null,null,"");}
    private void claim(String path,Object value,Reply old)throws Exception{
        require(old.tag!=null,"Falta la versión de la sala.");request(path,"PUT",value,old.tag,"");
    }
    void login(String email,String password,String nick,boolean register)throws Exception{
        require(uid.isEmpty(),"Ya tienes una sesión.");
        boolean guest=email.isEmpty()&&register;
        require(!guest||nick.length()>=2&&nick.length()<=24,"Elige un nombre de 2 a 24 caracteres.");
        JSONObject login=obj("returnSecureToken",true);
        if(!guest){require(email.contains("@")&&password.length()>=6,"Comprueba el correo y la contraseña.");login.put("email",email).put("password",password);}
        JSONObject auth=call("https://identitytoolkit.googleapis.com/v1/accounts:"+(register?"signUp":"signInWithPassword")+"?key="+enc(api),"POST",login.toString(),null,false).object();
        uid=id(auth.getString("localId"));token=auth.getString("idToken");refresh=auth.getString("refreshToken");
        expires=System.currentTimeMillis()+3300000;
        try{
            Reply record=read("users/"+uid);
            JSONObject profile=record.object().optJSONObject("profile");
            if(record.value==JSONObject.NULL){
                require(nick.length()>=2&&nick.length()<=24,"Indica un nombre para tu perfil.");
                profile=obj("name",nick,"char","ruby","coins",0,"tickets",0,"matches",0,"wins",0,"chartVersion",5);
                claim("users/"+uid,obj("profile",profile,"updatedAt",ts()),record);
                put("publicProfiles/"+uid,obj("name",nick,"char","ruby"));
            }
            require(profile!=null,"Completa el perfil desde PC.");
            collection=new CollectionView(profile);
            name=profile.getString("name");character=profile.optString("char","ruby");
            try{get(QUEUE+catalog.getString("probe"));expanded=true;}catch(Problem legacy){expanded=false;}
            trio=false;
            if(expanded)try{get(QUEUE+"1_unity_hard_expert036");trio=true;}catch(IOException unavailable){trio=false;}
            try{presence();}catch(Problem ignored){}
        }catch(Exception e){clearLogin();throw e;}
    }
    void clearLogin(){collection=null;uid=name=token=refresh="";expanded=trio=calibrated=false;pulse=offset=0;}
    void presence()throws Exception{
        if(uid.isEmpty()||System.currentTimeMillis()-pulse<20000)return;
        JSONObject p=obj("at",ts());
        if(partySeat==0&&room.isEmpty())p.put("group",party);
        try{put(PRESENCE+uid,p);}catch(Problem e){if(!p.has("group"))throw e;put(PRESENCE+uid,obj("at",ts()));}
        pulse=System.currentTimeMillis();
    }
    JSONObject search(String text)throws Exception{
        return request("publicProfiles","GET",null,null,"&orderBy=%22name%22&equalTo="+enc(JSONObject.quote(text))+"&limitToFirst=10").object();
    }
    void friendship(String other,boolean accept)throws Exception{
        require(!id(other).equals(uid),"Es tu propia cuenta.");
        String a="friendLinks/"+uid+"/"+other,b="friendLinks/"+other+"/"+uid;
        request("","PATCH",obj(a,obj("status",accept?"accepted":"pending-out","createdAt",ts()),
            b,obj("status",accept?"accepted":"pending-in","createdAt",ts())),null,"");
    }
    static String rankPath(JSONObject song,String diff)throws JSONException{
        boolean expert=diff.equals("expert");
        return "leaderboards/"+song.getString("id")+"/"+(expert?"hard":diff)+"/"+song.getString(expert?"expertHash":"hash");
    }
    JSONObject ranks(JSONObject song,String diff)throws Exception{
        return request(rankPath(song,diff),"GET",null,null,"&orderBy=%22accuracy%22&limitToLast=10").object();
    }
    void submit(JSONObject song,String diff,BeatEngine score)throws Exception{
        if(uid.isEmpty()||score.versus||score.used||score.judged!=score.notes.length)return;
        String path=rankPath(song,diff)+"/"+uid;Reply old=read(path);
        if(old.object().optInt("accuracy",-1)<score.accuracy())claim(path,obj("accuracy",score.accuracy(),"notes",score.judged,"updatedAt",ts()),old);
    }
    // Conditional writes preserve purchases and progress made on a different device.
    // One receipt per duel, reused by the retry action. A lost response may follow a successful PUT.
    static final class SynthClaim {
        final String id=UUID.randomUUID().toString();
        String uncertainTag;
    }
    int[] awardSynth(String expectedUid,int tier,SynthClaim receipt)throws Exception{
        require(!uid.isEmpty()&&uid.equals(expectedUid),"La cuenta cambió.");
        require(tier==50||tier==100,"Resultado inválido.");
        String path="users/"+uid;
        for(int attempt=0;attempt<3;attempt++){
            Reply old=read(path);
            JSONObject record=old.object(),profile=record.optJSONObject("profile");
            require(profile!=null,"No hay perfil guardado.");
            int[] award=BeatEngine.synthAward(tier);
            if(receipt.id.equals(record.optString("nativeSynthReceipt"))){collection=new CollectionView(profile);return new int[]{0,0};}
            require(receipt.uncertainTag==null||receipt.uncertainTag.equals(old.tag),
                "La cuenta cambió. Revisa el saldo antes de jugar otro duelo.");
            long coins=profile.getLong("coins")+award[0],tickets=profile.getLong("tickets")+award[1];
            require(coins<=100000000&&tickets<=100000000,"El saldo supera el límite.");
            profile.put("coins",coins).put("tickets",tickets);
            record.put("nativeSynthReceipt",receipt.id).put("updatedAt",ts());
            receipt.uncertainTag=old.tag;
            try{claim(path,record,old);collection=new CollectionView(profile);return award;}
            catch(Problem e){
                if(e.status!=412)throw e;
                receipt.uncertainTag=null;
            }
        }
        throw new Problem(0,"La cuenta cambió durante el guardado.");
    }
    JSONObject identity()throws Exception{return obj("uid",uid,"name",name,"char",character);}
    void group(boolean open)throws Exception{
        require(room.isEmpty(),"Sal primero de tu sala.");
        if(party.isEmpty()){
            String next=code();put(PARTY+next+"/meta",obj("host",uid,"createdAt",ts()));
            try{put(PARTY+next+"/members/0",identity());}catch(Exception e){delete(PARTY+next);throw e;}
            party=next;partySeat=0;pulse=0;
        }
        if(open){require(partySeat==0,"Solo el líder puede abrir el grupo.");put(PARTY+party+"/open",true);}
    }
    void joinGroup(String next,boolean invite)throws Exception{
        require(room.isEmpty()&&party.isEmpty(),"Sal del grupo actual primero.");
        String path=PARTY+valid(next);JSONObject data=get(path);
        require(data.has("meta")&&!data.has("launch")&&(invite||data.optBoolean("open")),"Grupo cerrado o en partida.");
        for(int i=1;i<5;i++){
            String member=path+"/members/"+i;Reply old=read(member);
            if(old.value!=JSONObject.NULL&&!uid.equals(old.object().optString("uid")))continue;
            try{if(old.value==JSONObject.NULL)claim(member,identity(),old);}
            catch(Problem conflict){if(conflict.status==412)continue;throw conflict;}
            party=next;partySeat=i;pulse=0;
            if(invite)try{delete(INV+uid+"/"+next);}catch(Exception ignored){}
            return;
        }
        throw new Problem(0,"Grupo completo.");
    }
    void exitGroup()throws Exception{
        if(party.isEmpty())return;
        require(room.isEmpty(),"Abandona la partida primero.");
        delete(PARTY+party+(partySeat==0?"":"/members/"+partySeat));
        party="";partySeat=-1;pulse=0;
    }
    void invite(String friend)throws Exception{
        group(false);require(partySeat==0,"Pide al líder que envíe la invitación.");put(INV+id(friend)+"/"+party,uid);
    }
    JSONObject song(String key)throws Exception{
        JSONArray levels=catalog.getJSONArray("songs");
        for(int i=0;i<levels.length();i++)if(key.equals(levels.getJSONObject(i).getString("id")))return levels.getJSONObject(i);
        throw new Problem(0,"Actualiza el catálogo de canciones.");
    }
    JSONObject validate(JSONObject meta)throws Exception{
        JSONObject song=song(meta.getString("song"));int size=meta.getInt("size");
        String d=meta.getString("difficulty"),hash=meta.getString("hash");
        require(size>=1&&size<=5&&d.matches("easy|normal|hard")&&meta.getInt("durationMs")==song.getInt("durationMs")
            &&catalog.getString("revision").equals(meta.getString("revision"))
            &&(hash.equals(song.getString("hash"))||d.equals("hard")&&hash.equals(song.getString("expertHash"))),"La sala utiliza otro mapa.");
        return song;
    }
    private JSONObject seatData(boolean ready)throws Exception{return obj("uid",uid,"ready",ready,"at",ts());}
    void join(String next,int preferred)throws Exception{
        require(room.isEmpty(),"Ya estás en una sala.");
        String root=ROOMS+valid(next);JSONObject data=get(root),m=data.optJSONObject("meta");
        require(m!=null&&!data.has("start")&&!(m.optBoolean("publicMatch")&&data.has("prepareAt")),"La sala no está disponible.");
        validate(m);require(m.getLong("createdAt")+1800000>now(),"La sala caducó.");
        int size=m.getInt("size");Object seats=m.opt("seats"),players=data.opt("slots");
        if(m.has("duelOpponent"))require(uid.equals(m.optString("duelOpponent")),"Duelo privado.");
        if(seats!=null){preferred=-1;for(int i=0;i<size*2;i++)if(uid.equals(seat(seats,i)))preferred=i;require(preferred>=0,"No participas en esta ronda.");}
        for(int i=0;i<size*2;i++){
            int pos=m.optBoolean("publicMatch")?(i+size)%(size*2):i;
            if(pos==0||preferred>=0&&pos!=preferred||at(players,pos)!=null)continue;
            String path=root+"/slots/"+pos;Reply old=read(path);if(old.value!=JSONObject.NULL)continue;
            try{claim(path,seatData(false),old);}catch(Problem e){if(e.status==412)continue;throw e;}
            room=next;slot=pos;return;
        }
        throw new Problem(0,"No quedan plazas.");
    }
    boolean supported(JSONObject song){
        return (expanded||song.optBoolean("legacy"))&&(trio||!song.optJSONObject("maps").has("studio"));
    }
    void create(JSONObject song,String diff,int size,boolean quick,String opponent)throws Exception{
        require(!song.optBoolean("soloOnly"),"Este evento es solo para un jugador.");
        require(room.isEmpty()&&size>=1&&size<=5,"Ya estás en una sala.");
        boolean expert=expanded&&(quick||diff.equals("expert"));
        require(supported(song),"El servidor aún no ofrece esta canción.");
        String bucket=QUEUE+size+"_public_hard"+(expert?"_expert036":"");
        Reply version=null;
        if(quick){
            version=read(bucket);
            if(version.value instanceof String){
                String current=valid((String)version.value);
                JSONObject data=get(ROOMS+current),m=data.optJSONObject("meta");
                if(m!=null&&m.optBoolean("publicMatch")&&m.optInt("size")==size&&!data.has("prepareAt")&&!data.has("start")&&now()-m.optLong("createdAt")<120000){
                    join(current,-1);return;
                }
            }
        }
        String next=code(),path=ROOMS+next;
        JSONObject meta=obj("host",uid,"createdAt",ts(),"song",song.getString("id"),"hash",song.getString(expert?"expertHash":"hash"),
            "durationMs",song.getInt("durationMs"),"revision",catalog.getString("revision"),"difficulty",quick||diff.equals("expert")?"hard":diff,"size",size);
        if(quick)meta.put("publicMatch",true);
        if(opponent!=null)meta.put("duelParty",party).put("duelOpponent",id(opponent));
        put(path+"/meta",meta);
        try{
            put(path+"/slots/0",seatData(false));
            if(quick)claim(bucket,next,version);
            if(opponent!=null)put(PARTY+party+"/launch",obj("room",next,"size",1,"mode","private","at",ts(),"opponent",opponent));
        }catch(Exception e){try{delete(path);}catch(Exception ignored){}throw e;}
        room=next;slot=0;
    }
    JSONObject poll()throws Exception{
        String path=ROOMS+room;JSONObject data=get(path);
        JSONObject m=data.optJSONObject("meta"),me=at(data.opt("slots"),slot);
        if(m==null||me==null||!uid.equals(me.optString("uid"))){resetRoom();throw new Problem(0,"La sala se cerró.");}
        validate(m);
        int count=m.getInt("size")*2,missing=0;boolean ready=true;
        for(int i=0;i<count;i++){
            if(m.has("seats")&&seat(m.opt("seats"),i).isEmpty())continue;
            JSONObject p=at(data.opt("slots"),i);
            if(p==null)missing++;else if(!p.optBoolean("ready"))ready=false;
        }
        boolean full=missing==0||m.optBoolean("publicMatch")&&
            (data.has("prepareAt")||now()-m.getLong("createdAt")>=3500L*missing);
        if(data.has("start"))startAt=data.getLong("start")+7000;
        else if(!data.has("prepareAt")){
            if(slot==0&&full)put(path+"/prepareAt",ts());
        }else if(!me.optBoolean("ready"))put(path+"/slots/"+slot,seatData(true));
        else if(ready&&full&&slot==0)put(path+"/start",ts());
        return data;
    }
    void send(String trace,boolean last)throws Exception{
        if(room.isEmpty()||startAt==0||now()<startAt||!last&&trace.equals(sent))return;
        put(ROOMS+room+"/scores/"+slot,obj("seq",seq+1,"trace",trace,"final",last,"at",ts()));
        seq++;sent=trace;
    }
    void resetRoom(){room="";slot=-1;seq=0;startAt=0;sent="";}
    void leave()throws Exception{
        if(room.isEmpty())return;
        String path=ROOMS+room;
        JSONObject r=get(path);
        if(r.has("meta")){
            if(!r.has("start"))delete(path+(slot==0?"":"/slots/"+slot));
            else if(now()<r.getLong("start")+7000+r.getJSONObject("meta").getLong("durationMs"))put(path+"/departures/"+slot,ts());
        }
        complete();
    }
    void complete()throws Exception{
        String old=room;resetRoom();
        if(!party.isEmpty()&&!old.isEmpty()){
            JSONObject launch=get(PARTY+party+"/launch");
            if(old.equals(launch.optString("room")))put(PARTY+party+"/done/"+uid,old);
        }
    }
}
