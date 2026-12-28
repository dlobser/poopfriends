package com.poopfriends.shell;

import com.sun.net.httpserver.HttpServer;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * For looking at a built app in a computer's browser. It answers with the app's own SiteFiles, from the files inside the APK, and prints every request.
 * With a third argument, a folder, every page also gets the app's shell.js, with a stand-in for the phone behind it: what a page saves or shares goes through
 * the app's own Transfers and Rules into that folder.
 * With a JDK's javac and java, from the android folder:
 *   javac -d out/check app/src/main/java/com/poopfriends/shell/{SiteFiles,Rules,Transfers}.java tools/SiteServer.java
 *   java -cp out/check com.poopfriends.shell.SiteServer out/PoopFriends-debug.apk 8399 [out/saved]        then open http://127.0.0.1:8399/
 */
public class SiteServer {
    // The stand-in for window.PoopFriendsNative: like the real one it answers at once. fakeShare: how the next shares end.
    private static final String FAKE = "<script>(() => { const agent = navigator.userAgent + ' PoopFriendsApp/1.0 (arcade)'; Object.defineProperty(navigator, 'userAgent', { get: () => agent });"
        + " delete Navigator.prototype.share; delete Navigator.prototype.canShare; window.fakeShare = true; window.fakeLog = [];"
        + " const ask = (what, ...a) => { const x = new XMLHttpRequest(); x.open('POST', '/__native/' + what, false); x.send(a.map(encodeURIComponent).join('\\n')); if (what !== 'chunk') fakeLog.push([what, ...a, x.responseText]); return x.responseText; }, yes = (...a) => ask(...a) === 'true';"
        + " window.PoopFriendsNative = { begin: (...a) => ask('begin', ...a), chunk: (...a) => yes('chunk', ...a), end: id => yes('end', id), cancel: id => { ask('cancel', id); }, failed: n => { fakeLog.push(['failed', n]); },"
        + " share: (call, ...a) => { fakeLog.push(['share', ...a]); setTimeout(() => __shellShared(call, fakeShare), 50); } }; })();</script><script src=\"/__shell.js\"></script>";

    public static void main(String[] args) throws Exception {
        ZipFile apk = new ZipFile(args[0]);
        Path saved = args.length > 2 ? Files.createDirectories(Path.of(args[2])) : null;
        Transfers transfers = new Transfers();
        SiteFiles files = new SiteFiles(p -> {
            ZipEntry e = apk.getEntry("assets/site/" + p);
            if (e == null || e.isDirectory()) throw new FileNotFoundException(p);
            return apk.getInputStream(e);
        });
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), Integer.parseInt(args[1])), 0);
        server.setExecutor(Executors.newFixedThreadPool(6));
        server.createContext("/", x -> {
            String path = x.getRequestURI().getPath(), type; int status = 200; byte[] body;
            if (saved != null && path.startsWith("/__native/")) {
                String[] a = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8).split("\n", -1);
                for (int i = 0; i < a.length; i++) a[i] = URLDecoder.decode(a[i].replace("+", "%2B"), StandardCharsets.UTF_8);
                type = "text/plain";
                body = answer(transfers, saved, path.substring(10), a).getBytes(StandardCharsets.UTF_8);
            } else if (saved != null && path.equals("/__shell.js")) {
                type = "text/javascript";
                try (InputStream in = apk.getInputStream(apk.getEntry("assets/shell.js"))) { body = in.readAllBytes(); }
            } else {
                SiteFiles.Reply r = files.get(path);
                status = r.status;
                type = r.mime + (r.isText() ? "; charset=utf-8" : "");
                try (InputStream in = r.body) { body = in.readAllBytes(); }
                if (saved != null && status == 200 && r.mime.equals("text/html")) body = new String(body, StandardCharsets.UTF_8).replaceFirst("(?i)<head>|<meta charset", java.util.regex.Matcher.quoteReplacement(FAKE) + "$0").getBytes(StandardCharsets.UTF_8);
                System.out.println(status + " " + x.getRequestURI());
            }
            x.getResponseHeaders().set("Content-Type", type);
            x.getResponseHeaders().set("Cache-Control", "no-cache");
            x.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
            if (body.length > 0) x.getResponseBody().write(body);
            x.close();
        });
        server.start();
        System.out.println("pid " + ProcessHandle.current().pid());
    }

    private static String answer(Transfers t, Path saved, String what, String[] a) {
        switch (what) {
            case "begin": {
                Path at = saved.resolve(Rules.fileName(a[0]));
                System.out.println("begin " + at + " as " + Rules.typeOf(at.getFileName().toString(), a[1], x -> null) + ", " + a[2] + " bytes" + (a[3].equals("true") ? ", to share" : ""));
                return t.begin(new Transfers.Place() {
                    @Override public OutputStream open() throws IOException { return Files.newOutputStream(at); }
                    @Override public void keep() { System.out.println("kept " + at); }
                    @Override public void drop() { System.out.println("dropped " + at); try { Files.deleteIfExists(at); } catch (IOException ignored) { } }
                }, Long.parseLong(a[2]));
            }
            case "chunk": return String.valueOf(t.chunk(a[0], a[1]));
            case "end": return String.valueOf(t.end(a[0]));
            default: t.cancel(a[0]); return "";
        }
    }
}
