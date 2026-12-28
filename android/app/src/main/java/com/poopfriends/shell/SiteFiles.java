package com.poopfriends.shell;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * What the site's web server does, for a copy of the site inside the app: a path in, a file out. The rules are GitHub Pages':
 * a folder gives its index.html, a folder without its slash sends you to the one with it, anything else is a 404.
 * Nothing of Android in here, so that the rules can be tested on a computer (SiteFilesTest, SiteServer).
 */
final class SiteFiles {
    /** Where the files are. Throws when there is no such file (a folder is not a file). */
    interface Source { InputStream open(String path) throws IOException; }

    static final class Reply {
        final int status; final String mime; final InputStream body;
        Reply(int status, String mime, InputStream body) { this.status = status; this.mime = mime; this.body = body; }
        boolean isText() { return mime.startsWith("text/") || mime.equals("application/json") || mime.equals("image/svg+xml"); }
    }

    // A WebView cannot be given a 3xx answer, so the page itself goes on to the right address, with its query and hash, and leaves no step in the history.
    static final String SLASH = "<!doctype html><meta charset=\"utf-8\"><script>location.replace(location.pathname + '/' + location.search + location.hash)</script>";

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        String[] t = {
            "html", "text/html", "htm", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "json", "application/json",
            "map", "application/json", "txt", "text/plain", "svg", "image/svg+xml", "png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg",
            "gif", "image/gif", "webp", "image/webp", "ico", "image/x-icon", "wav", "audio/wav", "mp3", "audio/mpeg", "ogg", "audio/ogg",
            "m4a", "audio/mp4", "mp4", "video/mp4", "webm", "video/webm", "woff", "font/woff", "woff2", "font/woff2", "ttf", "font/ttf", "wasm", "application/wasm" };
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private final Source source;
    SiteFiles(Source source) { this.source = source; }

    static String mimeOf(String path) {
        String name = path.substring(path.lastIndexOf('/') + 1);
        int dot = name.lastIndexOf('.');
        String type = dot < 0 ? null : TYPES.get(name.substring(dot + 1).toLowerCase(Locale.ROOT));
        return type != null ? type : "application/octet-stream";
    }

    /** path: of the address, decoded, with or without its first slash. A query string, if one is still on it, is ignored. */
    Reply get(String path) {
        int cut = path.indexOf('?');
        if (cut >= 0) path = path.substring(0, cut);
        if (path.startsWith("/")) path = path.substring(1);
        if (!isSafe(path)) return missing();
        if (path.isEmpty() || path.endsWith("/")) path += "index.html";
        InputStream file = open(path);
        if (file != null) return new Reply(200, mimeOf(path), file);
        InputStream index = open(path + "/index.html");
        if (index == null) return missing();
        close(index);
        return new Reply(200, "text/html", text(SLASH));
    }

    /** Is there a page or file at this path? */
    boolean has(String path) {
        Reply r = get(path);
        close(r.body);
        return r.status == 200;
    }

    private static boolean isSafe(String path) {
        if (path.indexOf('\\') >= 0 || path.startsWith("/") || path.contains("//")) return false;
        for (String part : path.split("/")) if (part.equals("..") || part.equals(".")) return false;
        return true;
    }

    private InputStream open(String path) {
        try { return source.open(path); } catch (IOException e) { return null; }
    }

    private static Reply missing() { return new Reply(404, "text/plain", text("404: not in this app")); }
    private static InputStream text(String s) { return new ByteArrayInputStream(s.getBytes(StandardCharsets.UTF_8)); }
    private static void close(InputStream in) { try { in.close(); } catch (IOException ignored) { } }
}
