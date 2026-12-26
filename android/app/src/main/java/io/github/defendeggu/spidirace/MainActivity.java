package io.github.defendeggu.spidirace;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;

/**
 * Spidi Race as an Android app: a full screen WebView with the same game as in the browser. The files come
 * from the app itself, under a name that never leaves the device. Single races, splitscreen and the town work
 * without a network; for the network game the page connects to a Spidi Race server in the home network.
 * The page gets no access to Android; the app only calls window.spidiApp (client/src/androidApp.ts).
 */
public class MainActivity extends Activity {
    /** as in shared/src/appOrigin.ts: the game server accepts this origin, and as *.localhost it counts as secure */
    private static final String HOST = "spidi-race.localhost";
    private static final String START = "http://" + HOST + "/";

    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json",
            "glb", "model/gltf-binary", "png", "image/png", "jpg", "image/jpeg", "svg", "image/svg+xml", "woff2", "font/woff2");

    private static final Map<String, String> HEADERS = Map.of(
            "Cache-Control", "no-cache",
            "X-Content-Type-Options", "nosniff",
            "Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                    + "connect-src 'self' data: blob: ws: wss: https://api.github.com; object-src 'none'; base-uri 'self'; frame-src 'none'");

    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        openGame();
    }

    private void openGame() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.background));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // the size of the page does not follow the font size of the system
        s.setTextZoom(100);
        web.setWebViewClient(new GameClient());
        setContentView(web);
        web.requestFocus();
        web.loadUrl(START);
    }

    private class GameClient extends WebViewClient {
        /** The files of the game, straight from the app. */
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            String path = url.getPath() == null || url.getPath().equals("/") ? "index.html" : url.getPath().substring(1);
            String type = TYPES.getOrDefault(path.substring(path.lastIndexOf('.') + 1), "application/octet-stream");
            try {
                String charset = type.startsWith("text/") ? "utf-8" : null;
                return new WebResourceResponse(type, charset, 200, "OK", HEADERS, getAssets().open(path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", HEADERS, new ByteArrayInputStream(new byte[0]));
            }
        }

        /** Links (credits, download of a new version) open in the browser, the app stays on the game. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (HOST.equals(url.getHost())) return false;
            if ("https".equals(url.getScheme())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException e) {
                    // no browser installed: nothing to open
                }
            }
            return true;
        }

        /** The system ended the page (memory): start it again instead of crashing. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            view.destroy();
            openGame();
            return true;
        }
    }

    // ------------------------------------------------------------------ back button, background, full screen

    /** The page decides what "back" means (pause, previous menu); in the main menu the app goes to the background. */
    private void back() {
        web.evaluateJavascript("!!window.spidiApp && window.spidiApp.back()", (handled) -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    /** Before Android 13 (later versions call the callback registered in onCreate). */
    @Override
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        back();
    }

    /** B on a gamepad is the brake: Android would turn it into "back" when the page does not take it. */
    @Override
    @SuppressLint("GestureBackNavigation")
    public boolean dispatchKeyEvent(KeyEvent e) {
        boolean pad = (e.getSource() & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD;
        if (pad && e.getKeyCode() == KeyEvent.KEYCODE_BACK) return true;
        return super.dispatchKeyEvent(e) || KeyEvent.isGamepadButton(e.getKeyCode());
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.spidiApp && window.spidiApp.background()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }
}
