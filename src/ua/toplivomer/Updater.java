package ua.toplivomer;

import android.app.PendingIntent;
import android.content.*;
import android.content.pm.*;
import java.io.*;
import java.net.*;
import java.security.*;
import org.json.*;

/** Обновление из публичного репозитория GitHub: version.json и APK рядом с ним. */
public class Updater extends BroadcastReceiver {
    interface Events { void on(String event, String data); }
    static final int MAX = 50_000_000;
    private static volatile Events events = (e, d) -> { };
    private static volatile boolean busy;

    static void listen(Events e) { events = e; }

    static long code(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return android.os.Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        }
        catch (Exception e) { return Long.MAX_VALUE; }
    }

    static void check(Context c) {
        new Thread(() -> {
            try {
                JSONObject o = new JSONObject(new String(get(c.getString(R.string.update_url) + "version.json", 100_000), "UTF-8"));
                events.on(o.getInt("code") > code(c) ? "new" : "latest", o.toString());
            } catch (Exception e) { events.on("offline", ""); }
        }, "update-check").start();
    }

    static void install(Context c, String file, String sha256) {
        if (busy) return;
        busy = true;
        new Thread(() -> {
            try {
                if (!file.matches("[\\w.-]+\\.apk")) throw new IOException("name");
                byte[] apk = get(c.getString(R.string.update_url) + file, MAX);
                StringBuilder h = new StringBuilder();
                for (byte b : MessageDigest.getInstance("SHA-256").digest(apk)) h.append(String.format("%02x", b));
                if (!h.toString().equalsIgnoreCase(sha256)) { events.on("bad", ""); return; }
                PackageInstaller pi = c.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(c.getPackageName());
                int id = pi.createSession(p);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    try (OutputStream o = s.openWrite("apk", 0, apk.length)) { o.write(apk); s.fsync(o); }
                    int mutable = android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
                    s.commit(PendingIntent.getBroadcast(c, 2, new Intent(c, Updater.class), PendingIntent.FLAG_UPDATE_CURRENT | mutable).getIntentSender());
                }
            } catch (Exception e) { events.on("offline", ""); }
            finally { busy = false; }
        }, "update").start();
    }

    /** Ответ системного установщика. Подпись APK сверяет сам Android. */
    @Override public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            events.on("ask", "");
        } else if (st == PackageInstaller.STATUS_FAILURE_ABORTED) events.on("cancel", "");
        else if (st != PackageInstaller.STATUS_SUCCESS) events.on("bad", "");
    }

    private static byte[] get(String url, int max) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(30000);
        h.setUseCaches(false);
        try {
            if (h.getResponseCode() != 200) throw new IOException("http " + h.getResponseCode());
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            try (InputStream in = h.getInputStream()) {
                for (int n; (n = in.read(buf)) > 0; ) { b.write(buf, 0, n); if (b.size() > max) throw new IOException("size"); }
            }
            return b.toByteArray();
        } finally { h.disconnect(); }
    }
}
