package ua.toplivomer;

import android.annotation.SuppressLint;
import android.bluetooth.*;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.json.*;

/** Последовательный порт Bluetooth (SPP) для спаренного ELM327. */
@SuppressLint("MissingPermission")
class Bt {
    interface Events { void on(String event, String data); }
    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final Events events;
    private volatile BluetoothSocket socket;
    private volatile int session;

    Bt(Events e) { events = e; }

    /** Список спаренных устройств, либо "perm" / "off". */
    String devices(Context c) {
        if (Build.VERSION.SDK_INT >= 31 && c.checkSelfPermission("android.permission.BLUETOOTH_CONNECT") != PackageManager.PERMISSION_GRANTED) return "perm";
        BluetoothAdapter a = BluetoothAdapter.getDefaultAdapter();
        if (a == null) return "[]";
        if (!a.isEnabled()) return "off";
        JSONArray out = new JSONArray();
        try {
            for (BluetoothDevice d : a.getBondedDevices())
                if (d.getType() != BluetoothDevice.DEVICE_TYPE_LE)
                    out.put(new JSONObject().put("name", d.getName() == null ? d.getAddress() : d.getName()).put("addr", d.getAddress()));
        } catch (JSONException e) { return "[]"; }
        return out.toString();
    }

    void connect(String addr) {
        close();
        final int my = session;
        new Thread(() -> {
            BluetoothSocket s = null;
            // Копии ELM327 часто принимают только один из трёх способов.
            for (int way = 0; way < 3 && s == null && my == session; way++) {
                BluetoothSocket t = null;
                try {
                    BluetoothDevice d = BluetoothAdapter.getDefaultAdapter().getRemoteDevice(addr);
                    t = way == 0 ? d.createRfcommSocketToServiceRecord(SPP) : way == 1 ? d.createInsecureRfcommSocketToServiceRecord(SPP)
                        : (BluetoothSocket) d.getClass().getMethod("createRfcommSocket", int.class).invoke(d, 1);
                    socket = t;
                    t.connect();
                    s = t;
                } catch (Exception e) { quiet(t); }
            }
            if (my != session) { quiet(s); return; }
            if (s == null) { events.on("fail", ""); return; }
            socket = s;
            events.on("open", "");
            try {
                InputStream in = s.getInputStream();
                byte[] b = new byte[1024];
                for (int n; (n = in.read(b)) > 0; ) if (my == session) events.on("data", new String(b, 0, n, StandardCharsets.ISO_8859_1));
            } catch (IOException ignored) { }
            quiet(s);
            if (my == session) events.on("closed", "");
        }, "elm").start();
    }

    void send(String text) {
        BluetoothSocket s = socket;
        try { if (s != null) s.getOutputStream().write(text.getBytes(StandardCharsets.US_ASCII)); }
        catch (IOException e) { quiet(s); }
    }

    synchronized void close() { session++; quiet(socket); socket = null; }

    private static void quiet(Closeable c) { try { if (c != null) c.close(); } catch (IOException ignored) { } }
}
