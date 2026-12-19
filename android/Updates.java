package io.github.rpmods.beat.mobile;

import java.io.*;
import java.net.URL;
import java.util.regex.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class Updates {
    private static final String API = "https://api.github.com/repos/RPmods/RPmodsBeat/releases?per_page=20";
    private static final Pattern APK = Pattern.compile("RPmodsBeat-Android-([1-9][0-9]{0,8})\\.apk");
    final int code;
    final String page;
    private Updates(int code, String tag) {
        this.code = code;
        this.page = "https://github.com/RPmods/RPmodsBeat/releases/tag/" + tag;
    }
    static Updates latest(JSONArray releases) throws JSONException {
        Updates best = null;
        for (int i = 0; i < releases.length(); i++) {
            JSONObject release = releases.getJSONObject(i);
            if (release.optBoolean("draft") || release.optBoolean("prerelease")) continue;
            String tag = release.optString("tag_name");
            if (!tag.matches("[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}")) continue;
            JSONArray assets = release.getJSONArray("assets");
            for (int j = 0; j < assets.length(); j++) {
                JSONObject asset = assets.getJSONObject(j);
                Matcher m = APK.matcher(asset.optString("name"));
                if (!m.matches() || !"uploaded".equals(asset.optString("state")) || asset.optLong("size") <= 0) continue;
                int code = Integer.parseInt(m.group(1));
                if (best == null || code > best.code) best = new Updates(code, tag);
            }
        }
        return best;
    }

    static Updates check() throws IOException, JSONException {
        // The OS may still be connecting when the app starts. Retry transport failures once.
        try { return request(); }
        catch (IOException first) {
            if (String.valueOf(first.getMessage()).startsWith("HTTP ")) throw first;
            try { Thread.sleep(1500); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); throw first; }
            return request();
        }
    }

    private static Updates request() throws IOException, JSONException {
        HttpsURLConnection c = (HttpsURLConnection)new URL(API).openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(7000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent", "RPmodsBeat-Mobile");
        c.setRequestProperty("Accept", "application/vnd.github+json");
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            try (Reader reader = new InputStreamReader(c.getInputStream(), "UTF-8")) {
                StringBuilder body = new StringBuilder();
                char[] buffer = new char[4096];
                for (int n; (n = reader.read(buffer)) != -1;) {
                    if (body.length() + n > 1048576) throw new IOException("Response too long");
                    body.append(buffer, 0, n);
                }
                return latest(new JSONArray(body.toString()));
            }
        } finally { c.disconnect(); }
    }
}
