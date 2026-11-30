package com.keykeep.authenticator;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * In-app updates: downloads a new APK from a GitHub release, checks its SHA-256 and opens
 * Android's installer. Android itself refuses the update unless it is signed with the same key.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final long MAX_BYTES = 200L * 1024 * 1024;

    /** True if the user has allowed Keykeep to install apps (always true before Android 8). */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", canRequestInstalls());
        call.resolve(result);
    }

    /** Opens the system screen where the user allows Keykeep to install apps. */
    @PluginMethod
    public void openInstallPermission(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) { call.resolve(); return; }
        Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName()));
        activity.startActivity(intent);
        call.resolve();
    }

    /** Options: url (https://github.com/.../releases/download/...), sha256 (hex), fileName. */
    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        String sha256 = call.getString("sha256");
        String fileName = call.getString("fileName", "update.apk");
        if (url == null || !url.startsWith("https://github.com/") || !url.contains("/releases/download/")) {
            call.reject("Only GitHub release downloads are allowed.", "bad-url");
            return;
        }
        if (sha256 == null || !sha256.matches("(?i)[0-9a-f]{64}")) {
            call.reject("The update has no valid checksum.", "no-checksum");
            return;
        }
        if (!canRequestInstalls()) {
            call.reject("Allow Keykeep to install apps first.", "needs-permission");
            return;
        }
        String safeName = fileName.replaceAll("[^A-Za-z0-9._-]", "_");
        new Thread(() -> {
            File dir = new File(getContext().getCacheDir(), "updates");
            File apk = new File(dir, safeName.endsWith(".apk") ? safeName : safeName + ".apk");
            try {
                dir.mkdirs();
                File[] old = dir.listFiles(); // remove earlier downloads
                if (old != null) for (File f : old) f.delete();
                String actual = download(url, apk);
                if (!actual.equalsIgnoreCase(sha256)) {
                    apk.delete();
                    call.reject("The download doesn't match the published checksum.", "checksum-mismatch");
                    return;
                }
                install(apk);
                call.resolve();
            } catch (Exception e) {
                apk.delete();
                call.reject("The update couldn't be downloaded.", "download-failed", e);
            }
        }).start();
    }

    private boolean canRequestInstalls() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** Downloads to `target` (following GitHub's https redirects) and returns the SHA-256 in hex. */
    private String download(String url, File target) throws Exception {
        HttpURLConnection connection = null;
        try {
            URL current = new URL(url);
            for (int redirects = 0; ; redirects++) {
                connection = (HttpURLConnection) current.openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                connection.setRequestProperty("Accept", "application/octet-stream");
                int status = connection.getResponseCode();
                if (status >= 300 && status < 400) {
                    String location = connection.getHeaderField("Location");
                    connection.disconnect();
                    if (location == null || redirects >= 5) throw new Exception("Too many redirects");
                    current = new URL(current, location);
                    if (!"https".equals(current.getProtocol())) throw new Exception("Insecure redirect");
                    continue;
                }
                if (status != 200) throw new Exception("HTTP " + status);
                break;
            }
            long total = connection.getContentLengthLong();
            if (total > MAX_BYTES) throw new Exception("File too large");
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long done = 0;
            int lastPercent = -1;
            try (InputStream in = connection.getInputStream(); FileOutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    done += read;
                    if (done > MAX_BYTES) throw new Exception("File too large");
                    digest.update(buffer, 0, read);
                    out.write(buffer, 0, read);
                    int percent = total > 0 ? (int) (done * 100 / total) : -1;
                    if (percent != lastPercent) {
                        lastPercent = percent;
                        JSObject progress = new JSObject();
                        progress.put("percent", percent);
                        notifyListeners("downloadProgress", progress);
                    }
                }
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
            return hex.toString();
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void install(File apk) {
        Activity activity = getActivity();
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        if (activity != null) activity.startActivity(intent);
        else getContext().startActivity(intent);
    }
}
