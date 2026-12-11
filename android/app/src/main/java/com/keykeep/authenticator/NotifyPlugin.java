package com.keykeep.authenticator;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Shows a normal notification right away (an update is available, the terms changed) on Keykeep's own
 * "Updates and terms" channel. Nothing is scheduled, so Keykeep needs no alarm or reminder permission.
 * Tapping the notification opens Keykeep. While the app is closed, BackgroundCheckWorker checks for the
 * same things; each notification has a key (such as "update:0.7.2"), so it is shown only once.
 */
@CapacitorPlugin(
    name = "Notify",
    permissions = @Permission(alias = "display", strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class NotifyPlugin extends Plugin {
    private static final String CHANNEL = "updates";

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("keykeep.notify", Context.MODE_PRIVATE);
    }

    static boolean allowed(Context context) {
        return NotificationManagerCompat.from(context).areNotificationsEnabled()
            && (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED);
    }

    @Override
    public void load() {
        BackgroundCheckWorker.schedule(getContext());
    }

    /** "granted", "denied", "prompt" or "prompt-with-rationale", like Capacitor's other plugins. */
    private String state() {
        // Before Android 13 notifications need no permission; the user can still turn them off in Settings.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return NotificationManagerCompat.from(getContext()).areNotificationsEnabled() ? "granted" : "denied";
        }
        return getPermissionState("display").toString();
    }

    @Override
    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject result = new JSObject();
        result.put("display", state());
        call.resolve(result);
    }

    @Override
    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState("display") == PermissionState.GRANTED) {
            checkPermissions(call);
        } else {
            requestPermissionForAlias("display", call, "permissionResult");
        }
    }

    @PermissionCallback
    private void permissionResult(PluginCall call) {
        checkPermissions(call);
    }

    @PluginMethod
    public void show(PluginCall call) {
        if (!"granted".equals(state())) {
            call.reject("Notifications are not allowed.");
            return;
        }
        String key = call.getString("key");
        try {
            post(getContext(), call.getInt("id", 1), key, call.getString("title", ""), call.getString("body", ""));
            call.resolve();
        } catch (SecurityException e) {
            call.reject("Notifications are not allowed.", e);
        }
    }

    /**
     * Saves what the background check needs: the dates of the terms the user agreed to, the
     * notification texts and the channel name in the user's language.
     */
    @PluginMethod
    public void remember(PluginCall call) {
        SharedPreferences.Editor edit = prefs(getContext()).edit();
        JSObject accepted = call.getObject("accepted", new JSObject());
        for (String name : new String[] { "terms", "privacy" }) {
            String date = accepted.getString(name);
            if (date != null) edit.putString("accepted." + name, date);
        }
        JSObject texts = call.getObject("texts", new JSObject());
        for (String name : new String[] { "channel", "update", "updateInfo", "terms", "privacy", "legal" }) {
            String text = texts.getString(name);
            if (text != null) edit.putString("text." + name, text);
        }
        edit.apply();
        call.resolve();
    }

    /** Shows the notification, unless one with the same key was shown before. */
    static void post(Context context, int id, String key, String title, String body) {
        SharedPreferences prefs = prefs(context);
        if (key != null && key.equals(prefs.getString("sent." + id, null))) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, prefs.getString("text.channel", "Updates and terms"), NotificationManager.IMPORTANCE_DEFAULT);
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel); // also renames it after a language change
        }
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open != null) open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        NotificationCompat.Builder notification = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_keykeep)
            .setColor(0xFFFF5A36)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true);
        if (open != null) {
            notification.setContentIntent(PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        NotificationManagerCompat.from(context).notify(id, notification.build());
        if (key != null) prefs.edit().putString("sent." + id, key).apply();
    }
}
