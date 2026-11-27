package com.keykeep.authenticator;

import android.content.pm.InstallSourceInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Reports which store installed the app. Keykeep Plus uses Google Play Billing when the app came
 * from Google Play (required by Play policy) and Stripe-based web checkout otherwise.
 */
@CapacitorPlugin(name = "InstallSource")
public class InstallSourcePlugin extends Plugin {
    @PluginMethod
    public void getInstaller(PluginCall call) {
        String installer = null;
        try {
            PackageManager pm = getContext().getPackageManager();
            String pkg = getContext().getPackageName();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                InstallSourceInfo info = pm.getInstallSourceInfo(pkg);
                installer = info.getInstallingPackageName();
            } else {
                installer = pm.getInstallerPackageName(pkg);
            }
        } catch (Exception ignored) {
            // Unknown installer: treat as a sideloaded install.
        }
        JSObject result = new JSObject();
        result.put("installer", installer);
        result.put("fromPlayStore", "com.android.vending".equals(installer));
        call.resolve(result);
    }
}
