package com.poopfriends.shell;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** One full-screen WebView showing the copy of the site in assets/site, as if it were served from the root of https://appassets.androidplatform.net/. */
public class MainActivity extends Activity {
    private static final String TAG = "PoopFriends";
    private static final String ORIGIN = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN, SITE = "https://poopfriends.com";
    private static final long AGAIN = 2000;     // ms in which a second Back counts as "again"

    private static final int OPEN_FILES = 1;
    private static final String APP = " PoopFriendsApp/" + BuildConfig.VERSION_NAME + " (" + BuildConfig.FLAVOR + ")";      // at the end of the user agent: how a page knows that it is in the app

    // What Back asks the page: is there a window.appBack, and does it use this press (it returns true)? If not the page gets an Escape.
    // The Escape is made in the page, not sent as a key: a real one that the page does not use comes back from the WebView as another Back.
    private static final String BACK = "(() => { try { if (typeof window.appBack === 'function' && window.appBack() === true) return true; } catch (e) { console.error('appBack:', e); } return false; })()";
    private static final String ESCAPE = "(() => { const at = document.activeElement || document.body || document;"
        + " for (const t of ['keydown', 'keyup']) at.dispatchEvent(new KeyboardEvent(t, { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true })); })()";

    private final SiteFiles files = new SiteFiles(path -> getAssets().open("site/" + path));
    private FrameLayout root;
    private WebView web;
    private View full;                                          // what the page's Fullscreen API put on the screen
    private WebChromeClient.CustomViewCallback fullDone;
    private long lastBack = -AGAIN;
    private int asked;                                          // Back presses that the page has been asked about
    private Bridge bridge;
    private ValueCallback<Uri[]> opening;                       // the page's file field that is waiting for the picker
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.dark));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, insets) -> {     // the keyboard pushes the page up instead of covering it
            v.setPadding(0, 0, 0, insets.getInsets(WindowInsets.Type.ime()).bottom);
            return new WindowInsets.Builder(insets).setInsets(WindowInsets.Type.ime(), Insets.NONE).build();
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        immerse();
        if (isWebViewOld()) { askForNewer(); return; }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        root.addOnLayoutChangeListener((v, l, t, right, b, ol, ot, or, ob) -> { if (right - l != or - ol || b - t != ob - ot) keepEdges(); });
        makeWeb();
    }

    private void makeWeb() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLayerType(View.LAYER_TYPE_NONE, null);           // drawn by the graphics chip, with no copy in between
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                           // IndexedDB comes with it
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);                             // obey the pages' viewport tag
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);                                     // the games size their own letters
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + APP);
        bridge = new Bridge(this, (call, went) -> { if (web != null) web.evaluateJavascript("window.__shellShared && __shellShared(" + call + ", " + went + ")", null); });
        web.addJavascriptInterface(bridge, Bridge.NAME);        // only the app's own pages are ever shown in here: links to anywhere else open in the browser
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) WebViewCompat.addDocumentStartJavaScript(web, asset("shell.js"), Collections.singleton(ORIGIN));
        else Log.w(TAG, "this WebView runs no script at the start of a page: no saving or sharing");
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder().addPathHandler("/", this::serve).build();
        web.setWebViewClient(new Client(loader));
        web.setWebChromeClient(new Chrome());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.requestFocus();
        web.loadUrl(ORIGIN + BuildConfig.START);
    }

    private String asset(String name) {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        } catch (IOException e) { throw new IllegalStateException(e); }
    }

    // ---------------------------------------------------------------- a WebView that is too old

    private boolean isWebViewOld() {
        try { return Rules.chromeOf(WebSettings.getDefaultUserAgent(this)) < Rules.OLDEST_WEBVIEW; }
        catch (RuntimeException e) { Log.e(TAG, "no WebView", e); return true; }
    }

    /** Made of Android's own parts: the page would need the very thing that is missing. */
    private void askForNewer() {
        float dp = getResources().getDisplayMetrics().density;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding((int) (32 * dp), (int) (32 * dp), (int) (32 * dp), (int) (32 * dp));
        TextView text = new TextView(this);
        text.setText("Poop Friends needs a newer Android System WebView. Update it in the Play Store.");
        text.setTextSize(20);
        text.setTextColor(Color.WHITE);
        text.setGravity(Gravity.CENTER);
        Button go = new Button(this);
        go.setText("Open the Play Store");
        go.setOnClickListener(v -> {
            PackageInfo p = WebView.getCurrentWebViewPackage();
            String id = "id=" + (p != null ? p.packageName : "com.google.android.webview");
            if (!open(Uri.parse("market://details?" + id))) open(Uri.parse("https://play.google.com/store/apps/details?" + id));
        });
        box.addView(text);
        LinearLayout.LayoutParams at = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        at.topMargin = (int) (24 * dp);
        box.addView(go, at);
        root.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private boolean open(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); return true; }
        catch (ActivityNotFoundException e) { Log.w(TAG, "nothing opens " + u); return false; }
    }

    // ---------------------------------------------------------------- the site

    /** Runs on a thread of the WebView's own. */
    private WebResourceResponse serve(String path) {
        SiteFiles.Reply r = files.get(path);
        if (r.status == 404) Log.w(TAG, "404 /" + path);
        WebResourceResponse res = new WebResourceResponse(r.mime, r.isText() ? "utf-8" : null, r.body);
        res.setStatusCodeAndReasonPhrase(r.status, r.status == 200 ? "OK" : "Not Found");
        res.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));      // an update of the app is an update of its files
        return res;
    }

    // ---------------------------------------------------------------- pages and links

    private final class Client extends WebViewClient {
        private final WebViewAssetLoader loader;
        Client(WebViewAssetLoader loader) { this.loader = loader; }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) { return loader.shouldInterceptRequest(request.getUrl()); }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
            Uri u = request.getUrl();
            String scheme = String.valueOf(u.getScheme());
            if (!scheme.equals("http") && !scheme.equals("https")) return !scheme.equals("blob") && !scheme.equals("data") && !scheme.equals("about");
            if (WebViewAssetLoader.DEFAULT_DOMAIN.equals(u.getHost())) {
                String path = u.getPath() == null || u.getPath().isEmpty() ? "/" : u.getPath();
                if (!request.isForMainFrame() || ((path + "/").startsWith(BuildConfig.INSIDE) && files.has(path))) return false;
                u = Uri.parse(SITE + u.toString().substring(ORIGIN.length()));      // a part of the site that is not in this app
            }
            open(u);
            return true;
        }

        @Override public void onPageStarted(WebView v, String url, Bitmap icon) { bridge.newPage(); lastBack = -AGAIN; keepEdges(); }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {     // the phone ran out of memory: start the page again, do not crash
            Log.e(TAG, "the page's process is gone, crashed: " + detail.didCrash());
            leaveFull();
            picked(null);
            bridge.newPage();
            root.removeView(v);
            v.destroy();
            makeWeb();
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onShowCustomView(View view, CustomViewCallback callback) {
            if (full != null) { callback.onCustomViewHidden(); return; }
            full = view;
            fullDone = callback;
            root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            view.requestFocus();
            immerse();
        }

        @Override public void onHideCustomView() { leaveFull(); }

        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
            picked(null);                                       // one that is still waiting gets its answer: nothing
            opening = callback;
            String[] types = Rules.accepts(params.getAcceptTypes(), Bridge::typeOfExtension);
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(types.length == 1 ? types[0] : "*/*");
            if (types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(i, OPEN_FILES); } catch (ActivityNotFoundException e) { Log.w(TAG, "no file picker"); picked(null); }
            return true;
        }

        @Override public boolean onConsoleMessage(ConsoleMessage m) {
            if (BuildConfig.DEBUG) Log.println(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.INFO, TAG, m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
            return true;
        }
    }

    private void picked(Uri[] files) {
        ValueCallback<Uri[]> to = opening;
        opening = null;
        if (to != null) to.onReceiveValue(files);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != OPEN_FILES) return;
        List<Uri> l = new ArrayList<>();
        if (result == RESULT_OK && data != null) {
            if (data.getClipData() != null) for (int i = 0; i < data.getClipData().getItemCount(); i++) l.add(data.getClipData().getItemAt(i).getUri());
            else l.add(data.getData());
        }
        l.removeIf(u -> u == null || !"content".equals(u.getScheme()));      // a path would let the picking app name a file of this app's own
        picked(l.isEmpty() ? null : l.toArray(new Uri[0]));
    }

    private void leaveFull() {
        if (full == null) return;
        root.removeView(full);
        full = null;
        WebChromeClient.CustomViewCallback done = fullDone;
        fullDone = null;
        done.onCustomViewHidden();
        web.requestFocus();
        immerse();
    }

    // ---------------------------------------------------------------- the Back button

    /** Every Back is offered to the page's window.appBack first. If that does not use it, the first one is an Escape, and a second one soon after goes back a page or, on the start page, leaves the app. */
    private void back() {
        if (web == null) { finish(); return; }
        if (full != null) { leaveFull(); return; }
        int me = ++asked;
        main.postDelayed(() -> { if (me == asked) { asked++; notUsed(); } }, 600);      // a page that hangs does not hold the button
        web.evaluateJavascript(BACK, used -> {
            if (me != asked) return;
            asked++;
            if ("true".equals(used)) lastBack = -AGAIN; else notUsed();
        });
    }

    private void notUsed() {
        if (isFinishing()) return;
        boolean start = atStart();
        long now = SystemClock.uptimeMillis();
        if (now - lastBack < AGAIN) {
            lastBack = -AGAIN;
            if (start) finish();
            else if (web.canGoBack()) web.goBack();
            else web.loadUrl(ORIGIN + BuildConfig.START);
            return;
        }
        lastBack = now;
        web.evaluateJavascript(ESCAPE, null);
        Toast.makeText(this, start ? "Back again to leave" : "Back again for the last page", Toast.LENGTH_SHORT).show();
    }

    private boolean atStart() {
        String at = web.getUrl() == null ? null : Uri.parse(web.getUrl()).getPath();
        return at == null || BuildConfig.START.equals(at) || (BuildConfig.START + "index.html").equals(at);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }           // before Android 13

    // ---------------------------------------------------------------- the screen

    /** In a game Android's Back swipe leaves the lower part of both edges alone: there are thumbs there. (Not on the arcade's main page, where nothing is held.) */
    private void keepEdges() {
        if (Build.VERSION.SDK_INT < 29 || web == null) return;
        float dp = getResources().getDisplayMetrics().density;
        int w = root.getWidth(), wide = (int) (40 * dp), y[] = Rules.edge(root.getHeight(), (int) (200 * dp));
        boolean game = !BuildConfig.START.equals("/") || !atStart();
        root.setSystemGestureExclusionRects(game && w > 0 ? Arrays.asList(new Rect(0, y[0], wide, y[1]), new Rect(w - wide, y[0], w, y[1])) : Collections.emptyList());
    }

    @SuppressWarnings("deprecation")
    private void immerse() {
        View deco = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = deco.getWindowInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else deco.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) immerse(); }
    // web.onPause() hides the page from itself: animation frames stop and it gets a visibilitychange. It stops neither timers nor sound, so shell.js does that, and keeps it quiet until the first touch.
    @Override protected void onPause() { if (web != null) { web.evaluateJavascript("window.__shellHold && __shellHold()", null); web.onPause(); } super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        picked(null);
        if (web != null) { bridge.newPage(); root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}
