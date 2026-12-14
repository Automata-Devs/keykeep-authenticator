package com.keykeep.authenticator;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * Checks GitHub about every hour while Keykeep is closed, so the "Update available" and "Terms updated"
 * notifications arrive without opening the app. Android runs it only with a network connection and
 * may delay it to save battery. The app passes the notification texts (in the user's language) and
 * the dates of the terms the user agreed to (NotifyPlugin.remember); nothing else is read or sent.
 */
public class BackgroundCheckWorker extends Worker {
    private static final String WORK = "keykeep-background-check";
    private static final Pattern LAST_UPDATED = Pattern.compile("Last updated:\\s*([^*\\n]+)");

    public BackgroundCheckWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    /** Called at every app start; UPDATE keeps the timing of a running schedule but applies a new interval (installs from 0.7.1.1 ran every 6 hours). */
    public static void schedule(Context context) {
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(BackgroundCheckWorker.class, 1, TimeUnit.HOURS)
            .setConstraints(constraints)
            .build();
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, request);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        if (!NotifyPlugin.allowed(context)) return Result.success();
        SharedPreferences prefs = NotifyPlugin.prefs(context);
        try {
            JSONObject config = new JSONObject(read(context.getAssets().open("public/data/app.config.json")));
            String repo = config.getJSONObject("updates").getString("githubRepo");
            String current = config.getJSONObject("app").getString("version");
            if (config.getJSONObject("features").optBoolean("updates", true)) checkUpdate(context, prefs, repo, current);
            checkDocument(context, prefs, repo, "terms", "TERMS.md", 2);
            checkDocument(context, prefs, repo, "privacy", "PRIVACY.md", 3);
        } catch (Exception e) {
            // Offline, GitHub unreachable or rate-limited: try again at the next run.
        }
        return Result.success();
    }

    private void checkUpdate(Context context, SharedPreferences prefs, String repo, String current) throws Exception {
        JSONObject release = new JSONObject(get("https://api.github.com/repos/" + repo + "/releases/latest"));
        String latest = release.optString("tag_name", "").replaceFirst("^[vV]", "");
        if (latest.isEmpty() || compareVersions(latest, current) <= 0) return;
        String title = prefs.getString("text.update", "Update available");
        String body = prefs.getString("text.updateInfo", "Version {version} — you have {current}")
            .replace("{version}", latest).replace("{current}", current);
        NotifyPlugin.post(context, 1, "update:" + latest, title, body);
    }

    private void checkDocument(Context context, SharedPreferences prefs, String repo, String name, String file, int id) throws Exception {
        String accepted = prefs.getString("accepted." + name, null);
        if (accepted == null) return; // not agreed yet: the app asks on first use
        Matcher date = LAST_UPDATED.matcher(get("https://raw.githubusercontent.com/" + repo + "/main/" + file));
        if (!date.find() || date.group(1).trim().equals(accepted)) return;
        String title = prefs.getString("text." + name, "terms".equals(name) ? "Terms of Service updated" : "Privacy Policy updated");
        String body = prefs.getString("text.legal", "We've updated this document. Please read it and agree to keep using Keykeep.");
        NotifyPlugin.post(context, id, name + ":" + date.group(1).trim(), title, body);
    }

    /** -1, 0 or 1, comparing "1.2.3" style versions, like compareVersions() in updates.js. */
    static int compareVersions(String a, String b) {
        String[] x = a.split("-")[0].split("\\."), y = b.split("-")[0].split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? number(x[i]) : 0, q = i < y.length ? number(y[i]) : 0;
            if (p != q) return p > q ? 1 : -1;
        }
        return 0;
    }

    private static int number(String s) {
        try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return 0; }
    }

    private static String get(String url) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(15000);
        connection.setRequestProperty("Accept", "application/vnd.github+json");
        connection.setRequestProperty("User-Agent", "Keykeep");
        try {
            if (connection.getResponseCode() != 200) throw new Exception("HTTP " + connection.getResponseCode());
            return read(connection.getInputStream());
        } finally {
            connection.disconnect();
        }
    }

    private static String read(InputStream in) throws Exception {
        try (InputStream stream = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            for (int n; (n = stream.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
}
