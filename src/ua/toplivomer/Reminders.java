package ua.toplivomer;

import android.app.*;
import android.content.*;
import org.json.*;

/** Хранит список напоминаний и держит один системный будильник на ближайшее. */
public class Reminders extends BroadcastReceiver {
    private static final String PREFS = "reminders", CHANNEL = "service";

    static synchronized void save(Context c, String list, String channel) {
        c.getSharedPreferences(PREFS, 0).edit().putString("list", list).putString("channel", channel).commit();
        run(c, false);
    }

    @Override public void onReceive(Context c, Intent i) { run(c, true); }

    private static synchronized void run(Context c, boolean show) {
        SharedPreferences p = c.getSharedPreferences(PREFS, 0);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        JSONArray rest = new JSONArray();
        try {
            JSONArray all = new JSONArray(p.getString("list", "[]"));
            for (int k = 0; k < all.length(); k++) {
                JSONObject o = all.getJSONObject(k);
                long at = o.getLong("at");
                if (at <= now) { if (show) notify(c, o, p.getString("channel", "Топливомер")); else rest.put(o); }
                else { rest.put(o); next = Math.min(next, at); }
            }
        } catch (JSONException e) { return; }
        if (show) p.edit().putString("list", rest.toString()).commit();
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminders.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        am.cancel(pi);
        if (next != Long.MAX_VALUE) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
    }

    private static void notify(Context c, JSONObject o, String channel) throws JSONException {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, channel, NotificationManager.IMPORTANCE_DEFAULT));
        int id = (o.getString("title") + o.getString("text")).hashCode();
        PendingIntent open = PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class).putExtra("open", "rem"),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm.notify(id, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.bell).setColor(0xfff58f1d)
            .setContentTitle(o.getString("title")).setContentText(o.getString("text"))
            .setStyle(new Notification.BigTextStyle().bigText(o.getString("text"))).setContentIntent(open).setAutoCancel(true).build());
    }
}
