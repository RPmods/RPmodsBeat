package io.github.rpmods.beat.player;

import android.content.Context;
import android.graphics.*;
import android.media.*;
import android.os.SystemClock;
import android.view.*;
import android.util.SparseIntArray;
import java.io.*;
import static io.github.rpmods.beat.player.Charts.Note;

/** One native draw pass. No per-note views, network requests or bitmap decodes in the frame loop. */
final class StageView extends View {
    interface Host {
        void pauseGame();
        void endGame(BeatEngine engine);
        void playbackError();
    }
    private final Host host;
    final BeatEngine engine;
    private final Bitmap sky,artist;
    private final String title;
    private MediaPlayer music;
    private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final Path arrow=new Path();
    private final RectF box=new RectF(),pause=new RectF(),skill=new RectF();
    private final SparseIntArray fingers=new SparseIntArray();
    private final int[] color={0xffff85b8,0xff95b6ff,0xff68f3dd,0xffffb485};
    private final float dp;
    private final int latency,duration;
    private float left,right,column,hit,padTop,top,padBottom;
    private final long scheduled;
    private long resumeAt;
    private boolean ready,playing,paused,done;
    private int lastPosition,shownScore=-1,shownCombo=-1;
    private String points="0",combo="0";
    String rival="";
    private Note[] opponent;
    private int[] opponentScore;
    private int nextOpponent;
    private String opponentName;
    private long duelStart;
    boolean hasOpponent(){return opponent!=null;}
    void setOpponent(String name,Note[] notes,int[] scores){
        opponent=notes;opponentScore=scores;opponentName=name;rival=name+" · 0 pts";
    }
    private static final Typeface BOLD=Typeface.create("sans-serif-black",Typeface.NORMAL);
    private static final Typeface LABEL=Typeface.create("sans-serif-medium",Typeface.NORMAL);
    StageView(Context ctx,Host host,Bitmap sky,Bitmap artist,String title,BeatEngine engine,
              int latency,int duration,long scheduled){
        super(ctx);this.host=host;this.sky=sky;this.artist=artist;this.title=title;
        this.engine=engine;this.latency=latency;this.duration=duration;this.scheduled=scheduled;
        dp=getResources().getDisplayMetrics().density;
        setKeepScreenOn(true);setFocusable(true);setContentDescription("Tablero de ritmo. Izquierda, arriba, abajo y derecha.");
        arrow.moveTo(0,-.28f);arrow.lineTo(.28f,0);arrow.lineTo(.17f,.1f);
        arrow.lineTo(.075f,0);arrow.lineTo(.075f,.26f);arrow.lineTo(-.075f,.26f);
        arrow.lineTo(-.075f,0);arrow.lineTo(-.17f,.1f);arrow.lineTo(-.28f,0);arrow.close();
    }
    void load(String song)throws IOException{
        music=new MediaPlayer();
        music.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
        try(android.content.res.AssetFileDescriptor f=getContext().getAssets().openFd(song+".mp3")){
            music.setDataSource(f.getFileDescriptor(),f.getStartOffset(),f.getLength());
        }
        music.setOnPreparedListener(p->{ready=true;resumeAt=engine.versus?scheduled:SystemClock.elapsedRealtime()+1600;invalidate();});
        music.setOnErrorListener((p,a,b)->{if(!done)host.playbackError();return true;});
        music.setOnCompletionListener(p->{if(!done&&!paused)finish();});
        music.prepareAsync();
    }
    private void finish(){
        done=true;engine.finish(duration);release();host.endGame(engine);
    }
    void release(){
        done=true;setKeepScreenOn(false);
        if(music!=null){music.release();music=null;}
    }
    void pause(){
        if(done||paused)return;
        if(playing)music.pause();
        playing=false;paused=true;fingers.clear();engine.setBoost(false);
        if(!engine.versus)for(int i=0;i<4;i++)if(engine.held[i]>=0)engine.release(i,lastPosition);
    }
    void resume(){
        if(!paused||done)return;
        paused=false;resumeAt=engine.versus?scheduled:SystemClock.elapsedRealtime()+(hasOpponent()?0:1200);invalidate();
    }
    private int time(){return playing?music.getCurrentPosition()-latency:lastPosition;}
    @Override protected void onSizeChanged(int w,int h,int oldW,int oldH){
        float wide=Math.min(w-20*dp,Math.max(240*dp,h*.85f));
        left=(w-wide)/2;right=w-left;column=wide/4;
        padBottom=h-10*dp;padTop=padBottom-Math.max(48*dp,Math.min(column,82*dp));
        top=(h<450*dp?56:83)*dp;
        float bottom=padTop-8*dp;
        skill.set(left,padTop-58*dp,right,padTop-6*dp);
        if(!engine.versus&&!engine.event&&h<450*dp&&left>74*dp)skill.set(6*dp,padTop-22*dp,left-6*dp,padBottom);
        else if(!engine.versus&&!engine.event)bottom=skill.top-5*dp;
        hit=bottom-Math.min(column*.49f,(bottom-top)*.21f);
        pause.set(w-58*dp,4*dp,w-6*dp,54*dp);
    }
    private void card(Canvas c,float x,float y,float w,float h,int fill,float radius){
        ink.setStyle(Paint.Style.FILL);ink.setColor(fill);box.set(x,y,x+w,y+h);
        c.drawRoundRect(box,radius*dp,radius*dp,ink);
    }
    private void text(Canvas c,String s,float x,float y,float size,int tint,float max){
        ink.setTypeface(size>14?BOLD:LABEL);ink.setColor(tint);ink.setStyle(Paint.Style.FILL);
        ink.setTextSize(size*dp);ink.setTextAlign(Paint.Align.CENTER);
        float width=ink.measureText(s);if(width>max&&max>0)ink.setTextSize(size*dp*max/width);
        c.drawText(s,x,y,ink);
    }
    private void glyph(Canvas c,int lane,float x,float y,float size,int tint){
        c.save();c.translate(x,y);c.rotate(lane==0?-90:lane==1?0:lane==2?180:90);
        c.scale(size,size);ink.setStyle(Paint.Style.FILL);ink.setColor(tint);c.drawPath(arrow,ink);c.restore();
    }
    private void drawStage(Canvas c,int t){
        float w=getWidth(),h=getHeight(),center=w*.5f;
        ink.setColor(Color.WHITE);
        float sw=Math.max(w,sky.getWidth()*h/sky.getHeight()),sh=sw*sky.getHeight()/sky.getWidth();
        box.set((w-sw)/2,(h-sh)/2,(w+sw)/2,(h+sh)/2);c.drawBitmap(sky,null,box,ink);
        c.drawColor(0x65110926);
        if(shownScore!=engine.units){shownScore=engine.units;points=Integer.toString(engine.points());}
        if(shownCombo!=engine.combo){shownCombo=engine.combo;combo=Integer.toString(engine.combo);}
        float art=top-8*dp;
        box.set(4*dp,0,4*dp+art,art);c.drawBitmap(artist,null,box,ink);
        float info=(art+w-56*dp)/2;
        while(hasOpponent()&&nextOpponent<opponent.length&&opponent[nextOpponent].end()<=t){
            rival=opponentName+" · "+opponentScore[nextOpponent++]+" pts";
        }
        text(c,hasOpponent()&&top<=60*dp?rival:title,info,18*dp,13,0xffc6c9ee,w-art-77*dp);
        text(c,points,info-38*dp,43*dp,24,Color.WHITE,88*dp);
        text(c,combo,info+33*dp,41*dp,22,0xff86faef,44*dp);
        text(c,"COMBO",info+66*dp,40*dp,9,0xff86faef,32*dp);
        if(top>60*dp)text(c,(engine.versus||hasOpponent())?rival:engine.event?"SYNTH WARS":"SOLITARIO",info,64*dp,11,0xffffb4d3,w-art-80*dp);
        card(c,pause.left,pause.top,pause.width(),pause.height(),0xff28274c,15);
        if(hasOpponent())text(c,"×",pause.centerX(),36*dp,22,Color.WHITE,44*dp);
        else for(int i=0;i<2;i++)card(c,pause.centerX()+(i*9-7)*dp,20*dp,5*dp,18*dp,Color.WHITE,2);
        card(c,left,top-4*dp,right-left,3*dp,0xff444267,2);
        card(c,left,top-4*dp,(right-left)*Math.min(1f,Math.max(0,t/(float)duration)),3*dp,0xff85f6e6,2);
        float size=Math.min(column*.84f,(hit-top)*.46f);
        float speed=(hit-top+size)/1250f;
        boolean burst=t>=engine.gold&&t-engine.gold<580;
        c.save();c.clipRect(left,top,right,hit+size*.58f);
        for(int i=0;i<4;i++){
            float x=left+column*i;
            card(c,x+dp,top,column-2*dp,hit+size-top,0x9c0e112a,5);
            float delta=t-engine.last[i];
            if(delta>=0&&delta<290&&engine.flash[i]!='m'){
                ink.setColor((color[i]&0xffffff)|((int)(65*(1-delta/290))<<24));c.drawRect(x,top,x+column,hit,ink);
            }
            float cx=x+column*.5f;
            card(c,cx-size*.5f,hit-size*.5f,size,size,burst?0xffffd87e:color[i],11);
            if(engine.held[i]<0)card(c,cx-size*.5f+2*dp,hit-size*.5f+2*dp,size-4*dp,size-4*dp,0xff191933,9);
            glyph(c,i,cx,hit,size,engine.held[i]<0?color[i]:0xff11162b);
        }
        for(int i=engine.first;i<engine.notes.length;i++){
            Note n=engine.notes[i];if(n.time>t+1450)break;
            if(engine.trace[i]!='-')continue;
            float x=left+(n.lane+.5f)*column,y=engine.held[n.lane]==i?hit:hit-(n.time-t)*speed;
            if(n.hold>0){
                float start=hit-(n.end()-t)*speed;
                card(c,x-size*.145f,start,size*.29f,y-start,0xb0000000|(color[n.lane]&0xffffff),8);
                card(c,x-2*dp,start,4*dp,y-start,0x85ffffff,2);
            }
            card(c,x-size*.44f,y-size*.44f,size*.88f,size*.88f,color[n.lane],10);
            glyph(c,n.lane,x,y,size*.95f,0xff13152e);
        }
        for(int j=0;j<engine.echoCount;j++){
            int offset=engine.echoAt[j]-t;if(offset< -130)continue;
            float x=left+(engine.echoLane[j]+.5f)*column,y=hit-offset*speed;
            ink.setColor(0xffffd578);c.drawCircle(x,y,size*.32f,ink);glyph(c,engine.echoLane[j],x,y,size*.7f,0xff511d38);
        }
        c.restore();
        for(int i=0;i<4;i++){
            float x=left+i*column,age=t-engine.last[i];
            boolean down=fingers.indexOfValue(i)>=0;
            card(c,x+2*dp,padTop,column-4*dp,padBottom-padTop,burst?0xffffd172:color[i],14);
            if(!down)card(c,x+4*dp,padTop+2*dp,column-8*dp,padBottom-padTop-5*dp,0xff201e3e,12);
            glyph(c,i,x+column*.5f,(padBottom+padTop)/2,Math.min(column,padBottom-padTop),down?0xff12132f:color[i]);
            if(age>=0&&age<330){
                if(engine.flash[i]=='m')text(c,"×",x+column*.5f,hit+size*.32f,size/dp,0xffff456b,column);
                else for(int j=0;j<7;j++){
                    float f=age/330;
                    ink.setColor((color[i]&0xffffff)|((int)(255*(1-f))<<24));
                    c.drawCircle(x+column*.5f+(j-3)*f*column*.18f,hit-f*(44+j%3*22)*dp,(1-f)*3*dp,ink);
                }
            }
        }
        if(!engine.versus&&!engine.event){
            card(c,skill.left,skill.top,skill.width(),skill.height(),engine.boost?0xff873664:0xff23274a,11);
            text(c,engine.unlocked?"MANTÉN • BEAT SURGE":"BEAT SURGE",skill.centerX(),skill.centerY(),13,
                engine.unlocked?0xffffe4a3:0xffbfcdec,skill.width()-10*dp);
            float len=skill.width()-20*dp;
            card(c,skill.left+10*dp,skill.centerY()+8*dp,len,5*dp,0xff100f26,3);
            card(c,skill.left+10*dp,skill.centerY()+8*dp,len*engine.energy/100,5*dp,0xff8df5e1,3);
        }
        if(t>=engine.feedback&&t-engine.feedback<350)
            text(c,engine.message,center,top+24*dp,19,engine.message.equals("MISS")?0xffff7092:0xffffdda9,right-left);
    }
    @Override protected void onDraw(Canvas c){
        if(done)return;
        long now=SystemClock.elapsedRealtime();
        if(ready&&!paused&&!playing&&now>=resumeAt){
            if(engine.versus){
                if(now-scheduled>=duration){finish();return;}
                music.seekTo(Math.max(0,now-scheduled),MediaPlayer.SEEK_CLOSEST);
            }
            if(hasOpponent()){
                if(duelStart==0)duelStart=now;
                else if(now-duelStart>=duration){finish();return;}
                else music.seekTo(now-duelStart,MediaPlayer.SEEK_CLOSEST);
            }
            music.start();playing=true;
        }
        if(playing){
            lastPosition=time();
            if(engine.versus&&now-scheduled>=duration){finish();return;}
            engine.advance(lastPosition);
        }
        drawStage(c,lastPosition);
        if(!playing&&!paused)text(c,ready?String.valueOf(Math.max(1,(resumeAt-now+999)/1000)):"PREPARANDO",
            getWidth()/2f,getHeight()*.46f,42,Color.WHITE,getWidth()*.76f);
        if(!paused&&ready)postInvalidateOnAnimation();
    }
    @Override public boolean onTouchEvent(MotionEvent e){
        if(done||paused)return true;
        int a=e.getActionMasked(),i=e.getActionIndex(),id=e.getPointerId(i);
        float x=e.getX(i),y=e.getY(i);
        if(a==MotionEvent.ACTION_DOWN||a==MotionEvent.ACTION_POINTER_DOWN){
            if(pause.contains(x,y)){host.pauseGame();return true;}
            if(!playing)return true;
            if(!engine.versus&&!engine.event&&skill.contains(x,y)){fingers.put(id,4);engine.setBoost(true);}
            else if(x>=left&&x<right&&y>=hit-column*.6f&&y<=padBottom){
                int lane=Math.min(3,(int)((x-left)/column));
                if(fingers.indexOfValue(lane)<0)engine.tap(lane,time());
                fingers.put(id,lane);
            }
        }else if(a==MotionEvent.ACTION_UP||a==MotionEvent.ACTION_POINTER_UP){
            int lane=fingers.get(id,-1);fingers.delete(id);
            if(lane>=0&&fingers.indexOfValue(lane)<0){
                if(lane==4)engine.setBoost(false);else engine.release(lane,time());
            }
        }else if(a==MotionEvent.ACTION_CANCEL){
            fingers.clear();engine.setBoost(false);
            for(int j=0;j<4;j++)engine.release(j,time());
        }
        return true;
    }
}
