package com.poopfriends.shell;

import java.io.IOException;
import java.io.OutputStream;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

/** Files on their way from the page to the phone, in pieces. The page talks to it from one thread, the app from another. */
final class Transfers {
    /** Where a file goes. */
    interface Place {
        OutputStream open() throws IOException;
        void keep() throws IOException;         // all of it is there
        void drop();                            // it will not come: leave nothing behind
    }

    private static final class Job { Place place; OutputStream out; long size, got; }
    private final Map<String, Job> jobs = new HashMap<>();
    private int last;

    /** -> the file's number, or "" when it cannot be written. */
    synchronized String begin(Place place, long size) {
        Job j = new Job();
        j.place = place;
        j.size = size;
        try { j.out = place.open(); } catch (IOException | RuntimeException e) { place.drop(); return ""; }
        String id = String.valueOf(++last);
        jobs.put(id, j);
        return id;
    }

    synchronized boolean chunk(String id, String base64) {
        Job j = jobs.get(id);
        if (j == null) return false;
        try {
            byte[] b = Base64.getDecoder().decode(base64);
            if (j.got + b.length > j.size) throw new IOException("more than was said");
            j.out.write(b);
            j.got += b.length;
            return true;
        } catch (IOException | RuntimeException e) { cancel(id); return false; }
    }

    /** True when every byte is there and kept. */
    synchronized boolean end(String id) {
        Job j = jobs.remove(id);
        if (j == null) return false;
        try {
            j.out.close();
            if (j.got != j.size) throw new IOException("less than was said");
            j.place.keep();
            return true;
        } catch (IOException | RuntimeException e) { j.place.drop(); return false; }
    }

    synchronized void cancel(String id) {
        Job j = jobs.remove(id);
        if (j == null) return;
        try { j.out.close(); } catch (IOException ignored) { }
        j.place.drop();
    }

    synchronized void cancelAll() { for (String id : jobs.keySet().toArray(new String[0])) cancel(id); }
}
