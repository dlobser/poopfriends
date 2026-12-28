package com.poopfriends.shell;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Small decisions of the shell that need no phone to be tested. */
final class Rules {
    private Rules() { }

    static final int OLDEST_WEBVIEW = 105;      // container queries (cqw), which the pages are laid out with

    /** The Chrome version in a user agent, or 0. */
    static int chromeOf(String agent) {
        Matcher m = Pattern.compile("\\bChrome/(\\d{1,6})").matcher(agent == null ? "" : agent);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    /** A page's name for a file, made safe: no folders, nothing Android's storage refuses, not too long, its extension kept. */
    static String fileName(String asked) {
        String s = asked == null ? "" : asked;
        s = s.substring(Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\')) + 1).replaceAll("[\\x00-\\x1f\\x7f:*?\"<>|]", "_").trim().replaceAll("^\\.+", "").trim();
        if (s.length() > 100) { String x = extension(s); s = s.substring(0, 100 - (x.isEmpty() ? 0 : x.length() + 1)) + (x.isEmpty() ? "" : "." + x); }
        return s.isEmpty() ? "file" : s;
    }

    /** "name.webm" -> "webm"; none, or more than ten letters: "" */
    static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot <= 0 || name.length() - dot > 11 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    /** The type to file it under. It follows the extension: where the two disagree Android would put a second extension on the name. */
    static String typeOf(String name, String said, Function<String, String> typeOfExtension) {
        String x = extension(name), t = x.isEmpty() ? null : typeOfExtension.apply(x);
        if (t != null) return t;
        String s = said == null ? "" : said.replaceAll(";.*", "").trim();
        return x.isEmpty() && s.matches("[\\w.+-]+/[\\w.+-]+") ? s : "application/octet-stream";
    }

    /** What an <input type=file accept=...> takes, as types for Android's picker. A kind of file Android has never heard of (.claycraft) means: show all files. */
    static String[] accepts(String[] accept, Function<String, String> typeOfExtension) {
        List<String> out = new ArrayList<>();
        for (String list : accept == null ? new String[0] : accept) for (String part : list.split(",")) {
            String a = part.trim().toLowerCase(Locale.ROOT);
            if (a.isEmpty()) continue;
            String t = a.startsWith(".") ? typeOfExtension.apply(a.substring(1)) : a.matches("[\\w.+*-]+/[\\w.+*-]+") ? a : null;
            if (t == null) return new String[] { "*/*" };
            if (!out.contains(t)) out.add(t);
        }
        return out.isEmpty() ? new String[] { "*/*" } : out.toArray(new String[0]);
    }

    /** The strips at the left and right edge that Android's Back swipe must leave alone: {top, bottom}, in the lower half, at most as tall as Android allows. */
    static int[] edge(int height, int most) { return new int[] { height - Math.min(height / 2, most), height }; }
}
