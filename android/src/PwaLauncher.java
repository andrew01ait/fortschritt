package at.fortschritt.connect;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import java.util.List;

/** Route only to this installation's fixed HTTPS origin. Data stays in the fragment. */
final class PwaLauncher {
    static final String ROOT = "https://fortschritt.endruuu.chatgpt.site/";
    static final String META = "org.chromium.webapk.shell_apk.";
    static final String CHROME = "com.android.chrome";

    private PwaLauncher() {}

    static Intent view(String fragment) {
        return new Intent(Intent.ACTION_VIEW, Uri.parse(ROOT + "#" + fragment))
            .addCategory(Intent.CATEGORY_BROWSABLE)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static boolean matches(ApplicationInfo info) {
        if (info == null || !info.enabled || info.packageName == null
                || !info.packageName.startsWith("org.chromium.webapk.")) return false;
        Bundle metadata = info.metaData;
        if (metadata == null) return false;
        String start = metadata.getString(META + "startUrl");
        String scope = metadata.getString(META + "scope");
        if (start == null || (scope != null && !ROOT.equals(scope))) return false;
        Uri url = Uri.parse(start);
        return ROOT.equals(url.buildUpon().clearQuery().fragment(null).build().toString());
    }

    private static String find(PackageManager pm, Intent query) {
        List<ResolveInfo> handlers = pm.queryIntentActivities(query,
                PackageManager.ResolveInfoFlags.of(PackageManager.GET_META_DATA));
        for (ResolveInfo handler : handlers) {
            if (handler.activityInfo == null || !handler.activityInfo.exported) continue;
            ApplicationInfo app = handler.activityInfo.applicationInfo;
            if (app == null || app.packageName == null
                    || !app.packageName.startsWith("org.chromium.webapk.")) continue;
            if (app.metaData == null) {
                try {
                    app = pm.getApplicationInfo(app.packageName,
                            PackageManager.ApplicationInfoFlags.of(PackageManager.GET_META_DATA));
                } catch (PackageManager.NameNotFoundException gone) {
                    continue;
                }
            }
            if (matches(app)) return app.packageName;
        }
        return null;
    }

    static String installed(PackageManager pm) {
        try {
            // Some Android versions hide non-default handlers for generic web intents.
            // Look up only apps visible to Connect, using the exact WebAPK start URL.
            String pkg = find(pm, view(""));
            if (pkg != null) return pkg;
            return find(pm, new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER));
        } catch (RuntimeException unavailable) {
            return null;
        }
    }

    private static boolean start(Activity activity, Intent intent) {
        try {
            activity.startActivity(intent);
            return true;
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            return false;
        }
    }

    static boolean open(Activity activity, String fragment) {
        String pkg = installed(activity.getPackageManager());
        if (pkg != null && start(activity, view(fragment).setPackage(pkg))) return true;
        // Let Android resolve a registered standalone link handler before using a tab.
        if (start(activity, view(fragment).addFlags(Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER
                | Intent.FLAG_ACTIVITY_REQUIRE_DEFAULT))) return true;
        // Chrome shares origin storage with its WebAPKs. Respect the system fallback if absent.
        if (start(activity, view(fragment).setPackage(CHROME))) return true;
        return start(activity, view(fragment));
    }
}
