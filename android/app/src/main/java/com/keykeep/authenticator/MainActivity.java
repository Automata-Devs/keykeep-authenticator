package com.keykeep.authenticator;

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        registerPlugin(PrivacyScreenPlugin.class);
        registerPlugin(AppIconPlugin.class);
        registerPlugin(InstallSourcePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
