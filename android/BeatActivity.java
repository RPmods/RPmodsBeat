package io.github.rpmods.beat.mobile;

import android.app.*;
import android.content.*;
import android.content.pm.PackageInfo;
import android.graphics.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;

public final class BeatActivity extends Activity {
    private WebView game;
    private FrameLayout root;
    private View home;
    private TextView status;
    private Button update, browse;
    private int installed;
    private Updates available;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundResource(R.drawable.sky);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        home = getLayoutInflater().inflate(R.layout.home, root, false);
        root.addView(home);
        setContentView(root);
        status = findViewById(R.id.status);
        update = findViewById(R.id.update);
        browse = findViewById(R.id.browse);
        browse.setOnClickListener(v -> visitReleases("https://github.com/RPmods/RPmodsBeat/releases"));
        try {
            PackageInfo app = getPackageManager().getPackageInfo(getPackageName(), 0);
            installed = app.versionCode;
            TextView version = findViewById(R.id.build);
            version.setText("MOBILE  /  " + app.versionName + "  ·  " + installed);
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e);
        }
        try (InputStream sky = getAssets().open("game/assets/ui/live/afterlight.webp")) {
            ImageView art = findViewById(R.id.aurora);
            art.setImageBitmap(BitmapFactory.decodeStream(sky));
        } catch (IOException ignored) { /* drawable/sky remains visible */ }
        findViewById(R.id.play).setOnClickListener(v -> play());
        update.setOnClickListener(v -> {
            if (available == null) check();
            else visitReleases(available.page);
        });
        check();
    }

    private void visitReleases(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (ActivityNotFoundException e) { status.setText("Abre GitHub Releases de RPmods/RPmodsBeat en un navegador."); }
    }

    private void check() {
        browse.setVisibility(View.GONE);
        update.setEnabled(false);
        status.setText("Comprobando versiones de Android…");
        new Thread(() -> {
            try {
                Updates next = Updates.check();
                android.util.Log.i("BeatUpdates", next == null ? "No stable Android release" : "Latest: " + next.code);
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    update.setEnabled(true);
                    if (next == null) status.setText("No hay versiones públicas de Android disponibles.");
                    else if (next.code <= installed) status.setText("Ya tienes la versión más reciente.");
                    else {
                        available = next;
                        update.setText("Ver actualización en GitHub");
                        status.setText("Versión " + next.code + " disponible. La instalación requiere tu confirmación.");
                    }
                });
            } catch (Exception e) {
                android.util.Log.w("BeatUpdates", "Release check: " + e.getClass().getSimpleName()
                    + (e instanceof IOException && String.valueOf(e.getMessage()).startsWith("HTTP ") ? " " + e.getMessage() : ""));
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    update.setEnabled(true);
                    browse.setVisibility(View.VISIBLE);
                    update.setText("Volver a comprobar");
                    status.setText("Sin respuesta del verificador. Puedes seguir jugando o revisar las versiones en GitHub.");
                });
            }
        }, "release-check").start();
    }

    private void play() {
        if (game != null) return;
        GameAssets bundle = new GameAssets(getAssets());
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(12,12,31));
        game.setKeepScreenOn(true);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setHorizontalScrollBarEnabled(false);
        game.setVerticalScrollBarEnabled(false);
        WebSettings settings = game.getSettings();
        settings.setUserAgentString(settings.getUserAgentString() + " RPBMobile/" + installed);
        settings.setTextZoom(100);
        settings.setUseWideViewPort(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest r) {
                return bundle.intercept(r);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                return r.isForMainFrame() && !GameAssets.allowed(r.getUrl());
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest r, WebResourceError error) {
                if (r.isForMainFrame() && view == game) recover();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest r, WebResourceResponse error) {
                if (r.isForMainFrame() && view == game) recover();
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == game) recover();
                return true;
            }
        });
        home.setVisibility(View.GONE);
        root.addView(game);
        game.requestFocus();
        game.loadUrl(GameAssets.HOME);
    }
    private void recover() {
        closeGame();
        Toast.makeText(this, "No se pudo abrir el juego. Pulsa Jugar para reintentar.", Toast.LENGTH_LONG).show();
    }
    private void closeGame() {
        if (game == null) return;
        WebView old = game;
        game = null;
        root.removeView(old);
        old.destroy();
        home.setVisibility(View.VISIBLE);
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN);
    }
    @Override protected void onPause() {
        if (game != null) {
            game.evaluateJavascript("if(document.body)window.dispatchEvent(new Event('blur'))",null);
            game.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }
    @Override public void onBackPressed() {
        if (game == null) { super.onBackPressed(); return; }
        game.evaluateJavascript("(()=>{let b=document.getElementById('pauseBtn');if(b&&b.offsetWidth&&!document.querySelector('#pauseOverlay:not(.hidden)')){b.click();return true}return false})()", result -> {
            if (!isFinishing() && game != null && !"true".equals(result)) new AlertDialog.Builder(this)
                .setTitle("¿Volver al inicio de la app?").setMessage("Se cerrará la partida activa.")
                .setNegativeButton("Cancelar", null).setPositiveButton("Volver", (d,i) -> closeGame()).show();
        });
    }
    @Override protected void onDestroy() {
        closeGame();
        super.onDestroy();
    }
}
