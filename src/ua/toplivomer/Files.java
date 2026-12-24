package ua.toplivomer;

import android.content.Context;
import android.database.Cursor;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.util.Base64;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** Автоматическая копия и фото чеков. */
class Files {
    /** Перезаписывает файл и сверяет прочитанное с записанным. */
    static boolean write(Context c, Uri uri, String data) {
        byte[] b = data.getBytes(StandardCharsets.UTF_8);
        try {
            try (OutputStream o = c.getContentResolver().openOutputStream(uri, "wt")) { o.write(b); }
            try (InputStream in = c.getContentResolver().openInputStream(uri)) { return Arrays.equals(b, read(in)); }
        } catch (Exception e) { return false; }
    }

    static String name(Context c, Uri uri) {
        try (Cursor q = c.getContentResolver().query(uri, new String[]{"_display_name"}, null, null, null)) {
            if (q != null && q.moveToFirst() && q.getString(0) != null) return q.getString(0);
        } catch (RuntimeException ignored) { }
        return "toplivomer-auto.json";
    }

    private static byte[] read(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    // noBackup: крупные фото не должны вытеснить записи из системной копии Android (предел 25 МБ).
    private static File file(Context c, String name) {
        if (name == null || !name.matches("\\w{1,30}\\.jpg")) return null;
        File d = new File(c.getNoBackupFilesDir(), "photos");
        d.mkdirs();
        return new File(d, name);
    }

    /** Уменьшает снимок до 1400 точек и кладёт в папку приложения. Пустая строка при ошибке. */
    static String addPhoto(Context c, Uri uri) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = c.getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, o); }
            int side = Math.max(o.outWidth, o.outHeight);
            if (side <= 0) return "";
            o = new BitmapFactory.Options();
            for (o.inSampleSize = 1; side / (o.inSampleSize * 2) >= 1400; ) o.inSampleSize *= 2;
            Bitmap b;
            try (InputStream in = c.getContentResolver().openInputStream(uri)) { b = BitmapFactory.decodeStream(in, null, o); }
            if (b == null) return "";
            int turn = 0;
            try (InputStream in = c.getContentResolver().openInputStream(uri)) {
                int e = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
                turn = e == 6 ? 90 : e == 3 ? 180 : e == 8 ? 270 : 0;
            } catch (IOException ignored) { }
            Matrix m = new Matrix();
            float k = Math.min(1f, 1400f / Math.max(b.getWidth(), b.getHeight()));
            m.postScale(k, k);
            m.postRotate(turn);
            b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
            String name = "p" + System.currentTimeMillis() + ".jpg";
            try (OutputStream out = new FileOutputStream(file(c, name))) { if (!b.compress(Bitmap.CompressFormat.JPEG, 78, out)) return ""; }
            return name;
        } catch (Exception | OutOfMemoryError e) { return ""; }
    }

    static String photo(Context c, String name) {
        File f = file(c, name);
        if (f == null || !f.isFile()) return "";
        try (InputStream in = new FileInputStream(f)) { return "data:image/jpeg;base64," + Base64.encodeToString(read(in), Base64.NO_WRAP); }
        catch (IOException e) { return ""; }
    }

    static void delete(Context c, String name) { File f = file(c, name); if (f != null) f.delete(); }
}
