package com.keykeep.authenticator;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Switches the launcher icon by enabling one <activity-alias> ("IconDefault", "IconSpring", ...)
 * and disabling the others. The aliases are declared in AndroidManifest.xml.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {
    private static final String[] ICONS = {
        "default", "spring", "summer", "autumn", "winter",
        "midnight", "ocean", "lavender", "mint", "rose", "sunset", "graphite"
    };

    private ComponentName alias(String id) {
        Context context = getContext();
        String name = "Icon" + Character.toUpperCase(id.charAt(0)) + id.substring(1);
        return new ComponentName(context.getPackageName(), context.getPackageName() + "." + name);
    }

    @PluginMethod
    public void getIcon(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        String current = "default";
        for (String id : ICONS) {
            int state = pm.getComponentEnabledSetting(alias(id));
            boolean enabled = state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                || (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && id.equals("default"));
            if (enabled) { current = id; break; }
        }
        JSObject result = new JSObject();
        result.put("id", current);
        call.resolve(result);
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        String target = call.getString("id", "default");
        boolean known = false;
        for (String id : ICONS) if (id.equals(target)) known = true;
        if (!known) { call.reject("Unknown icon: " + target); return; }

        PackageManager pm = getContext().getPackageManager();
        // Enable the new icon first so the app always has a launcher entry.
        pm.setComponentEnabledSetting(alias(target), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String id : ICONS) {
            if (id.equals(target)) continue;
            pm.setComponentEnabledSetting(alias(id), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
        JSObject result = new JSObject();
        result.put("id", target);
        call.resolve(result);
    }
}
