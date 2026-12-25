package io.github.rpmods.beat.player;

import android.app.*;
import android.content.*;
import android.content.pm.PackageInfo;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;
import static io.github.rpmods.beat.player.Spark.*;
import static io.github.rpmods.beat.player.Charts.Note;

public final class BeatActivity extends Activity implements StageView.Host {
    private FrameLayout root;
    private View home;
    private TextView status,info;
    private Button update,browse;
    private int installed;
    private Updates available;
    private File verifiedUpdate;
    private AtomicBoolean downloadCancelled;
    private ProgressBar updateProgress;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Map<String,Bitmap> art=new HashMap<>();
    private final String[] artists={"ruby","neko","guizz","meli","zomby"};
    private final String[] names={"WizzSv","Keeylongas","GizzMurdock","Ladyfuyu","Zombyexx"};
    private static final int MINT=0xff8df5e8,WHITE=0xfffaf9ff,MUTED=0xffc2c6e0;
    private Spark service;
    private SharedPreferences local;
    private JSONArray songs;
    private JSONObject song;
    private String eventRoute="David";
    private boolean eventDuel;
    private int opponentAccuracy,opponentArtist,opponentPoints;
    private String opponentName;
    private String diff="expert",artist,screen="home",back="home",offer="";
    private int latency,size=1;
    private boolean busy,polling,foreground;
    private LinearLayout panel;
    private StageView stage;
    private AlertDialog pauseMenu;
    private long lastPoll,lastInbox;
    private int page;
    private Note[][] routes;
    private interface Task {void run() throws Exception;}

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        root=new FrameLayout(this);root.setBackgroundResource(R.drawable.sky);
        root.setOnApplyWindowInsetsListener((v,in)->{
            int left=in.getSystemWindowInsetLeft(),top=in.getSystemWindowInsetTop();
            int right=in.getSystemWindowInsetRight(),bottom=in.getSystemWindowInsetBottom();
            if(Build.VERSION.SDK_INT>=28&&in.getDisplayCutout()!=null){
                DisplayCutout cut=in.getDisplayCutout();
                left=Math.max(left,cut.getSafeInsetLeft());right=Math.max(right,cut.getSafeInsetRight());
                top=Math.max(top,cut.getSafeInsetTop());bottom=Math.max(bottom,cut.getSafeInsetBottom());
            }
            v.setPadding(left,top,right,bottom);return in;
        });
        setContentView(root);
        local=getSharedPreferences("player",MODE_PRIVATE);
        latency=local.getInt("offset",0);artist=local.getString("artist","ruby");
        if(!Arrays.asList(artists).contains(artist))artist=artists[0];
        home=getLayoutInflater().inflate(R.layout.home,root,false);
        root.addView(home);
        status=findViewById(R.id.status);update=findViewById(R.id.update);browse=findViewById(R.id.browse);
        updateProgress=findViewById(R.id.updateProgress);
        browse.setOnClickListener(v->visitReleases("https://github.com/RPmods/RPmodsBeat/releases"));
        try(InputStream is=getAssets().open("catalog.json");ByteArrayOutputStream buf=new ByteArrayOutputStream()){
            byte[] b=new byte[16384];int n;while((n=is.read(b))>0)buf.write(b,0,n);
            service=new Spark(new JSONObject(buf.toString("UTF-8")));
            songs=service.catalog.getJSONArray("songs");song=songs.getJSONObject(0);
            PackageInfo app=getPackageManager().getPackageInfo(getPackageName(),0);
            installed=app.versionCode;
            pruneDownloadedApks();
            ((TextView)findViewById(R.id.build)).setText("ANDROID  /  "+app.versionName);
        }catch(Exception e){status.setText("El catálogo está dañado. Vuelve a instalar la app.");return;}
        ((ImageView)findViewById(R.id.aurora)).setImageBitmap(image("aurora.webp"));
        findViewById(R.id.stageStyle).setOnClickListener(v->stageStyle());
        findViewById(R.id.play).setOnClickListener(v->library(false));
        findViewById(R.id.versus).setOnClickListener(v->{
            if(service.uid.isEmpty())account();else if(!service.room.isEmpty())room();else library(true);
        });
        findViewById(R.id.account).setOnClickListener(v->account());
        update.setOnClickListener(v->updateAction());
        check();
    }
    private void visitReleases(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (ActivityNotFoundException e) { status.setText("Abre GitHub Releases de RPmods/RPmodsBeat en un navegador."); }
    }

    private void pruneDownloadedApks(){
        File[] files=ApkUpdate.folder(this).listFiles();
        if(files==null)return;
        for(File file:files){
            java.util.regex.Matcher apk=Updates.APK.matcher(file.getName());
            if(apk.matches()&&Integer.parseInt(apk.group(1))<=installed)file.delete();
            else if(file.getName().startsWith("downloading-")&&System.currentTimeMillis()-file.lastModified()>86400000L)file.delete();
        }
    }

    private void updateAction(){
        if(downloadCancelled!=null){
            downloadCancelled.set(true);update.setEnabled(false);status.setText("Cancelando descarga…");return;
        }
        if(verifiedUpdate!=null){
            if(verifiedUpdate.isFile()&&available!=null&&verifiedUpdate.length()==available.size){installUpdate();return;}
            verifiedUpdate=null;
        }
        if(available==null){check();return;}
        Updates target=available;
        new AlertDialog.Builder(this).setTitle("Actualización disponible")
            .setMessage(String.format(Locale.ROOT,"Versión %d · %.1f MB. Se descargará la APK oficial de GitHub y se comprobará su firma. Podrás seguir jugando y decidir cuándo instalarla.",target.code,target.size/(1024.0*1024.0)))
            .setNegativeButton("Ahora no",null).setPositiveButton("Descargar",(d,i)->downloadUpdate(target)).show();
    }

    private void downloadUpdate(Updates target){
        if(downloadCancelled!=null||target!=available)return;
        AtomicBoolean cancelled=new AtomicBoolean();downloadCancelled=cancelled;
        verifiedUpdate=null;
        update.setText("Cancelar descarga");update.setEnabled(true);
        updateProgress.setProgress(0);updateProgress.setVisibility(View.VISIBLE);
        status.setText("Descargando actualización… 0%");
        new Thread(()->{
            File temp=null,ready=null;
            String failure=null;
            boolean verifying=false;
            try{
                File dir=ApkUpdate.folder(this);
                temp=target.download(dir,cancelled,(bytes,total)->{
                    int p=(int)(100L*bytes/total);
                    runOnUiThread(()->{
                        if(isDestroyed()||isFinishing()||downloadCancelled!=cancelled||cancelled.get())return;
                        updateProgress.setProgress(p);
                        if(p%5==0||p==100)status.setText("Descargando actualización… "+p+"%");
                    });
                });
                if(cancelled.get())throw new InterruptedIOException();
                verifying=true;
                runOnUiThread(()->{
                    if(isDestroyed()||isFinishing()||downloadCancelled!=cancelled||cancelled.get())return;
                    status.setText("Verificando paquete y firma…");
                });
                ApkUpdate.verify(this,temp,target.code);
                if(cancelled.get())throw new InterruptedIOException();
                File candidate=new File(dir,target.name);
                if(!temp.renameTo(candidate))throw new IOException("No se pudo guardar la APK verificada.");
                ready=candidate;
                // Do not invalidate an installer URI for this exact version. Remove only stale files.
                File[] files=dir.listFiles();
                if(files!=null)for(File file:files)if(!candidate.equals(file)&&Updates.APK.matcher(file.getName()).matches())file.delete();
            }catch(Exception e){
                if(!cancelled.get())failure=verifying||e instanceof Updates.InvalidDownload?e.getMessage():"No se pudo descargar o verificar el archivo. Revisa tu conexión y el espacio libre.";
            }finally{
                if(temp!=null)temp.delete();
            }
            final File downloaded=ready;
            final String error=failure;
            runOnUiThread(()->{
                if(isDestroyed()||isFinishing()||downloadCancelled!=cancelled)return;
                downloadCancelled=null;
                updateProgress.setVisibility(View.GONE);update.setEnabled(true);
                browse.setVisibility(View.VISIBLE);
                if(cancelled.get()){
                    if(downloaded!=null)downloaded.delete();
                    update.setText("Descargar actualización");status.setText("Descarga cancelada. Puedes reintentar cuando quieras.");
                }else if(downloaded==null){
                    update.setText("Reintentar descarga");status.setText(error==null?"No se pudo verificar la APK.":error);
                }else{
                    verifiedUpdate=downloaded;
                    update.setText("Instalar actualización");
                    status.setText("Versión "+target.code+" descargada y verificada. Instala cuando hayas terminado de jugar.");
                }
            });
        },"apk-downloader").start();
    }

    private void installUpdate(){
        if(stage!=null||busy){message("Termina la partida antes de instalar.");return;}
        if(!getPackageManager().canRequestPackageInstalls()){
            new AlertDialog.Builder(this).setTitle("Permiso de instalación")
                .setMessage("Android requiere que autorices a RPmods Beat como origen de instalación. Activa el permiso en Ajustes, vuelve al juego y pulsa Instalar actualización. Android te pedirá confirmar la instalación.")
                .setNegativeButton("Cancelar",null).setPositiveButton("Abrir ajustes",(d,i)->{
                    try{startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));}
                    catch(ActivityNotFoundException|SecurityException e){status.setText("No se pudo abrir Ajustes. Puedes instalar manualmente desde GitHub.");}
                }).show();
            return;
        }
        Uri uri=Uri.parse("content://"+getPackageName()+".updates/"+verifiedUpdate.getName());
        Intent installer=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        installer.setClipData(ClipData.newRawUri("Actualización de RPmods Beat",uri));
        try{
            startActivity(installer);
            status.setText("Confirma la instalación en Android. Si cancelas, puedes volver a intentarlo.");
        }catch(ActivityNotFoundException|SecurityException e){status.setText("Android no abrió el instalador. Puedes usar GitHub Releases.");}
    }

    private void check() {
        available=null;
        verifiedUpdate=null;
        browse.setVisibility(View.GONE);
        updateProgress.setVisibility(View.GONE);
        update.setText("Buscar actualizaciones");
        update.setEnabled(false);
        status.setText("Comprobando versiones de Android…");
        new Thread(() -> {
            try {
                Updates next = Updates.check();
                android.util.Log.i("BeatUpdates", next == null ? "No stable Android release" : "Latest: " + next.code);
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    update.setEnabled(true);
                    if (next == null) status.setText("No hay versiones públicas de Android disponibles.");
                    else if (next.code <= installed) status.setText("Ya tienes la versión más reciente.");
                    else {
                        available = next;
                        browse.setVisibility(View.VISIBLE);
                        update.setText("Descargar actualización");
                        status.setText(String.format(Locale.ROOT,"Versión %d disponible · %.1f MB. Puedes descargarla desde aquí.",next.code,next.size/(1024.0*1024.0)));
                    }
                });
            } catch (Exception e) {
                android.util.Log.w("BeatUpdates", "Release check: " + e.getClass().getSimpleName()
                    + (e instanceof IOException && String.valueOf(e.getMessage()).startsWith("HTTP ") ? " " + e.getMessage() : ""));
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    update.setEnabled(true);
                    browse.setVisibility(View.VISIBLE);
                    update.setText("Volver a comprobar");
                    status.setText("Sin respuesta del verificador. Puedes seguir jugando o revisar las versiones en GitHub.");
                });
            }
        }, "release-check").start();
    }

    private int dp(int size){return Math.round(size*getResources().getDisplayMetrics().density);}
    private Bitmap image(String key){
        Bitmap cached=art.get(key);if(cached!=null)return cached;
        BitmapFactory.Options opts=new BitmapFactory.Options();
        // Decode large covers at selection-card resolution, once for the cache.
        int target=key.endsWith(".png")?dp(200):key.equals("aurora.webp")?Math.max(getResources().getDisplayMetrics().widthPixels,getResources().getDisplayMetrics().heightPixels):dp(340);
        target=Math.max(360,target);
        opts.inJustDecodeBounds=true;
        try(InputStream is=getAssets().open(key)){
            BitmapFactory.decodeStream(is,null,opts);
        }catch(IOException bad){throw new IllegalStateException("Recurso ausente: "+key,bad);}
        opts.inJustDecodeBounds=false;
        opts.inSampleSize=1;
        while(Math.max(opts.outWidth,opts.outHeight)/(opts.inSampleSize*2)>=target)opts.inSampleSize*=2;
        try(InputStream is=getAssets().open(key)){
            Bitmap result=BitmapFactory.decodeStream(is,null,opts);art.put(key,result);return result;
        }catch(IOException bad){throw new IllegalStateException("Recurso ausente: "+key,bad);}
    }
    private void message(String s){Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}
    private String error(Exception e){return e instanceof Problem?e.getMessage():"No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.";}
    private void execute(Task fn,Runnable next){
        if(busy){message("Espera a que termine la operación.");return;}
        busy=true;
        worker.execute(()->{
            try{fn.run();main.post(()->{busy=false;if(!isDestroyed()&&stage==null)next.run();});}
            catch(Exception e){main.post(()->{busy=false;if(!isDestroyed())message(error(e));});}
        });
    }
    private void change(String key,View content){
        screen=key;page++;root.removeAllViews();root.addView(content);
    }
    private void home(){
        change("home",home);
        ((Button)home.findViewById(R.id.account)).setText(service.uid.isEmpty()?"Cuenta y amigos":service.name+"   ·   Amigos");
    }
    private void section(String key,String heading,String parent){
        back=parent;
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackgroundColor(0xcb0c0e25);
        panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(18),dp(12),dp(18),dp(26));scroll.addView(panel);change(key,scroll);
        TextView nav=label("‹    RPmods Beat    /    "+heading,16,MINT);
        nav.setMinHeight(dp(48));nav.setOnClickListener(v->onBackPressed());
    }
    private TextView label(String s,int size,int color){
        TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);
        t.setGravity(Gravity.CENTER_VERTICAL);t.setPadding(dp(6),dp(7),dp(6),dp(7));
        t.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));panel.addView(t);return t;
    }
    private Button action(String s,boolean primary,Runnable fn){
        Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setTextSize(15);
        b.setBackgroundResource(primary?R.drawable.primary:R.drawable.secondary);
        b.setTextColor(primary?0xff181931:WHITE);b.setPadding(dp(14),dp(10),dp(14),dp(10));
        b.setMinHeight(dp(52));b.setOnClickListener(v->fn.run());
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(8);panel.addView(b,p);return b;
    }
    private EditText field(String hint,int type){
        EditText e=new EditText(this);e.setHint(hint);e.setTextColor(WHITE);e.setHintTextColor(MUTED);
        e.setSingleLine();e.setInputType(type);e.setMinHeight(dp(52));panel.addView(e);return e;
    }
    private boolean motion(){return local.getBoolean("stageMotion",true)&&android.animation.ValueAnimator.areAnimatorsEnabled();}
    private void stageStyle(){
        section("style","Artistas y escenario","home");
        ImageView preview=new ImageView(this);preview.setScaleType(ImageView.ScaleType.FIT_CENTER);
        preview.setBackgroundResource(R.drawable.spotlight);preview.setPadding(0,dp(12),0,dp(12));
        panel.addView(preview,-1,dp(204));
        TextView title=label("",21,WHITE);title.setGravity(Gravity.CENTER);
        LinearLayout rail=new LinearLayout(this);panel.addView(rail,-1,dp(68));
        Runnable refresh=()->{
            int idx=Arrays.asList(artists).indexOf(artist);
            preview.setImageBitmap(image(artist+".png"));preview.setContentDescription(names[idx]);
            title.setText(names[idx]);
            for(int i=0;i<rail.getChildCount();i++){
                View v=rail.getChildAt(i);v.setSelected(i==idx);v.setAlpha(i==idx?1f:.66f);
                v.setBackgroundColor(i==idx?0x544fe7dc:0);
            }
            if(motion()){
                preview.setTranslationY(dp(6));preview.animate().translationY(0).setDuration(240).start();
            }
        };
        for(int i=0;i<artists.length;i++){
            String key=artists[i];ImageButton button=new ImageButton(this);
            button.setContentDescription(names[i]);button.setScaleType(ImageView.ScaleType.FIT_CENTER);
            button.setImageBitmap(image(key+".png"));button.setPadding(dp(2),0,dp(2),0);
            button.setOnClickListener(v->{artist=key;local.edit().putString("artist",key).apply();refresh.run();});
            rail.addView(button,new LinearLayout.LayoutParams(0,-1,1));
        }
        refresh.run();
        label("Tu selección se usa en solitario. Versus usa el personaje de tu cuenta.",14,MUTED);
        Switch fx=new Switch(this);fx.setText("Movimiento y auras");fx.setTextColor(WHITE);fx.setMinHeight(dp(52));
        fx.setChecked(local.getBoolean("stageMotion",true));
        fx.setOnCheckedChangeListener((v,on)->local.edit().putBoolean("stageMotion",on).apply());
        panel.addView(fx,-1,-2);
        action("Elegir canción",true,()->library(false));
    }
    private boolean studio(){
        return !event()&&"expert".equals(diff)&&song.optJSONObject("maps").has("studio");
    }
    private String value(EditText e){return e.getText().toString().trim();}
    private boolean event(){return song.optBoolean("soloOnly");}
    private String cover(JSONObject track){return track.optBoolean("soloOnly")?"synth-wars.webp":track.optString("id")+".jpg";}
    private void library(boolean online){
        eventDuel=false;
        section(online?"versus":"solo",online?"Versus":"Solitario","home");
        if(online){
            if(service.catalog.optJSONObject("soloEvent")!=null)
                action("Synth Wars · Evento 1v1 · Experto",true,()->{
                    song=service.catalog.optJSONObject("soloEvent");eventDuel=true;details(false);
                });
            label(service.name+"   •   "+size+" vs "+size,19,WHITE);
            action("Partida rápida   ·   Experto",true,()->{
                ArrayList<JSONObject> available=new ArrayList<>();
                for(int i=0;i<songs.length();i++)if(service.supported(songs.optJSONObject(i)))available.add(songs.optJSONObject(i));
                if(available.isEmpty()){message("No hay canciones disponibles en esta sala.");return;}
                JSONObject pick=available.get(new Random().nextInt(available.size()));
                execute(()->service.create(pick,"expert",size,true,null),this::room);
            });
            action("Cambiar formato   ·   "+size+" vs "+size,false,()->{
                size=size%5+1;library(true);
            });
            EditText code=field("Código de sala",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
            action("Unirme a la sala",false,()->{
                String id=value(code).toUpperCase(Locale.ROOT);
                execute(()->service.join(id,-1),this::room);
            });
            action("Amigos y grupo",false,this::social);
        }
        label(online?"Crear una sala privada":"Elige una canción",23,WHITE);
        for(int i=0;i<songs.length()+(online?0:1);i++){
            JSONObject track=i==songs.length()?service.catalog.optJSONObject("soloEvent"):songs.optJSONObject(i);
            if(track==null||online&&!service.supported(track))continue;int secs=track.optInt("durationMs")/1000;
            String time=String.format(Locale.ROOT,"%d:%02d",secs/60,secs%60);
            LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);
            row.setBackgroundResource(R.drawable.secondary);row.setPadding(dp(9),dp(9),dp(12),dp(9));
            ImageView cover=new ImageView(this);cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
            cover.setImageBitmap(image(cover(track)));row.addView(cover,dp(76),dp(76));
            LinearLayout column=new LinearLayout(this);column.setOrientation(LinearLayout.VERTICAL);column.setPadding(dp(14),0,0,0);
            TextView title=new TextView(this);title.setText(track.optString("title"));title.setTextSize(17);title.setTextColor(WHITE);
            TextView sub=new TextView(this);sub.setText(track.optString("artist")+"   ·   "+time);sub.setTextSize(12);sub.setTextColor(MINT);
            column.addView(title);column.addView(sub);row.addView(column,new LinearLayout.LayoutParams(0,-2,1));
            row.setOnClickListener(v->{if(song!=track&&track.optBoolean("soloOnly"))eventRoute="David";song=track;details(online);});row.setClickable(true);
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);panel.addView(row,lp);
        }
    }
    private String level(){return diff.equals("expert")?"Experto":diff.equals("normal")?"Difícil":"Fácil";}
    private void details(boolean online){
        section(online?"private":"track",online?"Configurar sala":"Preparar partida",online||eventDuel?"versus":"solo");
        ImageView cover=new ImageView(this);cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cover.setImageBitmap(image(cover(song)));panel.addView(cover,-1,dp(146));
        label(song.optString("title"),23,WHITE);label(song.optString("artist"),14,MINT);
        if(event()){
            label(eventDuel?"Evento 01 · Experto · Versus 1v1":"Experto · Práctica sin premios",17,MINT);
            action("Ruta   ·   "+eventRoute+"  ↔",false,()->{eventRoute=eventRoute.equals("David")?"Gary":"David";details(false);});
            if(eventDuel){
                label("Duelo 1v1 · Experto",16,MINT);
                label("Gana por precisión. Victoria de 100 BC y 10 tickets. Derrota de 50 BC. Premios por cada duelo válido.",14,WHITE);
            }
            if(eventDuel&&service.uid.isEmpty())label("Inicia sesión con RPmods ID antes de jugar para recibir monedas y cristales en el gacha web.",14,MUTED);
        }else action("Dificultad   ·   "+level(),false,()->{
            diff=diff.equals("expert")?"easy":diff.equals("easy")?"normal":"expert";details(online);
        });
        action(online?"Crear sala   ·   "+size+" vs "+size:"Empezar",true,()->{
            if(online)execute(()->service.create(song,diff,size,false,null),this::room);
            else play(null);
        });
        if(!online){
            LinearLayout actors=new LinearLayout(this);panel.addView(actors,-1,dp(88));
            for(int i=0;i<artists.length;i++){
                String key=artists[i];ImageButton b=new ImageButton(this);b.setBackgroundColor(artist.equals(key)?0x464eeed3:0);
                b.setImageBitmap(image(key+".png"));b.setScaleType(ImageView.ScaleType.FIT_CENTER);b.setContentDescription(names[i]);
                b.setOnClickListener(v->{artist=key;local.edit().putString("artist",artist).apply();details(false);});
                actors.addView(b,new LinearLayout.LayoutParams(0,-1,1));
            }
            TextView text=label("Calibración   ·   "+latency+" ms",14,MUTED);
            SeekBar seek=new SeekBar(this);seek.setMax(400);seek.setProgress(200+latency);panel.addView(seek,-1,dp(46));
            seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
                public void onStartTrackingTouch(SeekBar s){}
                public void onStopTrackingTouch(SeekBar s){local.edit().putInt("offset",latency).apply();}
                public void onProgressChanged(SeekBar s,int p,boolean from){latency=p-200;text.setText("Calibración   ·   "+latency+" ms");}
            });
            label("Récord local    "+local.getInt(bestKey(),0)+" / 13000",14,MINT);
            if(studio())label("Experto Studio · Récord independiente de Versus",14,MUTED);
            else if(!event())action("Top 10",false,this::ranking);
        }
    }
    private String bestKey(){return "best."+service.uid+"."+song.optString("id")+"."+(event()?eventRoute:studio()?"studio-1":diff);}
    private void ranking(){
        if(service.uid.isEmpty()){account();return;}
        final StringBuilder rows=new StringBuilder();
        execute(()->{
            JSONObject board=service.ranks(song,diff);
            List<String> keys=new ArrayList<>();board.keys().forEachRemaining(keys::add);
            keys.sort((a,b)->Integer.compare(board.optJSONObject(b).optInt("accuracy"),board.optJSONObject(a).optInt("accuracy")));
            for(String id:keys){
                String name=service.get("publicProfiles/"+id(id)).optString("name","Jugador");
                rows.append(name).append("    ").append(board.getJSONObject(id).getInt("accuracy")/100.0).append("%\n");
            }
        },()->new AlertDialog.Builder(this).setTitle("Top 10 • "+level()).setMessage(rows.length()==0?"Sin récords":rows.toString()).setPositiveButton("Cerrar",null).show());
    }
    private void account(){
        if(!service.uid.isEmpty()){social();return;}
        section("account","RPmods ID","home");
        label("Conecta con jugadores de PC",22,WHITE);
        label("Usa tu cuenta de RPmods Beat. Para jugar contra otra pantalla usa una cuenta diferente.",14,MUTED);
        EditText email=field("Correo electrónico",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password=field("Contraseña",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        EditText nick=field("Nombre para registro o invitado",InputType.TYPE_CLASS_TEXT);
        for(String mode:new String[]{"Iniciar sesión","Crear cuenta","Entrar como invitado"}){
            action(mode,mode.equals("Iniciar sesión"),()->{
                boolean guest=mode.contains("invitado"),register=!mode.startsWith("Iniciar");
                String name=value(nick),user=guest?"":value(email),pass=guest?"":password.getText().toString();
                if(!guest&&user.isEmpty()||register&&(name.length()<2||name.length()>24)){message("Completa los campos requeridos.");return;}
                execute(()->service.login(user,pass,name,register),()->library(true));
            });
        }
        label("La sesión se mantiene mientras la app siga abierta.",13,MUTED);
    }
    private void social(){
        section("social","Amigos y grupo","home");
        label(service.name,23,WHITE);
        action("Versus",true,()->library(true));
        if(service.party.isEmpty()){
            action("Abrir grupo por código",false,()->execute(()->service.group(true),this::social));
            EditText code=field("Código de grupo",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
            action("Entrar al grupo",false,()->{
                String next=value(code).toUpperCase(Locale.ROOT);execute(()->service.joinGroup(next,false),this::social);
            });
        }else{
            label("Grupo  •  "+service.party,18,MINT);
            action(service.partySeat==0?"Disolver grupo":"Salir del grupo",false,()->execute(service::exitGroup,this::social));
        }
        EditText who=field("Nombre exacto de tu amigo",InputType.TYPE_CLASS_TEXT);
        action("Buscar jugador",false,()->{
            String name=value(who);if(name.isEmpty())return;
            JSONObject[] result=new JSONObject[1];execute(()->result[0]=service.search(name),()->{
                if(result[0].length()==0)message("No se encontró al jugador.");
                result[0].keys().forEachRemaining(k->{if(!k.equals(service.uid))action("+  "+name,false,
                    ()->execute(()->service.friendship(k,false),this::social));});
            });
        });
        action("Actualizar lista",false,this::social);
        action("Cerrar sesión",false,()->execute(()->{
            service.exitGroup();try{service.delete(PRESENCE+service.uid);}catch(Exception offline){}service.clearLogin();
        },this::home));
        int current=page;
        worker.execute(()->{
            try{
                if(!service.party.isEmpty()){
                    JSONObject group=service.get(PARTY+service.party);
                    for(int i=0;i<5;i++){
                        JSONObject m=at(group.opt("members"),i);if(m==null)continue;
                        String id=m.getString("uid"),name=m.optString("name");
                        main.post(()->{
                            if(page!=current)return;
                            label("Grupo   •   "+name,15,MINT);
                            if(!id.equals(service.uid)&&service.partySeat==0)action("Duelo con "+name+"   ·   "+(event()?songs.optJSONObject(0):song).optString("title"),false,
                                ()->execute(()->service.create(event()?songs.optJSONObject(0):song,diff,1,false,id),this::room));
                        });
                    }
                }
                JSONObject friends=service.get("friendLinks/"+service.uid);
                Iterator<String> ids=friends.keys();
                while(ids.hasNext()){
                    String other=id(ids.next()),state=friends.getJSONObject(other).optString("status");
                    String name=service.get("publicProfiles/"+other).optString("name","Jugador");
                    JSONObject p=state.equals("accepted")?service.get(PRESENCE+other):new JSONObject();
                    boolean online=service.now()-p.optLong("at")<60000;
                    main.post(()->{
                        if(page!=current)return;
                        if(state.equals("pending-in"))action("Aceptar a "+name,false,()->execute(()->service.friendship(other,true),this::social));
                        else if(state.equals("pending-out"))label(name+"  ·  Solicitud enviada",14,MUTED);
                        else {
                            label(name+(online?"   •   En línea":"   •   Desconectado"),16,online?MINT:MUTED);
                            if(online)action("Invitar a "+name,false,()->execute(()->service.invite(other),this::social));
                            if(online&&p.has("group"))action("Solicitar unirme",false,()->execute(()->
                                service.put(REQUESTS+other+"/"+service.uid,obj("group",valid(p.getString("group")),"at",ts())),()->message("Solicitud enviada.")));
                        }
                    });
                }
            }catch(Exception e){main.post(()->{if(page==current)message(error(e));});}
        });
    }
    private void room(){
        section("room","Sala Versus","versus");
        label("Código de partida",15,MINT);label(service.room,28,WHITE);
        info=label("Conectando con la sala…",17,MUTED);
        action("Copiar código",true,()->{
            ClipboardManager clipboard=(ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
            clipboard.setPrimaryClip(ClipData.newPlainText("Sala",service.room));message("Código copiado");
        });
        action("Salir de la sala",false,this::leaveRoom);
        lastPoll=0;
    }
    private void leaveRoom(){
        execute(service::leave,()->library(true));
    }
    private void checkParty()throws Exception{
        String group=service.party;
        if(group.isEmpty())return;
        JSONObject p;
        try{p=service.get(PARTY+group);}catch(Problem e){if(e.status!=403&&e.status!=401)throw e;p=new JSONObject();}
        JSONObject me=at(p.opt("members"),service.partySeat);
        if(me==null||!service.uid.equals(me.optString("uid"))){
            service.party="";service.partySeat=-1;
            main.post(()->{message("El grupo se cerró.");if(screen.equals("social"))social();});return;
        }
        JSONObject launch=p.optJSONObject("launch");if(launch==null)return;
        String next=valid(launch.getString("room"));
        JSONObject complete=p.optJSONObject("done");
        if(complete!=null&&next.equals(complete.optString(service.uid))){
            if(service.partySeat==0&&next.equals(complete.optString(launch.optString("opponent"))))service.delete(PARTY+group+"/launch");
            return;
        }
        if(launch.has("opponent")&&!service.uid.equals(launch.getString("opponent")))return;
        int preferred=-1;
        if(launch.has("seats")){
            for(int i=0;i<10;i++)if(service.uid.equals(seat(launch.opt("seats"),i)))preferred=i;
            if(preferred<0)return;
        }else if(!launch.has("opponent")){
            preferred=0;for(int i=0;i<service.partySeat;i++)if(at(p.opt("members"),i)!=null)preferred++;
        }
        service.join(next,preferred);
        main.post(()->{if(stage==null&&!service.room.isEmpty())room();});
    }
    private void inbox()throws Exception{
        boolean request=!service.party.isEmpty();
        if(request&&service.partySeat!=0)return;
        String path=(request?REQUESTS:INV)+service.uid+"/";
        JSONObject pending=service.get(path.substring(0,path.length()-1));
        Iterator<String> keys=pending.keys();if(!keys.hasNext())return;
        String key=keys.next(),from=request?id(key):id(pending.getString(key));
        if(!request)valid(key);
        else if(!service.party.equals(pending.getJSONObject(key).optString("group")))return;
        String name=service.get("publicProfiles/"+from).optString("name","Un jugador");
        main.post(()->{
            if(!foreground||stage!=null||!offer.isEmpty()||!service.room.isEmpty())return;
            offer=key;
            AlertDialog dialog=new AlertDialog.Builder(this).setTitle(name)
                .setMessage(request?"Quiere entrar en tu grupo.":"Te invita a jugar en su grupo.")
                .setNegativeButton("Rechazar",(d,i)->execute(()->service.delete(path+key),()->{}))
                .setPositiveButton("Aceptar",(d,i)->execute(()->{
                    if(request){service.invite(from);service.delete(path+key);}
                    else service.joinGroup(key,true);
                },this::social)).create();
            dialog.setOnDismissListener(d->offer="");dialog.show();
        });
    }
    private final Runnable sync=new Runnable(){
        @Override public void run(){
            if(!foreground||isDestroyed())return;
            main.postDelayed(this,500);
            if(service==null||service.uid.isEmpty()||busy||polling||!offer.isEmpty())return;
            long clock=SystemClock.elapsedRealtime();
            StageView playing=stage;
            if(playing!=null&&!playing.engine.versus)return;
            if(playing==null&&!service.room.isEmpty()&&!screen.equals("room"))return;
            String current=service.room;
            boolean match=!current.isEmpty();
            if(clock-lastPoll<(playing!=null?2000:match?950:service.party.isEmpty()?6500:2000))return;
            polling=true;lastPoll=clock;
            String trace=playing==null?null:playing.engine.snapshot((int)(service.now()-service.startAt));
            worker.execute(()->{
                try{
                    if(!match){
                        try{service.presence();}catch(Problem ignored){}
                        checkParty();
                        if(service.room.isEmpty()&&clock-lastInbox>6000){lastInbox=clock;inbox();}
                    }else if(current.equals(service.room)){
                        if(trace!=null)service.send(trace,false);
                        JSONObject data=service.poll();
                        if(playing!=null){
                            String score=Scoreboard.summary(data,current,routes,service.slot,service.now()-service.startAt);
                            main.post(()->{if(stage==playing)playing.rival=score;});
                        }else main.post(()->{
                            if(!current.equals(service.room)||stage!=null||!screen.equals("room")||busy)return;
                            JSONObject meta=data.optJSONObject("meta");
                            int count=0;
                            for(int i=0;i<meta.optInt("size")*2;i++)if(at(data.opt("slots"),i)!=null)count++;
                            info.setText(meta.optString("song")+"   •   "+count+" jugadores\n"+
                                (data.has("prepareAt")?"Preparando la partida…":"Esperando jugadores…"));
                            if(data.has("start")&&foreground)play(data);
                        });
                    }
                }catch(Exception e){
                    if(match)main.post(()->{
                        if(screen.equals("room")){
                            if(service.room.isEmpty()){message("Sala cerrada.");library(true);}
                            else info.setText(error(e));
                        }else if(stage!=null)stage.rival="Reconectando…";
                    });
                }finally{main.post(()->polling=false);}
            });
        }
    };
    private void play(JSONObject match){
        if(stage!=null||busy)return;
        boolean versus=match!=null;
        try{
            long start=0;int teamSize=1;
            if(versus){
                JSONObject m=match.getJSONObject("meta");song=service.validate(m);
                diff=m.getString("hash").equals(song.getString("expertHash"))?"expert":m.getString("difficulty");
                if(!"free".equals(m.optString("format")))teamSize=m.getInt("size");
                start=SystemClock.elapsedRealtime()+service.startAt-service.now();
            }
            boolean challenge=event()&&!versus;
            Note[] rivalNotes=null;
            int[] rivalHits=null;
            if(challenge&&eventDuel){
                rivalNotes=Charts.routes(song.getJSONObject("variants").getJSONObject(eventRoute.equals("David")?"Gary":"David"),"expert",1,"")[0].clone();
                Arrays.sort(rivalNotes,Comparator.comparingInt(Note::end));
                int count=rivalNotes.length;
                rivalHits=new int[count];
                Random rng=new Random();int units=0;
                do{opponentArtist=rng.nextInt(artists.length);}while(artists[opponentArtist].equals(artist));
                opponentName=new String[]{"Luna","Nova","Pulse","Aria","Neon"}[opponentArtist];
                double rate=.92;
                for(int i=0;i<count;i++){
                    double r=rng.nextDouble();
                    units+=r<rate-.16?10:r<rate?8:r<rate+.07?5:0;
                    rivalHits[i]=BeatEngine.score(units,count);
                }
                opponentPoints=BeatEngine.score(units,count);
                opponentAccuracy=Math.round(1000f*units/Math.max(1,count));
            }
            JSONObject map=challenge?song.getJSONObject("variants").getJSONObject(eventRoute):song;
            String difficulty=challenge?"expert":diff;
            routes=Charts.routes(map,!versus&&studio()?"studio":difficulty,teamSize,versus?service.room:"");
            BeatEngine game=new BeatEngine(routes[versus?service.slot%teamSize:0],difficulty,versus,challenge);
            String player=versus?service.character:artist;
            if(!Arrays.asList(artists).contains(player))player="ruby";
            stage=new StageView(this,this,image("aurora.webp"),image(player+".png"),map.getString("title"),game,
                latency,song.getInt("durationMs"),start);
            stage.motion=motion();
            if(rivalNotes!=null){
                stage.setOpponent(opponentName,rivalNotes,rivalHits);
                stage.rivalArt=image(artists[opponentArtist]+".png");
            }
            change("stage",stage);stage.load(song.getString("id"));
        }catch(Exception e){playbackError();}
    }
    @Override public void playbackError(){
        if(stage!=null){stage.release();stage=null;}
        message("No se pudo reproducir el mapa. Vuelve a intentarlo.");
        if(service.room.isEmpty())home();else room();
    }
    @Override public void pauseGame(){
        if(stage==null||pauseMenu!=null)return;
        boolean live=stage.engine.versus||stage.hasOpponent();
        if(!live)stage.pause();
        pauseMenu=new AlertDialog.Builder(this).setTitle(live?"¿Salir de Versus?":"Pausa")
            .setMessage(live?"La canción sigue para todos los jugadores.":song.optString("title"))
            .setNegativeButton("Continuar",(d,i)->{if(stage!=null)stage.resume();})
            .setPositiveButton("Salir",(d,i)->{
                if(stage==null)return;
                stage.release();stage=null;
                if(live&&!eventDuel){room();leaveRoom();}else details(false);
            }).setCancelable(false).create();
        pauseMenu.setOnDismissListener(d->pauseMenu=null);pauseMenu.show();
    }
    @Override public void endGame(BeatEngine game){
        if(stage==null||stage.engine!=game)return;
        stage=null;
        if(pauseMenu!=null)pauseMenu.dismiss();
        section("results","Resultados","home");
        label(event()?"Synth Wars · "+eventRoute:song.optString("title"),21,MINT);label(game.points()+" / 13000",32,WHITE);
        label(String.format(Locale.ROOT,"Precisión   %.2f %%     •     Combo   ×%d",game.accuracy()/100.0,game.best),16,WHITE);
        label(game.perfect+" perfectas    ·    "+game.misses+" fallos",15,MUTED);
        TextView notice=label("",14,MINT);
        JSONObject completed=song;String difficulty=diff;
        if(game.versus){
            notice.setText("Sincronizando resultado…");
            String code=service.room;Note[][] model=routes;
            worker.execute(()->{
                try{
                    long until=service.startAt+completed.getInt("durationMs")-service.now();
                    if(until>0&&until<5000)Thread.sleep(until+180);
                    String trace=new String(game.trace);
                    service.send(trace,true);
                    JSONObject data=service.get(ROOMS+code);
                    String score=Scoreboard.summary(data,code,model,service.slot,completed.getInt("durationMs"));
                    main.post(()->notice.setText(score+"   ·   Tu resultado fue enviado"));
                }catch(Exception e){main.post(()->notice.setText("No se pudo confirmar el resultado en línea."));}
                finally{try{service.complete();}catch(Exception ignored){}}
            });
        }else{
            String key=bestKey();local.edit().putInt(key,Math.max(game.points(),local.getInt(key,0))).apply();
            if(game.event){
                int tier=eventDuel?game.synthTier(opponentAccuracy):0;
                if(eventDuel){
                    ImageView rivalArt=new ImageView(this);
                    rivalArt.setImageBitmap(image(artists[opponentArtist]+".png"));
                    rivalArt.setContentDescription(names[opponentArtist]);
                    panel.addView(rivalArt,-1,dp(100));
                    label(opponentName+" · "+names[opponentArtist]+" · "+opponentPoints+" pts · "+opponentAccuracy/100f+" %",16,MINT);
                }
                label(tier==100?"¡Victoria!":tier==50?"Derrota":"Sin recompensa",23,tier==100?MINT:WHITE);
                if(!eventDuel)notice.setText("Práctica sin premios. Entra por Versus para competir.");
                else if(tier==0)notice.setText(game.accuracy()==opponentAccuracy?"Empate sin premio":"Acierta al menos el 10 % de las notas y participa en dos tramos.");
                else if(service.uid.isEmpty())notice.setText("Sin cuenta conectada. Inicia sesión antes de volver a jugar para reclamar en el gacha web.");
                else claimEventReward(service.uid,tier,notice,new SynthClaim());
            }else if(!studio()&&!service.uid.isEmpty()&&!game.used)worker.execute(()->{
                try{service.submit(completed,difficulty,game);}
                catch(Exception e){main.post(()->notice.setText("Récord guardado solo en este teléfono."));}
            });
            action("Repetir",true,()->play(null));
        }
        action("Volver al inicio",false,this::home);
    }
    private void claimEventReward(String uid,int tier,TextView notice,SynthClaim receipt){
        if(busy)return;
        busy=true;notice.setText("Guardando recompensa en tu cuenta…");
        int current=page;
        worker.execute(()->{
            try{
                int[] award=service.awardSynth(uid,tier,receipt);
                main.post(()->{
                    busy=false;
                    if(page!=current||isDestroyed())return;
                    notice.setOnClickListener(null);
                    notice.setText(award[0]==0?"Ya reclamaste esta recompensa.":"+"+award[0]+" BC  ·  +"+award[1]+" BCR guardados en RPmods ID.");
                });
            }catch(Exception e){
                main.post(()->{
                    busy=false;
                    if(page!=current||isDestroyed())return;
                    if(e instanceof Problem&&((Problem)e).status==0){
                        notice.setOnClickListener(null);notice.setText(e.getMessage());return;
                    }
                    notice.setText("No se pudo confirmar la recompensa. Toca para comprobar y reintentar.");
                    if(!notice.hasOnClickListeners()){
                        notice.setOnClickListener(v->claimEventReward(uid,tier,notice,receipt));
                    }
                });
            }
        });
    }
    @Override public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus)getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_FULLSCREEN);
    }
    @Override protected void onPause(){
        foreground=false;main.removeCallbacks(sync);
        if(stage!=null)stage.pause();
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;main.post(sync);
        if(stage!=null&&pauseMenu==null)stage.resume();
    }
    @Override public void onBackPressed(){
        if(stage!=null){pauseGame();return;}
        if(busy)return;
        if(screen.equals("home")){finish();return;}
        if(screen.equals("room")){leaveRoom();return;}
        if(back.equals("solo")||back.equals("versus"))library(back.equals("versus"));else home();
    }
    @Override protected void onDestroy(){
        if(downloadCancelled!=null)downloadCancelled.set(true);
        main.removeCallbacks(sync);if(stage!=null)stage.release();
        if(service!=null)worker.execute(()->{
            try{service.leave();service.exitGroup();}catch(Exception ignored){}
            try{if(!service.uid.isEmpty())service.delete(PRESENCE+service.uid);}catch(Exception ignored){}
        });
        worker.shutdown();super.onDestroy();
    }
}
