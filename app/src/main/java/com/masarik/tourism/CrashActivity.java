package com.masarik.tourism;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

public class CrashActivity extends Activity {
    public static final String EXTRA_REPORT = "extra_crash_report";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        String report = null;
        Intent intent = getIntent();
        if (intent != null) {
            report = intent.getStringExtra(EXTRA_REPORT);
        }
        if (report == null || report.trim().isEmpty()) {
            report = MasarikApp.getLastCrashReport(this);
        }
        if (report == null || report.trim().isEmpty()) {
            report = "لا توجد تفاصيل مسجّلة للخطأ.";
        }
        final String finalReport = report;

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#F8FAFC"));
        root.setPadding(dp(16), dp(36), dp(16), dp(24));
        root.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        TextView title = new TextView(this);
        title.setText("تعذر تشغيل التطبيق (تقرير الخطأ)");
        title.setTextColor(Color.parseColor("#991B1B"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleLp.bottomMargin = dp(8);
        root.addView(title, titleLp);

        TextView hint = new TextView(this);
        hint.setText("اضغط على (نسخ التقرير) وأرسله لنا لتحديد سبب الانهيار وإصلاحه فوراً:");
        hint.setTextColor(Color.parseColor("#334155"));
        hint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f);
        hint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams hintLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        hintLp.bottomMargin = dp(12);
        root.addView(hint, hintLp);

        ScrollView scroll = new ScrollView(this);
        GradientDrawable scrollBg = new GradientDrawable();
        scrollBg.setColor(Color.parseColor("#0F172A"));
        scrollBg.setCornerRadius(dp(12));
        scroll.setBackground(scrollBg);
        scroll.setPadding(dp(12), dp(12), dp(12), dp(12));
        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            0,
            1f
        );
        scrollLp.bottomMargin = dp(14);

        TextView reportText = new TextView(this);
        reportText.setText(finalReport);
        reportText.setTextColor(Color.parseColor("#E2E8F0"));
        reportText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f);
        reportText.setTypeface(Typeface.MONOSPACE);
        reportText.setTextIsSelectable(true);
        scroll.addView(reportText);
        root.addView(scroll, scrollLp);

        root.addView(makeButton("نسخ التقرير", "#0F2438", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) {
                        cm.setPrimaryClip(ClipData.newPlainText("Masarik Crash Report", finalReport));
                    }
                    Toast.makeText(CrashActivity.this, "تم نسخ تقرير الخطأ", Toast.LENGTH_SHORT).show();
                } catch (Throwable ignored) {
                }
            }
        }));

        root.addView(makeButton("إعادة تشغيل التطبيق", "#2563EB", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    MasarikApp.clearLastCrashReport(CrashActivity.this);
                    Intent retry = new Intent(CrashActivity.this, MainActivity.class);
                    retry.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                    startActivity(retry);
                    finish();
                } catch (Throwable ignored) {
                }
            }
        }));

        root.addView(makeButton("فتح الموقع في المتصفح", "#25D366", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse("https://masarik-tourism.github.io/"));
                    browser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(browser);
                } catch (Throwable ignored) {
                }
            }
        }));

        setContentView(root);
    }

    private Button makeButton(String label, String bgHex, View.OnClickListener listener) {
        Button btn = new Button(this);
        btn.setText(label);
        btn.setAllCaps(false);
        btn.setTextColor(Color.WHITE);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor(bgHex));
        bg.setCornerRadius(dp(10));
        btn.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(46)
        );
        lp.bottomMargin = dp(8);
        btn.setLayoutParams(lp);
        btn.setOnClickListener(listener);
        return btn;
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }
}
