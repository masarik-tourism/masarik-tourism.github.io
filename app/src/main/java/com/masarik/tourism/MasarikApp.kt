package com.masarik.tourism

import android.app.Application
import android.content.Context
import android.content.Intent
import android.os.Build
import android.webkit.WebView
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MasarikApp : Application() {

    override fun onCreate() {
        super.onCreate()
        val isCrashProcess = try {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                getProcessName().endsWith(":crash")
        } catch (_: Throwable) {
            false
        }
        if (isCrashProcess) return

        recordStep(this, "app_onCreate")

        val previousHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            try {
                val report = buildCrashReport(this, thread.name, throwable)
                saveCrashReport(this, report)

                val crashIntent = Intent(this, CrashActivity::class.java).apply {
                    putExtra(CrashActivity.EXTRA_REPORT, report)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                }
                startActivity(crashIntent)
                Thread.sleep(300)
            } catch (_: Throwable) {
                try {
                    previousHandler?.uncaughtException(thread, throwable)
                } catch (_: Throwable) {
                }
            } finally {
                try {
                    android.os.Process.killProcess(android.os.Process.myPid())
                    kotlin.system.exitProcess(10)
                } catch (_: Throwable) {
                }
            }
        }
    }

    companion object {
        private const val PREFS_NAME = "masarik_crash_diag"
        private const val KEY_LAST_REPORT = "last_crash_report"
        private const val KEY_LAST_STEP = "last_startup_step"

        fun recordStep(context: Context, step: String) {
            try {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LAST_STEP, step)
                    .commit()
            } catch (_: Throwable) {
            }
        }

        fun getLastStep(context: Context): String {
            return try {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .getString(KEY_LAST_STEP, "none") ?: "none"
            } catch (_: Throwable) {
                "unknown"
            }
        }

        fun saveCrashReport(context: Context, report: String) {
            try {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LAST_REPORT, report)
                    .commit()
            } catch (_: Throwable) {
            }
        }

        fun getLastCrashReport(context: Context): String {
            return try {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .getString(KEY_LAST_REPORT, "") ?: ""
            } catch (_: Throwable) {
                ""
            }
        }

        fun clearLastCrashReport(context: Context) {
            try {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .remove(KEY_LAST_REPORT)
                    .commit()
            } catch (_: Throwable) {
            }
        }

        fun buildCrashReport(context: Context, threadName: String, throwable: Throwable): String {
            val sw = StringWriter()
            val pw = PrintWriter(sw)
            throwable.printStackTrace(pw)
            pw.flush()

            val webViewInfo = try {
                val pkg = WebView.getCurrentWebViewPackage()
                if (pkg != null) "${pkg.packageName} (${pkg.versionName})" else "null"
            } catch (_: Throwable) {
                "unavailable"
            }

            val timestamp = try {
                SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())
            } catch (_: Throwable) {
                System.currentTimeMillis().toString()
            }

            return buildString {
                appendLine("=== Masarik Tourism Crash Report ===")
                appendLine("Time: $timestamp")
                appendLine("Device: ${Build.MANUFACTURER} ${Build.MODEL}")
                appendLine("Android: ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
                appendLine("WebView: $webViewInfo")
                appendLine("Thread: $threadName")
                appendLine("Last Step: ${getLastStep(context)}")
                appendLine("Exception: ${throwable.javaClass.name}: ${throwable.message}")
                appendLine()
                appendLine(sw.toString())
            }
        }
    }
}
