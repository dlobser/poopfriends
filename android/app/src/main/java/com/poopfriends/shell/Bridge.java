package com.poopfriends.shell;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * window.PoopFriendsNative, the other half of assets/shell.js. Its methods are called on a thread of the WebView's own; the page waits for the answer.
 * A saved file goes to the phone's Downloads (Android 10 and later) or, before that, where it would take a permission, to the app's own folder.
 */
final class Bridge {
    static final String NAME = "PoopFriendsNative";
    private static final String TAG = "PoopFriends";

    /** Tells the page how a share ended. */
    interface Answer { void shared(int call, boolean went); }

    private final Activity app;
    private final Answer answer;
    private final Transfers transfers = new Transfers();
    private final Map<String, File> toShare = new ConcurrentHashMap<>();
    private int folders;

    Bridge(Activity app, Answer answer) {
        this.app = app;
        this.answer = answer;
        empty(shareRoot());             // what was shared the last time
    }

    static String typeOfExtension(String x) { return MimeTypeMap.getSingleton().getMimeTypeFromExtension(x); }

    /** A new page: what the old one had not finished will not come any more. */
    void newPage() { transfers.cancelAll(); }

    // ---------------------------------------------------------------- called by the page

    @JavascriptInterface public String begin(String name, String type, double size, boolean forShare) {
        String safe = Rules.fileName(name);
        if (!forShare) return transfers.begin(download(safe, type), (long) size);
        File file = new File(new File(shareRoot(), String.valueOf(nextFolder())), safe);
        String id = transfers.begin(new Folder(file), (long) size);
        if (!id.isEmpty()) toShare.put(id, file);
        return id;
    }
    @JavascriptInterface public boolean chunk(String id, String base64) { return transfers.chunk(id, base64); }
    @JavascriptInterface public boolean end(String id) { return transfers.end(id); }
    @JavascriptInterface public void cancel(String id) { transfers.cancel(id); toShare.remove(id); }
    @JavascriptInterface public void failed(String name) { say("Could not save " + Rules.fileName(name)); }

    /** ids: of files sent with forShare, with commas between. The answer comes through __shellShared(call, went). */
    @JavascriptInterface public void share(int call, String ids, String title, String text, String url) {
        List<File> files = new ArrayList<>();
        for (String id : ids.split(",")) { File f = toShare.remove(id); if (f != null) files.add(f); }
        app.runOnUiThread(() -> {
            if (app.isFinishing()) return;
            if (files.isEmpty()) { answer.shared(call, sheet(files, title, text, url)); return; }
            // Android's share sheet has no "keep it", and the pages that share have no other way to save on a phone: so both are offered
            new AlertDialog.Builder(app)
                .setItems(new String[] { "Save to Downloads", "Share with another app" }, (d, which) -> {
                    if (which == 1) answer.shared(call, sheet(files, title, text, url));
                    else new Thread(() -> { boolean all = true; for (File f : files) all &= copy(f); boolean went = all; app.runOnUiThread(() -> answer.shared(call, went)); }).start();
                })
                .setOnCancelListener(d -> answer.shared(call, false))
                .show();
        });
    }

    // ---------------------------------------------------------------- sharing

    private boolean sheet(List<File> files, String title, String text, String url) {
        try {
            Intent i = new Intent(files.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
            String words = (text + (text.isEmpty() || url.isEmpty() ? "" : "\n") + url), type = null;
            if (!title.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TITLE, title);
            if (!words.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, words);
            ArrayList<Uri> uris = new ArrayList<>();
            ClipData clip = null;
            for (File f : files) {
                Uri u = FileProvider.getUriForFile(app, app.getPackageName() + ".files", f);
                String t = Rules.typeOf(f.getName(), "", Bridge::typeOfExtension);
                uris.add(u);
                type = type == null || type.equals(t) ? t : "*/*";
                if (clip == null) clip = new ClipData(f.getName(), new String[] { t }, new ClipData.Item(u)); else clip.addItem(new ClipData.Item(u));
            }
            i.setType(type == null ? "text/plain" : type);
            if (uris.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris); else if (uris.size() == 1) i.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            if (clip != null) { i.setClipData(clip); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); }
            app.startActivity(Intent.createChooser(i, null));
            return true;
        } catch (RuntimeException e) { Log.e(TAG, "sharing", e); return false; }
    }

    private File shareRoot() { return new File(app.getCacheDir(), "share"); }
    private synchronized int nextFolder() { return ++folders; }
    private static void empty(File f) { File[] in = f.listFiles(); if (in != null) for (File x : in) { empty(x); x.delete(); } }

    /** A shared file that is to be kept after all. */
    private boolean copy(File from) {
        Transfers.Place to = download(from.getName(), "");
        try (InputStream in = new FileInputStream(from); OutputStream out = to.open()) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        } catch (IOException | RuntimeException e) { Log.e(TAG, "saving " + from.getName(), e); to.drop(); failed(from.getName()); return false; }
        try { to.keep(); return true; } catch (IOException | RuntimeException e) { Log.e(TAG, "saving " + from.getName(), e); to.drop(); failed(from.getName()); return false; }
    }

    // ---------------------------------------------------------------- saving

    private Transfers.Place download(String name, String said) {
        if (Build.VERSION.SDK_INT >= 29) return new Downloads(name, Rules.typeOf(name, said, Bridge::typeOfExtension));
        File dir = app.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), file = new File(dir != null ? dir : app.getFilesDir(), name);
        String x = Rules.extension(name), stem = x.isEmpty() ? name : name.substring(0, name.length() - x.length() - 1);
        for (int n = 1; file.exists(); n++) file = new File(file.getParentFile(), stem + " (" + n + ")" + (x.isEmpty() ? "" : "." + x));
        File at = file;
        return new Folder(at) { @Override public void keep() { say("Saved in this app's own folder: " + at.getPath().replaceFirst("^/storage/emulated/0/", "")); } };
    }

    private void say(String s) { app.runOnUiThread(() -> Toast.makeText(app, s, Toast.LENGTH_LONG).show()); }

    private static class Folder implements Transfers.Place {
        private final File file;
        Folder(File file) { this.file = file; }
        @Override public OutputStream open() throws IOException { file.getParentFile().mkdirs(); return new FileOutputStream(file); }
        @Override public void keep() throws IOException { }
        @Override public void drop() { file.delete(); }
    }

    /** The phone's Downloads. The file stays hidden from other apps until all of it is there. Android itself makes a taken name into "name (1)". */
    @android.annotation.TargetApi(29)
    private final class Downloads implements Transfers.Place {
        private final ContentResolver store = app.getContentResolver();
        private final String name, type;
        private Uri at;
        Downloads(String name, String type) { this.name = name; this.type = type; }

        @Override public OutputStream open() throws IOException {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, type);
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            at = store.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            OutputStream out = at == null ? null : store.openOutputStream(at);
            if (out == null) throw new IOException("Downloads will not take " + name);
            return out;
        }

        @Override public void keep() throws IOException {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (store.update(at, v, null, null) != 1) throw new IOException("Downloads lost " + name);
            String now = name;
            try (Cursor c = store.query(at, new String[] { MediaStore.MediaColumns.DISPLAY_NAME }, null, null, null)) { if (c != null && c.moveToFirst() && c.getString(0) != null) now = c.getString(0); }
            say("Saved to Downloads: " + now);
        }

        @Override public void drop() { try { if (at != null) store.delete(at, null, null); } catch (RuntimeException e) { Log.w(TAG, "Downloads kept half of " + name, e); } }
    }
}
