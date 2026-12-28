package com.poopfriends.shell;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.HashMap;
import java.util.Map;

public class RulesTest {
    private static final Map<String, String> ANDROID = new HashMap<>();
    static { for (String[] t : new String[][] { { "png", "image/png" }, { "jpg", "image/jpeg" }, { "webm", "video/webm" }, { "mp4", "video/mp4" }, { "json", "application/json" }, { "txt", "text/plain" } }) ANDROID.put(t[0], t[1]); }

    @Test public void theVersionOfTheWebView() {
        assertEquals(105, Rules.chromeOf("Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/X; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/105.0.5195.136 Mobile Safari/537.36"));
        assertEquals(58, Rules.chromeOf("Version/4.0 Chrome/58.0.3029.125 Mobile"));
        assertEquals(0, Rules.chromeOf("something else"));
        assertEquals(0, Rules.chromeOf(null));
    }

    @Test public void fileNames() {
        String[] t = { "film.webm", "film.webm", "../../etc/passwd", "passwd", "C:\\a\\b.png", "b.png", "a:b?.png", "a_b_.png", "..hidden.txt", "hidden.txt", "", "file", null, "file", "..", "file", "Bun-Bun's big day.mp4", "Bun-Bun's big day.mp4", "\u00e9t\u00e9.png", "\u00e9t\u00e9.png" };
        for (int i = 0; i < t.length; i += 2) assertEquals(t[i + 1], Rules.fileName(t[i]));
        String longName = Rules.fileName(new String(new char[300]).replace('\0', 'x') + ".claycraft");
        assertEquals(100, longName.length());
        assertEquals("claycraft", Rules.extension(longName));
    }

    @Test public void typesFollowTheExtension() {
        assertEquals("video/webm", Rules.typeOf("film.webm", "video/webm;codecs=vp9,opus", ANDROID::get));
        assertEquals("application/octet-stream", Rules.typeOf("a.claycraft", "application/json", ANDROID::get));      // else it would be saved as a.claycraft.json
        assertEquals("image/png", Rules.typeOf("a.PNG", "", ANDROID::get));
        assertEquals("text/plain", Rules.typeOf("notes", "text/plain;charset=utf-8", ANDROID::get));
        assertEquals("application/octet-stream", Rules.typeOf("notes", null, ANDROID::get));
    }

    @Test public void whatAFileFieldAccepts() {
        assertArrayEquals(new String[] { "*/*" }, Rules.accepts(null, ANDROID::get));
        assertArrayEquals(new String[] { "*/*" }, Rules.accepts(new String[] { "" }, ANDROID::get));
        assertArrayEquals(new String[] { "image/*" }, Rules.accepts(new String[] { "image/*" }, ANDROID::get));
        assertArrayEquals(new String[] { "image/png", "image/jpeg" }, Rules.accepts(new String[] { ".png, .jpg", "image/png" }, ANDROID::get));
        assertArrayEquals(new String[] { "*/*" }, Rules.accepts(new String[] { ".claycraft", "application/json" }, ANDROID::get));
    }

    @Test public void edges() {
        assertArrayEquals(new int[] { 1800, 2400 }, Rules.edge(2400, 600));     // upright: as tall as Android allows, at the bottom
        assertArrayEquals(new int[] { 540, 1080 }, Rules.edge(1080, 600));      // lying down: the lower half
    }
}
