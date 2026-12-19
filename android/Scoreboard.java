package io.github.rpmods.beat.player;

import org.json.*;
import static io.github.rpmods.beat.player.Charts.Note;

final class Scoreboard {
    private static String trace(JSONObject room,String code,int slot,Note[] route,long elapsed){
        JSONObject row=Spark.at(room.opt("scores"),slot);
        String human=row==null?"":row.optString("trace");
        if(human.length()>route.length||!human.matches("[-pgom]*"))human="";
        boolean vacant=Spark.at(room.opt("slots"),slot)==null;
        String departure=Spark.seat(room.opt("departures"),slot);
        boolean bot=vacant&&room.optJSONObject("meta").optBoolean("publicMatch");
        if(!bot&&!departure.matches("[0-9]+"))return human;
        long limit=bot?-1:Long.parseLong(departure)-room.optLong("start")-7000;
        int seed=Charts.hash(code+":"+slot);
        StringBuilder result=new StringBuilder();
        for(int i=0;i<route.length&&route[i].end()<=elapsed;i++){
            seed=seed*1664525+1013904223;
            double p=(seed&0xffffffffL)/4294967296.0;
            result.append(route[i].end()<=limit?(i<human.length()&&human.charAt(i)!='-'?human.charAt(i):'m'):
                p<.58?'p':p<.83?'g':p<.94?'o':'m');
        }
        return result.toString();
    }
    static int[] totals(JSONObject room,String code,Note[][] routes,long elapsed){
        int count=0;
        for(Note[] row:routes)for(Note n:row)count=Math.max(count,n.index+1);
        int size=routes.length;
        int[] width=new int[count],points=new int[2];
        for(Note[] row:routes)for(Note n:row)width[n.index]++;
        for(int side=0;side<2;side++){
            double[] sum=new double[count];int[] hits=new int[count],minimum=new int[count];
            java.util.Arrays.fill(minimum,10);
            for(int j=0;j<size;j++){
                Note[] row=routes[j];String trace=trace(room,code,side*size+j,row,elapsed);
                for(int k=0;k<trace.length();k++){
                    int i=row[k].index,v=BeatEngine.weight(trace.charAt(k));
                    sum[i]+=v/10.0;hits[i]++;minimum[i]=Math.min(minimum[i],v);
                }
            }
            double base=0,bonus=0,shared=0;
            for(int i=0;i<count;i++){
                base+=sum[i]/Math.max(1,width[i]);
                if(size>=3&&width[i]>1){
                    shared+=width[i]/(double)size;
                    if(hits[i]==width[i])bonus+=minimum[i]/10.0*width[i]/size;
                }
            }
            points[side]=(int)(Math.round(13000*base/Math.max(1,count))+Math.round(1500*bonus/(shared==0?1:shared)));
        }
        return points;
    }
    static String summary(JSONObject room,String code,Note[][] routes,int slot,long elapsed){
        JSONObject meta=room.optJSONObject("meta");
        if(meta==null)return "Sala cerrada";
        if("free".equals(meta.optString("format"))){
            int best=0,own=0;
            for(int i=0;i<meta.optInt("size")*2;i++){
                String t=trace(room,code,i,routes[0],elapsed);int total=0;
                for(int k=0;k<t.length();k++)total+=BeatEngine.weight(t.charAt(k));
                if(slot==i)own=total;else best=Math.max(best,total);
            }
            return "Tú   "+BeatEngine.score(own,routes[0].length)+"   •   Rival   "+BeatEngine.score(best,routes[0].length);
        }
        int[] score=totals(room,code,routes,elapsed);int side=slot/routes.length;
        return "Equipo   "+score[side]+"   •   Rival   "+score[1-side];
    }
}
