package com.poopfriends.shell;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Base64;

public class TransfersTest {
    private static class Fake implements Transfers.Place {
        final ByteArrayOutputStream got = new ByteArrayOutputStream(); int kept, dropped; boolean full;
        @Override public OutputStream open() throws IOException { if (full) throw new IOException("full"); return got; }
        @Override public void keep() { kept++; }
        @Override public void drop() { dropped++; }
    }
    private final Transfers t = new Transfers();
    private static String b64(byte... b) { return Base64.getEncoder().encodeToString(b); }

    @Test public void piecesBecomeOneFile() {
        Fake a = new Fake(), b = new Fake();
        String x = t.begin(a, 3), y = t.begin(b, 0);
        assertNotEquals(x, y);
        assertTrue(t.chunk(x, b64((byte) 1, (byte) -2)) && t.chunk(x, b64((byte) 3)) && t.end(x) && t.end(y));
        assertArrayEquals(new byte[] { 1, -2, 3 }, a.got.toByteArray());
        assertEquals(1, a.kept); assertEquals(0, a.dropped); assertEquals(1, b.kept);
        assertFalse(t.end(x));
    }

    @Test public void whatDoesNotAddUpIsDropped() {
        Fake few = new Fake(), many = new Fake(), junk = new Fake(), full = new Fake();
        String x = t.begin(few, 3); assertTrue(t.chunk(x, b64((byte) 1))); assertFalse(t.end(x));
        String y = t.begin(many, 1); assertFalse(t.chunk(y, b64((byte) 1, (byte) 2))); assertFalse(t.end(y));
        String z = t.begin(junk, 9); assertFalse(t.chunk(z, "not base64!"));
        full.full = true; assertEquals("", t.begin(full, 1));
        for (Fake f : new Fake[] { few, many, junk, full }) { assertEquals(0, f.kept); assertEquals(1, f.dropped); }
    }

    @Test public void aNewPageDropsWhatWasUnderWay() {
        Fake a = new Fake(); String x = t.begin(a, 3);
        t.cancelAll();
        assertEquals(1, a.dropped); assertFalse(t.chunk(x, b64((byte) 1))); assertFalse(t.chunk("99", b64((byte) 1)));
    }
}
