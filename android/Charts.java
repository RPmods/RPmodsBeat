package io.github.rpmods.beat.player;

import java.util.*;
import org.json.*;

/** Mirror Spark's room-keyed lane permutation and team-sync-v2 relay groups. */
final class Charts {
    static final class Note {
        final int time, lane, hold, index;
        Note(int time,int lane,int hold,int index) {
            this.time=time; this.lane=lane; this.hold=hold; this.index=index;
        }
        int end() { return time+hold; }
    }
    static int hash(String id) {
        int h=0x811c9dc5;
        for(int i=0;i<id.length();i++) h=(h^id.charAt(i))*16777619;
        return h;
    }
    static double random(String seed) {
        int h=hash(seed);
        h=(h^(h>>>16))*0x7feb352d;
        h=(h^(h>>>15))*0x846ca68b;
        return ((h^(h>>>16))&0xffffffffL)/4294967296.0;
    }
    static int[] lanes(String room) {
        int[] a={0,1,2,3};
        if(room.isEmpty()) return a;
        int seed=hash(room);
        for(int i=3;i>0;i--){
            seed=seed*1664525+1013904223;
            int j=(int)((seed&0xffffffffL)%(i+1)),temp=a[i];a[i]=a[j];a[j]=temp;
        }
        return Arrays.equals(a,new int[]{0,1,2,3})?new int[]{1,2,3,0}:a;
    }
    static JSONArray section(JSONArray sections,int time) throws JSONException {
        for(int i=0;i<sections.length();i++){
            JSONArray s=sections.getJSONArray(i);
            if(time>=s.getInt(0)&&time<s.getInt(1))return s;
        }
        return null;
    }
    static Note[][] routes(JSONObject song,String diff,int size,String room) throws JSONException {
        JSONObject map=song.getJSONObject("maps").getJSONObject(diff);
        JSONArray raw=map.getJSONArray("notes"),sections=map.getJSONArray("sections");
        int[] order=lanes(diff.equals("hard")||diff.equals("expert")?room:"");
        Note[] base=new Note[raw.length()];
        for(int i=0;i<base.length;i++){
            JSONArray row=raw.getJSONArray(i);
            base[i]=new Note(row.getInt(0),order[row.getInt(1)],row.getInt(2),i);
        }
        if(size==1)return new Note[][]{base};
        if(size<2||size>5)throw new IllegalArgumentException("Equipo inválido");
        Note[][] result=new Note[size][];
        if(size==2){
            for(int i=0;i<2;i++){
                JSONArray ids=map.getJSONArray("pairs").getJSONArray(i);
                result[i]=new Note[ids.length()];
                for(int j=0;j<ids.length();j++)result[i][j]=base[ids.getInt(j)];
            }
            return result;
        }
        List<List<Note>> rows=new ArrayList<>();
        for(int i=0;i<size;i++)rows.add(new ArrayList<>());
        int[] pattern={1,2,1,3,2,size,1,2,3,size};
        for(int first=0,g=0;first<base.length;g++){
            JSONArray s=section(sections,base[first].time);
            String mode=s==null?"auto":s.getString(2);
            int end=first+1;
            while(end<base.length){
                int t=base[end].time,prev=base[end-1].time;
                // Compare seconds as in the JS client (including floating point boundaries).
                if(t!=prev&&(section(sections,t)!=s||mode.equals("auto")&&
                    (t/1000.0-prev/1000.0>1.25||t/1000.0-base[first].time/1000.0>=5.2||end-first>=13)))break;
                end++;
            }
            String seed=room+"|"+g;
            int width=mode.equals("all")?size:mode.equals("relay")?1:mode.equals("duo")?2:mode.equals("trio")?3:
                sections.length()==0?pattern[g%10]:2+(int)(random(seed+"|width")*Math.min(2,size-2));
            int shift=(int)(random(seed)*size);
            Integer[] slots=new Integer[size];
            for(int i=0;i<size;i++)slots[i]=(i+shift)%size;
            Arrays.sort(slots,(a,b)->Integer.compare(rows.get(a).size(),rows.get(b).size()));
            if(mode.equals("relay"))slots[0]=Math.floorMod(s.getInt(3)-1,size);
            for(int i=0;i<width;i++)for(int j=first;j<end;j++)rows.get(slots[i]).add(base[j]);
            first=end;
        }
        for(int i=0;i<size;i++)result[i]=rows.get(i).toArray(new Note[0]);
        return result;
    }
}
