package io.github.rpmods.beat;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.webkit.*;
import android.widget.*;

public final class BeatActivity extends Activity {
    private static final String HOME = "https://rpmods.github.io/RPmodsBeat/";
    private WebView game;
    private FrameLayout root;
    private LinearLayout recovery;
    private boolean failed;

    private boolean allowed(Uri uri) {
        return "https".equals(uri.getScheme()) && "rpmods.github.io".equals(uri.getAuthority())
            && uri.getPath() != null && uri.getPath().startsWith("/RPmodsBeat/");
    }
    private void offline() {
        failed = true;
        game.setVisibility(View.GONE);
        recovery.setVisibility(View.VISIBLE);
    }
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN);
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundResource(R.drawable.sky);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(12,12,31));
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                return r.isForMainFrame() && !allowed(r.getUrl());
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest r, WebResourceError error) {
                if (r.isForMainFrame()) offline();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest r, WebResourceResponse error) {
                if (r.isForMainFrame()) offline();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!failed && allowed(Uri.parse(url))) game.setVisibility(View.VISIBLE);
            }
        });
        root.addView(game);
        recovery = new LinearLayout(this);
        recovery.setGravity(Gravity.CENTER);
        recovery.setOrientation(LinearLayout.VERTICAL);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.beat);
        recovery.addView(logo);
        TextView label = new TextView(this);
        label.setGravity(Gravity.CENTER);
        label.setTextSize(18);
        label.setTextColor(Color.WHITE);
        label.setText("RPmods Beat\nComprueba tu conexión a Internet.");
        recovery.addView(label);
        Button retry = new Button(this);
        retry.setText("Volver a conectar");
        retry.setOnClickListener(v -> load());
        recovery.addView(retry);
        root.addView(recovery);
        setContentView(root);
        load();
    }
    private void load() {
        failed = false;
        recovery.setVisibility(View.GONE);
        game.loadUrl(HOME);
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }
    @Override protected void onPause() {
        game.evaluateJavascript("if(document.body)window.dispatchEvent(new Event('blur'))",null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }
    @Override public void onBackPressed() {
        game.evaluateJavascript("(()=>{let b=document.getElementById('pauseBtn');if(b&&b.offsetWidth&&!document.querySelector('#pauseOverlay:not(.hidden)')){b.click();return true}return false})()", result -> {
            if (!"true".equals(result)) new android.app.AlertDialog.Builder(this)
                .setTitle("¿Salir de RPmods Beat?").setMessage("Se cerrará la sesión de juego activa.")
                .setNegativeButton("Cancelar", null).setPositiveButton("Salir", (d,i) -> finish()).show();
        });
    }
    @Override protected void onDestroy() {
        root.removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
