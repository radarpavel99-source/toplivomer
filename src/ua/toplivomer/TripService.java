package ua.toplivomer;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;

/** Держит приложение живым, пока пишется поездка: экран выключен или открыт навигатор. */
public class TripService extends Service {
    static volatile boolean on;
    private static volatile String title = "";
    private PowerManager.WakeLock lock;

    static void start(Context c, String head, String text) {
        title = head;
        on = true;
        try { c.startForegroundService(new Intent(c, TripService.class).putExtra("text", text)); }
        catch (RuntimeException e) { on = false; } // запись пойдёт, пока приложение на экране
    }

    static void text(Context c, String text) {
        if (on) c.getSystemService(NotificationManager.class).notify(7, note(c, text));
    }

    /** Громкое предупреждение поверх карты или выключенного экрана. */
    static void alert(Context c, String head, String text) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel("alarm", head.replaceAll(":.*", ""), NotificationManager.IMPORTANCE_HIGH);
        ch.enableVibration(true);
        nm.createNotificationChannel(ch);
        nm.notify(8, new Notification.Builder(c, "alarm").setSmallIcon(R.drawable.trip).setColor(0xffb5321b).setContentTitle(head).setContentText(text)
            .setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, 4, new Intent(c, MainActivity.class).putExtra("open", "trip"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }

    static void stop(Context c) { on = false; c.stopService(new Intent(c, TripService.class)); }

    private static Notification note(Context c, String text) {
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("trip", title, NotificationManager.IMPORTANCE_LOW));
        Intent open = new Intent(c, MainActivity.class).putExtra("open", "trip");
        return new Notification.Builder(c, "trip").setSmallIcon(R.drawable.trip).setColor(0xfff58f1d).setContentTitle(title).setContentText(text)
            .setOngoing(true).setOnlyAlertOnce(true)
            .setContentIntent(PendingIntent.getActivity(c, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build();
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        Notification n = note(this, i == null ? "" : String.valueOf(i.getStringExtra("text")));
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(7, n);
        } catch (RuntimeException e) { on = false; stopSelf(); return START_NOT_STICKY; }
        if (lock == null) {
            lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "toplivomer:trip");
            lock.acquire(12 * 3600_000L);
        }
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() { if (lock != null && lock.isHeld()) lock.release(); on = false; super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
