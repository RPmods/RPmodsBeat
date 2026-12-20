package io.github.rpmods.beat.player;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Arrays;
import org.json.JSONObject;
import static io.github.rpmods.beat.player.Charts.Note;

public final class EventRewardTest {
    static void expect(boolean result,String message){if(!result)throw new AssertionError(message);}
    public static void main(String[] args)throws Exception{
        JSONObject catalog=new JSONObject(new String(Files.readAllBytes(Paths.get(args[0])),"UTF-8"));
        expect(catalog.getJSONArray("songs").length()==5,"Online catalogue must remain unchanged");
        JSONObject event=catalog.getJSONObject("soloEvent");
        expect(event.getBoolean("soloOnly"),"Local event");
        for(String route:new String[]{"David","Gary"}){
            Note[] notes=Charts.routes(event.getJSONObject("variants").getJSONObject(route),"expert",1,"")[0];
            expect(notes.length==(route.equals("David")?843:823),"Route note count "+route);
            BeatEngine game=new BeatEngine(notes,"expert",false,true);
            int[] release={-1,-1,-1,-1};
            for(Note n:notes){
                for(int lane=0;lane<4;lane++)if(release[lane]>=0&&release[lane]<=n.time){
                    game.release(lane,release[lane]);release[lane]=-1;
                }
                game.tap(n.lane,n.time);
                if(n.hold>0)release[n.lane]=n.end();
            }
            for(int lane=0;lane<4;lane++)if(release[lane]>=0)game.release(lane,release[lane]);
            game.finish(event.getInt("durationMs"));game.setBoost(true);
            expect(game.points()==13000&&game.perfect==notes.length&&game.synthTier(8450)==100&&!game.boost,"Perfect local route "+route);
        }
        Note[] notes=new Note[100];
        for(int i=0;i<notes.length;i++)notes[i]=new Note(i*1000,i%4,0,i);
        for(int hits:new int[]{0,84,85,100}){
            BeatEngine game=new BeatEngine(notes,"expert",false,true);
            for(int i=0;i<hits;i++)game.tap(notes[i].lane,notes[i].time);
            expect(hits==100||game.synthTier(8450)==0,"No incomplete result");
            game.finish(100000);
            expect(game.synthTier(game.accuracy())==0,"Draw");
            expect(game.synthTier(8450)==(hits==0?0:hits>=85?100:50),"Tier "+hits);
        }
        expect(Arrays.equals(BeatEngine.synthAward(0,50),new int[]{50,0}),"Loss");
        expect(Arrays.equals(BeatEngine.synthAward(50,100),new int[]{50,10}),"Upgrade");
        expect(Arrays.equals(BeatEngine.synthAward(100,100),new int[]{0,0}),"No duplication");
        expect(Arrays.equals(BeatEngine.synthAward(0,100),new int[]{100,10}),"First win");
        System.out.println("PASS Android Synth Wars maps and reward tiers");
    }
}
