package io.github.rpmods.beat.player;

import org.json.*;

public final class UpdateCheckTest {
    static JSONObject release(String tag, String file) throws JSONException {
        JSONObject apk = new JSONObject().put("name",file).put("size",65000000).put("state","uploaded");
        return new JSONObject().put("tag_name",tag).put("assets",new JSONArray().put(apk));
    }
    public static void main(String[] args) throws JSONException {
        JSONArray releases = new JSONArray()
            .put(release("../other", "RPmodsBeat-Android-100.apk"))
            .put(release("snapshot", "RPmodsBeat-Android-50.apk").put("prerelease",true))
            .put(release("draft", "RPmodsBeat-Android-20.apk").put("draft",true))
            .put(release("web", "RPmodsBeat-preview.apk"));
        if (Updates.latest(releases) != null) throw new AssertionError("Unpublished APK");
        releases.put(release("mobile-10","RPmodsBeat-Android-10.apk"));
        releases.put(release("mobile-9","RPmodsBeat-Android-9.apk"));
        Updates next = Updates.latest(releases);
        if (next.code != 10 || !next.page.equals("https://github.com/RPmods/RPmodsBeat/releases/tag/mobile-10"))
            throw new AssertionError("Incorrect update");
        System.out.println("PASS stable APK selection and official release link");
    }
}
