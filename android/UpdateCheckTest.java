package io.github.rpmods.beat.player;

import android.content.pm.Signature;
import java.io.*;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

public final class UpdateCheckTest {
    static final String NAME="RPmodsBeat-Android-10.apk";
    static JSONObject release(String tag, String file) throws JSONException {
        JSONObject apk = new JSONObject().put("name",file).put("size",65000000).put("state","uploaded");
        return new JSONObject().put("tag_name",tag).put("assets",new JSONArray().put(apk));
    }
    interface Attempt {void run()throws Exception;}
    static void expect(boolean result,String message){if(!result)throw new AssertionError(message);}
    static void reject(Attempt tryIt,String name)throws Exception{
        try{tryIt.run();}catch(IOException expected){return;}
        throw new AssertionError("Accepted invalid "+name);
    }
    public static void main(String[] args) throws Exception {
        JSONArray releases = new JSONArray()
            .put(release("../other", "RPmodsBeat-Android-100.apk"))
            .put(release("snapshot", "RPmodsBeat-Android-50.apk").put("prerelease",true))
            .put(release("draft", "RPmodsBeat-Android-20.apk").put("draft",true))
            .put(release("web", "RPmodsBeat-preview.apk"));
        expect(Updates.latest(releases)==null,"Unpublished APK");
        expect(Updates.latest(new JSONArray().put(release("unsigned-metadata",NAME)))==null,"Missing digest and sidecar");
        JSONObject correct=release("mobile-10",NAME);
        String hash=Updates.hex(MessageDigest.getInstance("SHA-256").digest(new byte[]{1,2,3,4}));
        correct.getJSONArray("assets").getJSONObject(0).put("digest","sha256:"+hash)
            .put("browser_download_url","https://example.invalid/fake.apk");
        releases.put(correct);
        releases.put(release("mobile-9","RPmodsBeat-Android-9.apk"));
        JSONObject tooBig=release("oversize","RPmodsBeat-Android-99.apk");
        tooBig.getJSONArray("assets").getJSONObject(0).put("size",Updates.MAX_APK+1);
        releases.put(tooBig);
        JSONObject invalidDigest=release("bad","RPmodsBeat-Android-98.apk");
        invalidDigest.getJSONArray("assets").getJSONObject(0).put("digest","sha256:invalid");
        releases.put(invalidDigest);
        Updates next = Updates.latest(releases);
        expect(next.code==10&&next.page.equals("https://github.com/RPmods/RPmodsBeat/releases/tag/mobile-10"),"Incorrect update");
        expect(next.download.equals("https://github.com/RPmods/RPmodsBeat/releases/download/mobile-10/"+NAME)&&hash.equals(next.digest),"Untrusted API URL used");
        JSONObject older=release("older",NAME);
        older.getJSONArray("assets").put(new JSONObject().put("name",NAME+".sha256").put("state","uploaded").put("size",96));
        Updates side=Updates.latest(new JSONArray().put(older));
        expect(side.checksum.equals(side.download+".sha256")&&side.digest==null,"Sidecar discovery");
        expect(Updates.trusted(new URL(next.download)),"Official release URL");
        expect(Updates.trusted(new URL("https://release-assets.githubusercontent.com/path?token=value")),"GitHub asset redirect");
        expect(!Updates.trusted(new URL("http://github.com/RPmods/RPmodsBeat/releases/download/mobile-10/"+NAME)),"Cleartext");
        expect(!Updates.trusted(new URL("https://github.com.example.invalid/RPmods/RPmodsBeat/releases/download/mobile-10/"+NAME)),"Lookalike host");
        expect(!Updates.trusted(new URL("https://github.com/other/releases/download/mobile-10/"+NAME)),"Other repository");
        expect(!Updates.trusted(new URL("https://github.com/RPmods/RPmodsBeat/releases/download/mobile-10/../../"+NAME)),"Traversal");
        expect(!Updates.trusted(new URL("https://user@release-assets.githubusercontent.com/path")),"Credential URL");
        expect(hash.equals(Updates.checksumDigest(hash+"  "+NAME+"\n",NAME)),"Valid sidecar");
        reject(()->Updates.checksumDigest(hash+"  other.apk",NAME),"wrong checksum filename");
        byte[] bytes={1,2,3,4};
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        final int[] progress={0};
        Updates.verifyCopy(new ByteArrayInputStream(bytes),out,4,hash,new AtomicBoolean(),(a,b)->progress[0]=(int)(100*a/b));
        expect(Arrays.equals(out.toByteArray(),bytes)&&progress[0]==100,"Download bytes and progress");
        reject(()->Updates.verifyCopy(new ByteArrayInputStream(bytes),new ByteArrayOutputStream(),5,hash,new AtomicBoolean(),(a,b)->{}),"truncated payload");
        reject(()->Updates.verifyCopy(new ByteArrayInputStream(bytes),new ByteArrayOutputStream(),3,hash,new AtomicBoolean(),(a,b)->{}),"oversized payload");
        reject(()->Updates.verifyCopy(new ByteArrayInputStream(new byte[]{4,3,2,1}),new ByteArrayOutputStream(),4,hash,new AtomicBoolean(),(a,b)->{}),"modified payload");
        reject(()->Updates.verifyCopy(new ByteArrayInputStream(bytes),new ByteArrayOutputStream(),4,hash,new AtomicBoolean(true),(a,b)->{}),"cancelled payload");
        String pkg="io.github.rpmods.beat.player";
        expect(ApkUpdate.validIdentity(pkg,4,pkg,5,5),"Correct APK identity");
        expect(!ApkUpdate.validIdentity(pkg,5,pkg,5,5),"Non-new version");
        expect(!ApkUpdate.validIdentity(pkg,6,pkg,5,5),"Downgrade");
        expect(!ApkUpdate.validIdentity(pkg,4,"com.other.app",5,5),"Foreign package");
        expect(!ApkUpdate.validIdentity(pkg,4,pkg,6,5),"Unexpected version");
        Signature a=new Signature(new byte[]{1}),b=new Signature(new byte[]{2});
        expect(ApkUpdate.sameSigners(new Signature[]{a},new Signature[]{a}),"Original signer");
        expect(ApkUpdate.sameSigners(new Signature[]{a,b},new Signature[]{b,a}),"All signers");
        expect(!ApkUpdate.sameSigners(new Signature[]{a},new Signature[]{b}),"Wrong signing key");
        expect(!ApkUpdate.sameSigners(new Signature[]{a,b},new Signature[]{a}),"Missing signer");
        expect(!ApkUpdate.sameSigners(null,new Signature[]{a}),"Missing signature");
        System.out.println("PASS stable selection, trusted downloads, SHA-256, cancellation, package/version and signer checks");
    }
}
