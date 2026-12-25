package io.github.rpmods.beat.player;

import java.nio.file.*;
import java.util.*;
import org.json.*;
import static io.github.rpmods.beat.player.Charts.Note;

public final class NativeTest {
    static String read(String file)throws Exception{return new String(Files.readAllBytes(Paths.get(file)),"UTF-8");}
    public static void main(String[] args)throws Exception{
        JSONArray songs=new JSONObject(read(args[0])).getJSONArray("songs"),tests=new JSONArray(read(args[1]));
        Map<String,JSONObject> catalog=new HashMap<>();
        for(int i=0;i<songs.length();i++)catalog.put(songs.getJSONObject(i).getString("id"),songs.getJSONObject(i));
        for(int i=0;i<tests.length();i++){
            JSONArray row=tests.getJSONArray(i);
            Note[][] r=Charts.routes(catalog.get(row.getString(0)),row.getString(1),row.getInt(2),row.getString(3));
            int[] scores=Scoreboard.totals(new JSONObject("{\"meta\":{\"publicMatch\":true}}"),row.getString(3),r,999999);
            if(scores[0]!=row.getInt(5)||scores[1]!=row.getInt(6))throw new AssertionError("Scores "+i+" "+Arrays.toString(scores)+" vs "+row.getInt(5)+","+row.getInt(6));
            for(int j=0;j<r.length;j++){
                JSONArray expected=row.getJSONArray(4).getJSONArray(j);
                if(expected.length()!=r[j].length)throw new AssertionError("Route size "+i+"/"+j);
                for(int k=0;k<r[j].length;k++){
                    JSONArray e=expected.getJSONArray(k);Note n=r[j][k];
                    if(e.getInt(0)!=n.time||e.getInt(1)!=n.lane||e.getInt(2)!=n.hold)throw new AssertionError("Note "+i+"/"+j+"/"+k);
                }
            }
        }
        Note[] notes={new Note(300,1,1500,0),new Note(600,0,0,1),new Note(600,3,0,2)};
        JSONObject a=Spark.obj("trace","ppp","final",true),b=Spark.obj("trace","gpp","final",false);
        JSONObject match=Spark.obj("meta",Spark.obj("size",1),"scores",Spark.obj("0",a,"1",b));
        Note[][] solo={notes};
        if(Scoreboard.result(match,"test",solo,0,2000).confirmed)throw new AssertionError("Premature win");
        b.put("final",true);
        Scoreboard.Result result=Scoreboard.result(match,"test",solo,0,2000);
        if(!result.confirmed||!result.title.equals("¡Victoria!")||result.players[0]!=13000)throw new AssertionError("Final result");
        if(!Scoreboard.result(match,"test",solo,1,2000).title.equals("Derrota"))throw new AssertionError("Opponent");
        b.put("trace","ppp");
        if(!Scoreboard.result(match,"test",solo,0,2000).title.equals("Empate"))throw new AssertionError("Tie");
        Spark.CollectionView vault=new Spark.CollectionView(Spark.obj("coins",98,"tickets",4,
            "gachaHistory",Spark.obj("0",Spark.obj("name","Beat","rarity","rare"))));
        if(vault.count!=1||vault.coins!=98||!vault.names[0].equals("Beat"))throw new AssertionError("Read-only wallet");
        BeatEngine e=new BeatEngine(notes,"expert",true);
        e.tap(1,300);e.tap(3,600);e.tap(0,600);
        if(!"-pp".equals(e.snapshot(610)))throw new AssertionError("Simultaneous notes");
        e.release(1,1750);e.setBoost(true);
        if(e.points()!=13000||e.boost||e.energy!=0)throw new AssertionError("Crossplay scoring");
        e=new BeatEngine(notes,"easy",false);e.tap(1,300);e.release(1,540);e.advance(2000);
        if(e.misses!=3||e.points()!=0)throw new AssertionError("Early release");
        System.out.println("PASS "+tests.length()+" PC/Android room maps, chords and holds");
    }
}
