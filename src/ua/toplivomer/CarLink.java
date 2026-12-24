package ua.toplivomer;

import android.annotation.SuppressLint;
import android.app.*;
import android.bluetooth.BluetoothDevice;
import android.content.*;

/** Телефон подключился к выбранной магнитоле: предлагает начать запись поездки. */
public class CarLink extends BroadcastReceiver {
    @SuppressLint("MissingPermission")
    @Override public void onReceive(Context c, Intent i) {
        BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
        if (d != null && BluetoothDevice.ACTION_ACL_CONNECTED.equals(i.getAction())) ask(c, d.getAddress());
    }

    static void ask(Context c, String addr) {
        SharedPreferences p = c.getSharedPreferences("app", 0);
        String link = p.getString("link", "");
        if (link.isEmpty() || !link.equals(addr) || TripService.on || MainActivity.shown) return;
        String title = p.getString("linkTitle", "Топливомер");
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("link", title, NotificationManager.IMPORTANCE_HIGH));
        nm.notify(9, new Notification.Builder(c, "link").setSmallIcon(R.drawable.trip).setColor(0xfff58f1d).setContentTitle(title).setContentText(p.getString("linkText", ""))
            .setAutoCancel(true).setTimeoutAfter(15 * 60_000L)
            .setContentIntent(PendingIntent.getActivity(c, 5, new Intent(c, MainActivity.class).putExtra("open", "tripgo"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }
}
