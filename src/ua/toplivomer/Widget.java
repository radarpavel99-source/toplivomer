package ua.toplivomer;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;

/** Виджет: запас хода и кнопка заправки. Данные присылает страница при каждом сохранении. */
public class Widget extends AppWidgetProvider {
    static void save(Context c, String data) {
        SharedPreferences p = c.getSharedPreferences("app", 0);
        if (data.equals(p.getString("widget", ""))) return;
        p.edit().putString("widget", data).commit();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m != null) m.updateAppWidget(new ComponentName(c, Widget.class), view(c));
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { m.updateAppWidget(ids, view(c)); }

    static RemoteViews view(Context c) {
        JSONObject o;
        try { o = new JSONObject(c.getSharedPreferences("app", 0).getString("widget", "{}")); } catch (JSONException e) { o = new JSONObject(); }
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.name, o.optString("name", "Топливомер"));
        v.setTextViewText(R.id.big, o.optString("big", "—"));
        v.setTextViewText(R.id.sub, o.optString("sub", ""));
        v.setTextViewText(R.id.fill, o.optString("btn", c.getString(R.string.fill)));
        v.setOnClickPendingIntent(R.id.root, open(c, 6, null));
        v.setOnClickPendingIntent(R.id.fill, open(c, 7, "fill"));
        return v;
    }

    private static PendingIntent open(Context c, int id, String what) {
        return PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class).putExtra("open", what), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
