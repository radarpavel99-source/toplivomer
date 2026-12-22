package ua.toplivomer;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public class MainActivity extends Activity {
    private static final int SAVE = 1, OPEN = 2, MAX = 10_000_000;
    private WebView web;
    private String pending;
    private int mode;
    private final Bt bt = new Bt((ev, data) -> runOnUiThread(() -> {
        if (!isDestroyed()) web.evaluateJavascript("appBt(" + JSONObject.quote(ev) + "," + JSONObject.quote(data) + ")", null);
    }));

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) pending = state.getString("pending");
        mode = getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setBlockNetworkLoads(true); // страница работает только с файлами приложения
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            // Система может завершить процесс отрисовки: открываем экран заново, данные уже сохранены.
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                setContentView(new View(MainActivity.this));
                v.destroy();
                recreate();
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) { shortcut(getIntent()); }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        Updater.listen((ev, data) -> runOnUiThread(() -> {
            if (!isDestroyed()) web.evaluateJavascript("appUpdate(" + JSONObject.quote(ev) + "," + JSONObject.quote(data) + ")", null);
        }));
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); shortcut(i); }

    /** Ярлык с иконки или нажатое уведомление открывают нужный экран. */
    private void shortcut(Intent i) {
        String open = i == null ? null : i.getStringExtra("open");
        if (open == null) return;
        i.removeExtra("open");
        web.evaluateJavascript("window.appOpen&&appOpen(" + JSONObject.quote(open) + ")", null);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] res) {
        web.evaluateJavascript("appRefresh()", null);
    }

    @Override protected void onRestart() { super.onRestart(); web.evaluateJavascript("window.appRefresh&&appRefresh()", null); }

    private void colors(boolean dark) {
        web.setBackgroundColor(dark ? 0xff11181b : 0xffe9eff0);
        getWindow().setBackgroundDrawable(new ColorDrawable(dark ? 0xff11181b : 0xffe9eff0));
        getWindow().setStatusBarColor(dark ? 0xff11181b : 0xffe9eff0);
        getWindow().setNavigationBarColor(dark ? 0xff1b2529 : 0xfffbfdfd);
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0
            : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("pending", pending);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.appBack&&appBack()", r -> { if ("true".equals(r)) return; if (TripService.on) moveTaskToBack(true); else finish(); });
    }

    /** Во время поездки экран не пересоздаём, иначе прервётся связь с адаптером. */
    @Override public void onConfigurationChanged(android.content.res.Configuration c) {
        int was = mode;
        mode = c.uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        super.onConfigurationChanged(c);
        if (was != mode && !TripService.on) recreate();
    }

    @Override protected void onDestroy() { TripService.stop(this); bt.close(); super.onDestroy(); }

    private void toast(String t) { web.evaluateJavascript("appToast(" + JSONObject.quote(t) + ")", null); }

    private class Bridge {
        @JavascriptInterface public void save(String name, String data) {
            runOnUiThread(() -> { pending = data; pick(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .setType(name.endsWith(".txt") ? "text/plain" : name.endsWith(".csv") ? "text/csv" : "application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE); });
        }
        @JavascriptInterface public void open() {
            runOnUiThread(() -> pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN));
        }
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void updateCheck() { Updater.check(getApplicationContext()); }
        @JavascriptInterface public boolean updateInstall(String file, String sha256) {
            if (!getPackageManager().canRequestPackageInstalls()) {
                runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.fromParts("package", getPackageName(), null))));
                return false;
            }
            Updater.install(getApplicationContext(), file, sha256);
            return true;
        }
        @JavascriptInterface public void tripStart(String title, String text) { runOnUiThread(() -> { TripService.start(MainActivity.this, title, text); }); }
        @JavascriptInterface public void tripText(String text) { TripService.text(MainActivity.this, text); }
        @JavascriptInterface public void tripStop() { TripService.stop(MainActivity.this); }
        @JavascriptInterface public String btDevices() { return bt.devices(MainActivity.this); }
        @JavascriptInterface public void btConnect(String addr) { bt.connect(addr); }
        @JavascriptInterface public void btSend(String s) { bt.send(s); }
        @JavascriptInterface public void btClose() { bt.close(); }
        @JavascriptInterface public void btSettings() { runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS))); }
        @JavascriptInterface public void btPerm() {
            runOnUiThread(() -> {
                String p = "android.permission.BLUETOOTH_CONNECT";
                SharedPreferences s = getSharedPreferences("app", 0);
                if (s.getBoolean("askedBt", false) && !shouldShowRequestPermissionRationale(p))
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
                else { s.edit().putBoolean("askedBt", true).apply(); requestPermissions(new String[]{p}, 4); }
            });
        }
        @JavascriptInterface public void theme(boolean dark) { runOnUiThread(() -> colors(dark)); }
        @JavascriptInterface public void remind(String list, String channel) { Reminders.save(MainActivity.this, list, channel); }
        @JavascriptInterface public boolean canNotify() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
        @JavascriptInterface public void askNotify() {
            if (canNotify()) return;
            runOnUiThread(() -> {
                // После двух отказов система окно не показывает, тогда открываем настройки.
                SharedPreferences p = getSharedPreferences("app", 0);
                boolean asked = p.getBoolean("asked", false);
                if (Build.VERSION.SDK_INT >= 33 && (!asked || shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS"))) {
                    p.edit().putBoolean("asked", true).apply();
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 3);
                } else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            });
        }
    }

    private void pick(Intent i, int code) {
        try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); }
        catch (android.content.ActivityNotFoundException e) { toast("nofiles"); }
    }

    /** Нужные таблицы базы прежнего приложения в виде JSON; все значения строками. */
    static JSONObject readDb(File dir, byte[] bytes) throws Exception {
        File file = File.createTempFile("import", ".db3", dir);
        try {
            try (OutputStream o = new FileOutputStream(file)) { o.write(bytes); }
            JSONObject out = new JSONObject();
            try (SQLiteDatabase db = SQLiteDatabase.openDatabase(file.getPath(), null,
                    SQLiteDatabase.OPEN_READWRITE | SQLiteDatabase.NO_LOCALIZED_COLLATORS)) {
                for (String t : new String[]{"cars", "refills", "costs", "incomes", "reminders", "fuels", "expense_types", "currencies"}) {
                    JSONArray rows = new JSONArray();
                    out.put(t, rows);
                    try (Cursor has = db.rawQuery("select 1 from sqlite_master where type='table' and name=?", new String[]{t})) {
                        if (!has.moveToFirst()) continue;
                    }
                    try (Cursor c = db.rawQuery("select * from " + t, null)) {
                        while (c.moveToNext()) {
                            JSONObject row = new JSONObject();
                            for (int i = 0; i < c.getColumnCount(); i++)
                                row.put(c.getColumnName(i), c.isNull(i) ? JSONObject.NULL : c.getString(i));
                            rows.put(row);
                        }
                    }
                }
            }
            return out;
        } finally { SQLiteDatabase.deleteDatabase(file); }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            if (code == SAVE && pending != null) {
                try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                    o.write(pending.getBytes(StandardCharsets.UTF_8));
                }
                pending = null;
                toast("saved");
            } else if (code == OPEN) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    byte[] buf = new byte[8192];
                    for (int n; (n = in.read(buf)) > 0; ) {
                        b.write(buf, 0, n);
                        if (b.size() > MAX) throw new IOException("too big");
                    }
                }
                if (b.size() > 16 && new String(b.toByteArray(), 0, 15, StandardCharsets.US_ASCII).equals("SQLite format 3"))
                    web.evaluateJavascript("appImportDb(" + readDb(getCacheDir(), b.toByteArray()) + ")", null);
                else web.evaluateJavascript("appImport(" + JSONObject.quote(b.toString("UTF-8")) + ")", null);
            }
        } catch (Exception e) { toast("ioerr"); }
    }
}
