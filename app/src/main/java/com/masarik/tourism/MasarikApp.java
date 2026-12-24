package com.masarik.tourism;

import android.app.Application;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Process;
import android.webkit.WebView;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class MasarikApp extends Application {
    private static final String PREFS_NAME = "masarik_crash_diag";
    private static final String KEY_LAST_REPORT = "last_crash_report";
    private static final String KEY_LAST_STEP = "last_startup_step";

    @Override
    protected void attachBaseContext(Context base) {
        super.attachBaseContext(base);
        installCrashHandler(this);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (isCrashProcess()) {
            return;
        }
        installCrashHandler(this);
        recordStep(this, "app_onCreate");
    }

    private static boolean isCrashProcess() {
        try {
            if (Build.VERSION.SDK_INT >= 28) {
                String name = Application.getProcessName();
                return name != null && name.endsWith(":crash");
            }
        } catch (Throwable ignored) {
        }
        return false;
    }

    private static void installCrashHandler(final Context context) {
        if (isCrashProcess()) {
            return;
        }
        try {
            final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
            Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
                @Override
                public void uncaughtException(Thread thread, Throwable throwable) {
                    try {
                        String report = buildCrashReport(
                            context,
                            thread != null ? thread.getName() : "unknown",
                            throwable
                        );
                        saveCrashReport(context, report);
                        Intent crashIntent = new Intent(context, CrashActivity.class);
                        crashIntent.putExtra(CrashActivity.EXTRA_REPORT, report);
                        crashIntent.addFlags(
                            Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK
                        );
                        context.startActivity(crashIntent);
                        Thread.sleep(300L);
                    } catch (Throwable ignored) {
                        try {
                            if (previous != null) {
                                previous.uncaughtException(thread, throwable);
                            }
                        } catch (Throwable ignored2) {
                        }
                    } finally {
                        try {
                            Process.killProcess(Process.myPid());
                            System.exit(10);
                        } catch (Throwable ignored) {
                        }
                    }
                }
            });
        } catch (Throwable ignored) {
        }
    }

    public static void recordStep(Context context, String step) {
        try {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_LAST_STEP, step)
                .commit();
        } catch (Throwable ignored) {
        }
    }

    public static String getLastStep(Context context) {
        try {
            String v = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_LAST_STEP, "none");
            return v != null ? v : "none";
        } catch (Throwable ignored) {
            return "unknown";
        }
    }

    public static void saveCrashReport(Context context, String report) {
        try {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_LAST_REPORT, report)
                .commit();
        } catch (Throwable ignored) {
        }
    }

    public static String getLastCrashReport(Context context) {
        try {
            String v = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_LAST_REPORT, "");
            return v != null ? v : "";
        } catch (Throwable ignored) {
            return "";
        }
    }

    public static void clearLastCrashReport(Context context) {
        try {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .remove(KEY_LAST_REPORT)
                .commit();
        } catch (Throwable ignored) {
        }
    }

    public static String buildCrashReport(Context context, String threadName, Throwable throwable) {
        String trace = "";
        try {
            StringWriter sw = new StringWriter();
            PrintWriter pw = new PrintWriter(sw);
            if (throwable != null) {
                throwable.printStackTrace(pw);
            }
            pw.flush();
            trace = sw.toString();
        } catch (Throwable ignored) {
        }

        String webViewInfo = "unavailable";
        try {
            android.content.pm.PackageInfo pkg = WebView.getCurrentWebViewPackage();
            if (pkg != null) {
                webViewInfo = pkg.packageName + " (" + pkg.versionName + ")";
            } else {
                webViewInfo = "null";
            }
        } catch (Throwable ignored) {
        }

        String timestamp;
        try {
            timestamp = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date());
        } catch (Throwable ignored) {
            timestamp = String.valueOf(System.currentTimeMillis());
        }

        String exClass = throwable != null ? throwable.getClass().getName() : "Unknown";
        String exMsg = throwable != null ? String.valueOf(throwable.getMessage()) : "";

        return "=== Masarik Tourism Crash Report ===\n"
            + "Time: " + timestamp + "\n"
            + "Device: " + Build.MANUFACTURER + " " + Build.MODEL + "\n"
            + "Android: " + Build.VERSION.RELEASE + " (SDK " + Build.VERSION.SDK_INT + ")\n"
            + "WebView: " + webViewInfo + "\n"
            + "Thread: " + threadName + "\n"
            + "Last Step: " + getLastStep(context) + "\n"
            + "Exception: " + exClass + ": " + exMsg + "\n\n"
            + trace;
    }
}
