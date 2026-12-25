package io.github.rpmods.beat.player;

import java.util.Arrays;
import static io.github.rpmods.beat.player.Charts.Note;

/** All input and animation use the audio clock in milliseconds. */
final class BeatEngine {
    final Note[] notes;
    final char[] trace;
    private int upper,previousTime,nextRelease;
    private String sentView;
    final int[] window;
    final int[] held={-1,-1,-1,-1},last={-9999,-9999,-9999,-9999};
    final char[] flash=new char[4];
    final boolean versus,event;
    final int[] echoAt=new int[3],echoLane=new int[3];
    int echoCount,echoSource=-1;
    int first,combo,streak,best,units,judged,gold=-9999,perfect,misses,feedback=-9999,prev;
    String message="";
    boolean boost,used,unlocked;
    float energy;

    BeatEngine(Note[] notes,String difficulty,boolean online){
        this(notes,difficulty,online,false);
    }
    BeatEngine(Note[] notes,String difficulty,boolean online,boolean localEvent){
        this.notes=notes;versus=online;event=localEvent;
        trace=new char[notes.length];Arrays.fill(trace,'-');
        window=difficulty.equals("easy")?new int[]{65,115,175,210}:difficulty.equals("normal")?
            new int[]{45,85,135,180}:new int[]{30,60,105,150};
    }
    static int weight(char g){return g=='p'?10:g=='g'?8:g=='o'?5:0;}
    static int score(int units,int count){return Math.round(1300f*units/Math.max(1,count));}
    int points(){return score(units,notes.length);}
    int accuracy(){return Math.round(1000f*units/Math.max(1,judged));}
    /** One read-only pass after the song ends. Buckets use chart time, not input order. */
    static final class Recap {
        final int[] grades=new int[4],notes=new int[32],units=new int[32];
        final int stars;
        Recap(BeatEngine game,int duration){
            int count=0;
            for(int minimum:new int[]{2600,5200,7800,10400,11700})if(game.points()>=minimum)count++;
            stars=count;
            for(int i=0;i<game.trace.length;i++){
                char grade=game.trace[i];if(grade=='-')continue;
                int k=(int)Math.min(31,Math.max(0,(long)game.notes[i].time*32/Math.max(1,duration)));
                notes[k]++;units[k]+=weight(grade);
                grades[grade=='p'?0:grade=='g'?1:grade=='o'?2:3]++;
            }
        }
    }
    void setBoost(boolean on){boost=on&&!versus&&!event&&unlocked&&energy>0;}
    void charge(float v){if(!versus&&!event&&!boost){energy=Math.min(100f,energy+v);if(energy>=100)unlocked=true;}}
    void mark(int i,char g,int t,boolean assisted){
        if(trace[i]!='-')return;
        int lane=notes[i].lane;
        upper=Math.max(upper,i+1);sentView=null;
        trace[i]=g;units+=weight(g);judged++;last[lane]=feedback=t;flash[lane]=g;
        if(held[lane]==i)held[lane]=-1;
        if(echoSource==i)echoCount=0;
        if(g=='m'){combo=0;misses++;}else{best=Math.max(best,++combo);}
        if(g=='p')perfect++;
        streak=g=='p'&&!assisted?streak+1:0;
        message=assisted?"SURGE":g=='p'?"PERFECT":g=='g'?"GREAT":g=='o'?"GOOD":"MISS";
        if(!assisted)charge(g=='p'?2.5f:g=='g'?1.6f:g=='o'?.8f:0);
        if(streak>0&&streak%10==0){gold=t;charge(15);}
        while(first<trace.length&&trace[first]!='-')first++;
    }
    void advance(int t){
        if(boost){
            energy=Math.max(0,energy-Math.max(0,t-prev)*.02f);
            if(energy==0){boost=false;unlocked=false;}
        }
        prev=t;
        for(int i=first;i<notes.length&&notes[i].time<=t;i++){
            Note n=notes[i];if(trace[i]!='-')continue;
            if(held[n.lane]==i){
                if(t>=n.end())mark(i,flash[n.lane],t,false);
            }else if(boost&&t-n.time<=window[3]){
                used=true;
                if(n.hold==0)mark(i,'p',t,true);
                else {held[n.lane]=i;flash[n.lane]='p';}
            }else if(t>n.time+window[3])mark(i,'m',t,false);
        }
    }
    void tap(int lane,int t){
        advance(t);
        if(held[lane]>=0)return;
        for(int i=first;i<notes.length&&notes[i].time<=t+window[3];i++){
            Note n=notes[i];if(trace[i]!='-'||n.lane!=lane)continue;
            int a=Math.abs(t-n.time);
            char grade=a<=window[0]?'p':a<=window[1]?'g':a<=window[2]?'o':'m';
            if(n.hold<=0||grade=='m')mark(i,grade,t,false);
            else {
                last[lane]=t;flash[lane]=grade;held[lane]=i;echoSource=i;
                echoCount=event?0:n.hold>=2350?3:n.hold>=1480?2:n.hold>=850?1:0;
                for(int j=0;j<echoCount;j++){
                    int d=(Math.round(n.time/100f)+j)%3;
                    echoLane[j]=d>=lane?d+1:d;
                    echoAt[j]=n.time+(echoCount==1?Math.round(n.hold*.63f):600+j*(n.hold-860)/(echoCount-1));
                }
            }
            return;
        }
        for(int i=0;i<echoCount;i++)if(echoLane[i]==lane&&Math.abs(t-echoAt[i])<=130){
            echoAt[i]=-9999;charge(5);message="ECO";last[lane]=feedback=t;flash[lane]='g';return;
        }
    }
    void release(int lane,int t){
        int i=held[lane];if(i>=0)mark(i,t>=notes[i].end()-75?flash[lane]:'m',t,false);
    }
    String snapshot(int t){
        // Early misses on long holds cannot be submitted until their release window.
        if(sentView!=null&&t>=previousTime&&t<nextRelease)return sentView;
        previousTime=t;nextRelease=Integer.MAX_VALUE;
        int end=0;
        char[] masked=null;
        for(int i=0;i<upper;i++)if(trace[i]!='-'){
            int at=notes[i].end()-250;
            if(at<=t)end=i+1;
            else{
                if(masked==null)masked=Arrays.copyOf(trace,upper);
                masked[i]='-';nextRelease=Math.min(nextRelease,at);
            }
        }
        return sentView=new String(masked==null?trace:masked,0,end);
    }
    // Event tiers are shared with the web client; compare integer weights, not rounded display precision.
    int synthTier(int rival){
        if(!event||used||judged!=notes.length||notes.length==0||units<=0)return 0;
        if((notes.length-misses)*10<notes.length)return 0;
        int sections=0;
        for(int i=0;i<notes.length;i++)if(trace[i]!='m'&&trace[i]!='-')sections|=1<<((i*3)/notes.length);
        if(Integer.bitCount(sections)<2)return 0;
        return rival<0||rival>10000||accuracy()==rival?0:accuracy()>rival?100:50;
    }
    static int[] synthAward(int tier){
        if(tier!=50&&tier!=100)return new int[]{0,0};
        return new int[]{tier,tier==100?10:0};
    }
    void finish(int t){
        for(int i=first;i<notes.length;i++)if(trace[i]=='-')mark(i,'m',t,false);
    }
}
