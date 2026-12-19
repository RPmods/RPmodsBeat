package io.github.rpmods.beat.mobile;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.*;
import java.util.*;
import java.util.regex.*;

/** Retain the same HTTPS origin for the lobby and both nested Versus frames. */
final class GameAssets {
    static final String HOME = "https://rpmods.github.io/RPmodsBeat/";
    private static final String BASE = "/RPmodsBeat/";
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d+)-(\\d*)");
    private final AssetManager assets;
    GameAssets(AssetManager assets) { this.assets = assets; }

    static boolean allowed(Uri uri) {
        String path = uri.getPath();
        return "https".equals(uri.getScheme()) && "rpmods.github.io".equals(uri.getAuthority())
            && path != null && path.startsWith(BASE) && !path.contains("..")
            && path.indexOf('\\') < 0 && path.indexOf(0) < 0;
    }

    private static String type(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        return null;
    }

    WebResourceResponse intercept(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!"GET".equals(request.getMethod()) || !allowed(uri)) return null;
        String path = uri.getPath().substring(BASE.length());
        if (path.isEmpty()) path = "index.html";
        String mime = type(path);
        if (mime == null || (path.endsWith("-hd.webp") && !path.endsWith("/base-hd.webp"))) return null;
        try {
            if (mime.equals("audio/mpeg")) return audio("game/" + path, request.getRequestHeaders());
            InputStream stream = assets.open("game/" + path, AssetManager.ACCESS_STREAMING);
            String charset = mime.startsWith("image/") ? null : "UTF-8";
            return new WebResourceResponse(mime, charset, 200, "OK",
                Collections.singletonMap("Cache-Control", "no-store"), stream);
        } catch (IOException missing) {
            return null;
        }
    }

    // Media players can seek before playback. Serve ranges without buffering a second song in RAM.
    private WebResourceResponse audio(String path, Map<String,String> request) throws IOException {
        String range = null;
        for (Map.Entry<String,String> h : request.entrySet())
            if ("Range".equalsIgnoreCase(h.getKey())) range = h.getValue();
        int length;
        try (android.content.res.AssetFileDescriptor fd = assets.openFd(path)) {
            length = (int) fd.getLength();
        }
        int start = 0, end = length - 1;
        Map<String,String> headers = new HashMap<>();
        headers.put("Accept-Ranges", "bytes");
        if (range != null) {
            Matcher match = RANGE.matcher(range);
            if (!match.matches()) return null;
            try {
                start = Integer.parseInt(match.group(1));
                if (!match.group(2).isEmpty()) end = Math.min(end, Integer.parseInt(match.group(2)));
            } catch (NumberFormatException invalid) { return null; }
            if (start > end) return null;
            headers.put("Content-Range", "bytes " + start + "-" + end + "/" + length);
        }
        int count = end - start + 1;
        headers.put("Content-Length", Integer.toString(count));
        InputStream in = assets.open(path, AssetManager.ACCESS_RANDOM);
        if (in.skip(start) != start) { in.close(); return null; }
        InputStream data = new FilterInputStream(in) {
            private int remaining = count;
            @Override public int read() throws IOException {
                if (remaining == 0) return -1;
                int n = super.read();
                if (n >= 0) remaining--;
                return n;
            }
            @Override public int read(byte[] b, int off, int len) throws IOException {
                if (remaining == 0) return -1;
                int n = super.read(b, off, Math.min(remaining, len));
                if (n > 0) remaining -= n;
                return n;
            }
        };
        return new WebResourceResponse("audio/mpeg", null, range == null ? 200 : 206,
            range == null ? "OK" : "Partial Content", headers, data);
    }
}
