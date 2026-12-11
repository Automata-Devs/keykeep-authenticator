package com.keykeep.authenticator;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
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
 * Tapping the notification opens Keykeep.
 */
@CapacitorPlugin(
    name = "Notify",
    permissions = @Permission(alias = "display", strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class NotifyPlugin extends Plugin {
    private static final String CHANNEL = "updates";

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
        Context context = getContext();
        if (!"granted".equals(state())) {
            call.reject("Notifications are not allowed.");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, call.getString("channel", "Updates"), NotificationManager.IMPORTANCE_DEFAULT);
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel); // also renames it after a language change
        }
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open != null) open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int id = call.getInt("id", 1);
        String body = call.getString("body", "");
        NotificationCompat.Builder notification = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_keykeep)
            .setColor(0xFFFF5A36)
            .setContentTitle(call.getString("title", ""))
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true);
        if (open != null) {
            notification.setContentIntent(PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        try {
            NotificationManagerCompat.from(context).notify(id, notification.build());
            call.resolve();
        } catch (SecurityException e) {
            call.reject("Notifications are not allowed.", e);
        }
    }
}
