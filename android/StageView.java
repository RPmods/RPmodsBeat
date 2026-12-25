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
    Bitmap rivalArt;
    boolean motion=true;
    private final RectF skyBounds=new RectF();
    private final Path diamond=new Path();
    private final float[] orbitX=new float[12],orbitY=new float[12];
    private int lastHitLane;
    private boolean sideStage;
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
    int localSlot=-1;
    int[] teamPoints=new int[0];
    private static final String[] SEATS={"P1","P2","P3","P4","P5","P6","P7","P8","P9","P10"};
    private static final int[] STARS={2600,5200,7800,10400,11700};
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
        diamond.moveTo(0,-1);diamond.lineTo(.54f,0);diamond.lineTo(0,1);diamond.lineTo(-.54f,0);diamond.close();
        for(int i=0;i<12;i++){
            orbitX[i]=(float)Math.cos(i*Math.PI/6);orbitY[i]=(float)Math.sin(i*Math.PI/6);
        }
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
        sideStage=left>=105*dp&&w>h;
        top=h<450*dp?57*dp:Math.min(122*dp,h*.149f);
        if(engine.versus&&h>=340*dp)top+=22*dp;
        float sw=Math.max(w,sky.getWidth()*h/(float)sky.getHeight()),sh=sw*sky.getHeight()/sky.getWidth();
        skyBounds.set((w-sw)/2,(h-sh)/2,(w+sw)/2,(h+sh)/2);
        float bottom=padTop-8*dp;
        skill.set(left,padTop-58*dp,right,padTop-6*dp);
        if(!engine.versus&&!engine.event&&left>74*dp)skill.set(6*dp,padBottom-60*dp,left-6*dp,padBottom);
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
    private void performer(Canvas c,Bitmap sprite,float cx,float cy,float span,int t,int tint,boolean rival){
        // Pivot the whole portrait at the feet. No independent neck scaling.
        int age=t-engine.last[lastHitLane];
        float impact=motion&&age>=0&&age<280?1-age/280f:0;
        float idle=motion?(float)Math.sin(t*.0033+(rival?Math.PI:0)):0;
        float r=span*.42f;
        ink.setStyle(Paint.Style.FILL);ink.setColor(0x8c181837);c.drawCircle(cx,cy,r,ink);
        ink.setColor(0x45000000|(tint&0xffffff));c.drawCircle(cx,cy,r*(.84f+.15f*impact),ink);
        c.save();c.translate(cx,cy);
        if(motion)c.rotate((rival?-1:1)*(t%16000)*.0225f);
        ink.setStyle(Paint.Style.STROKE);ink.setStrokeWidth(Math.max(dp,span*.014f));ink.setColor(tint);
        box.set(-r,-r,r,r);
        for(int i=0;i<4;i++)c.drawArc(box,12+90*i,60,false,ink);
        ink.setStyle(Paint.Style.FILL);
        for(int i=0;i<12;i++){
            float radius=r*(1.05f+.05f*idle+.06f*impact);
            float size=span*(i%3==0?.035f:.014f);
            c.save();c.translate(orbitX[i]*radius,orbitY[i]*radius);c.scale(size,size);c.drawPath(diamond,ink);c.restore();
        }
        c.restore();
        float tilt=(lastHitLane==0?-1:lastHitLane==3?1:0)*(rival?-1:1)*impact*6;
        c.save();c.rotate(tilt,cx,cy+r);c.translate(0,-span*(idle*.014f+impact*.053f));
        box.set(cx-r,cy-r,cx+r,cy+r);ink.setColor(Color.WHITE);c.drawBitmap(sprite,null,box,ink);c.restore();
    }
    // Fit both squads above the board. Only network snapshots replace the score array.
    private void ensemble(Canvas c,float y){
        int size=teamPoints.length/2;
        if(size<1||size>5||localSlot<0)return;
        float gap=6*dp,slot=(right-left-gap)/(2*size);
        for(int side=0;side<2;side++)for(int j=0;j<size;j++){
            int seat=((localSlot/size+side)%2)*size+j;
            boolean mine=seat==localSlot;
            int value=mine?engine.points():teamPoints[seat];
            float x=left+slot*(side*size+j)+side*gap;
            int tint=mine?0xff82ffec:side==0?0xffffa5c7:0xff9bd9ff;
            card(c,x+dp,y,slot-2*dp,18*dp,mine?0xff235467:0xe01a1b3b,4);
            text(c,mine?"TÚ":SEATS[seat],x+slot*.5f,y+12*dp,10,tint,slot-4*dp);
            card(c,x+dp,y+15*dp,(slot-2*dp)*Math.min(1f,value/13000f),3*dp,tint,2);
        }
    }
    private void drawStage(Canvas c,int t){
        float w=getWidth(),h=getHeight(),center=w*.5f;
        ink.setColor(Color.WHITE);c.drawBitmap(sky,null,skyBounds,ink);
        c.drawColor(0x65110926);
        if(shownScore!=engine.units){shownScore=engine.units;points=Integer.toString(engine.points());}
        if(shownCombo!=engine.combo){shownCombo=engine.combo;combo=Integer.toString(engine.combo);}
        for(int i=0;i<4;i++)if(engine.last[i]>engine.last[lastHitLane])lastHitLane=i;
        boolean teams=teamPoints.length>0&&h>=340*dp;
        float header=top-(teams?22*dp:0);
        card(c,left,0,right-left,top-5*dp,0x99141130,8);
        float art=sideStage?Math.min(left-12*dp,h*.44f):Math.min(header-6*dp,w*.25f);
        float cy=sideStage?(h-54*dp)*.5f:header*.5f;
        performer(c,artist,sideStage?left*.5f:art*.5f+3*dp,cy,art,t,0xff85f6e6,false);
        if(sideStage&&rivalArt!=null)performer(c,rivalArt,w-left*.5f,cy,art,t,0xffff91bb,true);
        float start=sideStage?left:art+8*dp,end=sideStage?right:pause.left-5*dp;
        float info=(start+end)*.5f,space=Math.max(1,end-start);
        int previous=nextOpponent;
        while(hasOpponent()&&nextOpponent<opponent.length&&opponent[nextOpponent].end()<=t)nextOpponent++;
        if(previous!=nextOpponent)rival=opponentName+" · "+opponentScore[nextOpponent-1]+" pts";
        boolean compact=header<76*dp;
        text(c,compact&&(hasOpponent()||engine.versus)?rival:title,info,17*dp,13,0xffc6c9ee,space);
        float baseline=compact?43*dp:header*.57f;
        text(c,points,start+space*.25f,baseline,24,Color.WHITE,space*.46f);
        text(c,combo,start+space*.65f,baseline,22,0xff86faef,space*.24f);
        text(c,"COMBO",start+space*.885f,baseline-2*dp,9,0xff86faef,space*.21f);
        if(!compact)text(c,(engine.versus||hasOpponent())?rival:engine.event?"SYNTH WARS":"SOLITARIO",info,header-12*dp,11,0xffffb4d3,space);
        if(teams)ensemble(c,header-2*dp);
        else if(!engine.versus){
            int score=engine.points();
            float step=Math.min(space/7,25*dp);
            for(int i=0;i<5;i++)card(c,info+(i-2.42f)*step,top-9*dp,step*.84f,2*dp,
                score>=STARS[i]?0xffffd690:0xff534666,1);
        }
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
                float releaseY=hit-(n.end()-t)*speed;
                card(c,x-size*.145f,releaseY,size*.29f,y-releaseY,0xb0000000|(color[n.lane]&0xffffff),8);
                card(c,x-2*dp,releaseY,4*dp,y-releaseY,0x85ffffff,2);
                // Give simultaneous releases a crisp common edge.
                card(c,x-size*.19f,releaseY-2*dp,size*.38f,4*dp,0xffecffff,2);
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
                else if(motion)for(int j=0;j<7;j++){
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
        int a=e.getActionMasked();
        if(a==MotionEvent.ACTION_CANCEL){
            fingers.clear();engine.setBoost(false);
            int t=time();for(int j=0;j<4;j++)engine.release(j,t);
            return true;
        }
        if(a==MotionEvent.ACTION_MOVE||e.getPointerCount()==0)return true;
        int i=e.getActionIndex(),id=e.getPointerId(i);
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
        }
        return true;
    }
}
