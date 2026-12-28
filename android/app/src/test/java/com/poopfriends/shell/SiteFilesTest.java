package com.poopfriends.shell;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayInputStream;
import java.io.FileNotFoundException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class SiteFilesTest {
    private static final Set<String> DISK = new HashSet<>(Arrays.asList("index.html", "music/index.html", "music/b1/js/main.js", "menu/arcade.js", "game/kit.claycraft", "game/a b.png"));
    // every file holds its own name
    private final SiteFiles files = new SiteFiles(p -> {
        if (!DISK.contains(p)) throw new FileNotFoundException(p);
        return new ByteArrayInputStream(p.getBytes(StandardCharsets.UTF_8));
    });

    private void is(String path, int status, String mime, String body) throws Exception {
        SiteFiles.Reply r = files.get(path);
        assertEquals(path, status, r.status);
        assertEquals(path, mime, r.mime);
        if (body != null) assertEquals(path, body, new String(r.body.readAllBytes(), StandardCharsets.UTF_8));
    }

    @Test public void aFolderGivesItsIndex() throws Exception {
        is("", 200, "text/html", "index.html");
        is("/", 200, "text/html", "index.html");
        is("music/", 200, "text/html", "music/index.html");
        is("/music/index.html", 200, "text/html", "music/index.html");
    }

    @Test public void aFolderWithoutItsSlashSendsYouToTheOneWithIt() throws Exception { is("/music", 200, "text/html", SiteFiles.SLASH); }

    @Test public void aQueryIsIgnored() throws Exception {
        is("/menu/arcade.js?v=39fd6cc21c", 200, "text/javascript", "menu/arcade.js");
        is("/music/?a=b/c", 200, "text/html", "music/index.html");
    }

    @Test public void whatIsNotThereIsA404() throws Exception {
        for (String p : new String[] { "/nope.js", "/nope", "/nope/", "/music/b1", "/music/b1/", "/Music/", "/../index.html", "/music/../index.html", "//index.html", "/music//index.html", "/music\\index.html", "/index.html/" }) is(p, 404, "text/plain", null);
        assertFalse(files.has("/nope"));
        assertTrue(files.has("/music") && files.has("/") && files.has("/game/a b.png"));
    }

    @Test public void types() {
        String[] t = { "a.js", "text/javascript", "a.mjs", "text/javascript", "A.JS", "text/javascript", "a.json", "application/json", "a.html", "text/html", "a.css", "text/css",
            "a.png", "image/png", "a.jpg", "image/jpeg", "a.svg", "image/svg+xml", "a.webp", "image/webp", "a.wav", "audio/wav", "a.mp3", "audio/mpeg", "a.ogg", "audio/ogg", "a.m4a", "audio/mp4",
            "a.woff2", "font/woff2", "a.wasm", "application/wasm", "kit.claycraft", "application/octet-stream", "a.scraggle", "application/octet-stream", "LICENSE", "application/octet-stream", "b.js/LICENSE", "application/octet-stream" };
        for (int i = 0; i < t.length; i += 2) assertEquals(t[i], t[i + 1], SiteFiles.mimeOf(t[i]));
    }
}
