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
        org.json.JSONArray songs=catalog.getJSONArray("songs");
        expect(songs.length()==8,"Eight songs plus Synth Wars");
        int total=0;
        for(int i=0;i<songs.length();i++){
            JSONObject song=songs.getJSONObject(i);
            if(!song.getJSONObject("maps").has("studio"))continue;
            Note[] local=Charts.routes(song,"studio",1,"")[0];
            Note[] online=Charts.routes(song,"expert",1,"")[0];
            expect(local.length!=online.length,"Do not mix Studio and online charts");
            BeatEngine player=new BeatEngine(local,"expert",false);
            int last=-1,release=-1;
            for(Note n:local){
                if(n.hold>0){
                    if(last==n.time)expect(n.end()==release,"Uneven release");
                    last=n.time;release=n.end();
                }
                player.tap(n.lane,n.time);
            }
            player.advance(song.getInt("durationMs"));
            expect(player.perfect==local.length&&player.points()==13000,"Studio replay "+song.optString("id"));
            BeatEngine.Recap summary=new BeatEngine.Recap(player,song.getInt("durationMs"));
            expect(Arrays.stream(summary.units).sum()==local.length*10&&summary.stars==5,"Perfect recap");
            expect(Arrays.stream(summary.notes).sum()==local.length&&summary.grades[0]==local.length,"Note counts");
            total+=local.length;
        }
        expect(total==2219,"All Studio notes");
        JSONObject event=catalog.getJSONObject("soloEvent");
        expect(event.getBoolean("soloOnly"),"Local event");
        for(String route:new String[]{"David","Gary"}){
            Note[] notes=Charts.routes(event.getJSONObject("variants").getJSONObject(route),"expert",1,"")[0];
            expect(notes.length==(route.equals("David")?976:823),"Route note count "+route);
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
        for(int hits:new int[]{0,1,10,34,35,84,85,100}){
            BeatEngine game=new BeatEngine(notes,"expert",false,true);
            for(int i=0;i<hits;i++)game.tap(notes[i].lane,notes[i].time);
            expect(hits==100||game.synthTier(8450)==0,"No incomplete result");
            game.finish(100000);
            expect(game.synthTier(game.accuracy())==0,"Draw");
            expect(game.synthTier(8450)==(hits<35?0:hits>=85?100:50),"Tier "+hits);
        }
        for(int repeat=0;repeat<2;repeat++){
            expect(Arrays.equals(BeatEngine.synthAward(50),new int[]{50,0}),"Loss");
            expect(Arrays.equals(BeatEngine.synthAward(100),new int[]{100,10}),"Win");
            expect(Arrays.equals(BeatEngine.synthAward(0),new int[]{0,0}),"No award");
        }
        System.out.println("PASS Android Synth Wars maps and reward tiers");
    }
}
