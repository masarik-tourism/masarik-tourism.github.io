package com.masarik.tourism;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.util.Locale;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private static final String HOME_URL = "https://masarik-tourism.github.io/";
    private static final String WHATSAPP_URL = "https://wa.me/201128440008";
    private static final int REQUEST_FILE_CHOOSER = 1001;
    private static final Pattern DOWNLOAD_PATTERN = Pattern.compile(
        "\\.(apk|pdf|zip|rar|7z|doc|docx|xls|xlsx|csv)(\\?|#|$)",
        Pattern.CASE_INSENSITIVE
    );

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout errorLayout;
    private ValueCallback<Uri[]> fileUploadCallback;

    public static class AndroidBridge {
        private final Context context;

        public AndroidBridge(Context context) {
            this.context = context;
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (url == null || url.trim().isEmpty()) {
                return;
            }
            openExternal(context, url);
        }

        @JavascriptInterface
        public boolean hasNotificationPermission() {
            return MasarikNotificationHelper.hasPermission(context);
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            // Kept safe and non-blocking on startup
        }

        @JavascriptInterface
        public String getNativeFcmToken() {
            return "";
        }

        @JavascriptInterface
        public void refreshNativeFcmToken() {
        }

        @JavascriptInterface
        public void showNativeNotification(
            String title,
            String body,
            String role,
            String action,
            String phone
        ) {
            MasarikNotificationHelper.showNotification(context, title, body, role, action, phone);
        }

        @JavascriptInterface
        public void showNotification(String title, String body) {
            MasarikNotificationHelper.showNotification(context, title, body);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        MasarikApp.recordStep(this, "main_before_super");
        super.onCreate(savedInstanceState);
        MasarikApp.recordStep(this, "main_after_super");

        try {
            final FrameLayout root = new FrameLayout(this);
            root.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            ));
            root.setBackgroundColor(Color.WHITE);

            try {
                root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                    @Override
                    public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                        try {
                            int left = insets.getSystemWindowInsetLeft();
                            int top = insets.getSystemWindowInsetTop();
                            int right = insets.getSystemWindowInsetRight();
                            int bottom = insets.getSystemWindowInsetBottom();
                            v.setPadding(left, top, right, bottom);
                        } catch (Throwable ignored) {
                        }
                        return insets;
                    }
                });
            } catch (Throwable ignored) {
            }

            ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
            bar.setMax(100);
            bar.setProgress(0);
            bar.setVisibility(View.VISIBLE);
            progressBar = bar;

            LinearLayout err = buildErrorView();
            err.setVisibility(View.GONE);
            errorLayout = err;

            WebView wv = createConfiguredWebView();
            if (wv != null) {
                webView = wv;
                root.addView(wv, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                ));
                MasarikApp.recordStep(this, "webview_created");
                try {
                    wv.loadUrl(HOME_URL);
                    MasarikApp.recordStep(this, "webview_load_called");
                } catch (Throwable t) {
                    MasarikApp.saveCrashReport(
                        this,
                        MasarikApp.buildCrashReport(this, "loadUrl", t)
                    );
                    showErrorState();
                }
            } else {
                bar.setVisibility(View.GONE);
                err.setVisibility(View.VISIBLE);
            }

            root.addView(bar, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                dp(3),
                Gravity.TOP
            ));
            root.addView(err, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            ));

            setContentView(root);
            MasarikApp.recordStep(this, "main_content_set");
        } catch (Throwable t) {
            try {
                String report = MasarikApp.buildCrashReport(this, "MainActivity.onCreate", t);
                MasarikApp.saveCrashReport(this, report);
                Intent crashIntent = new Intent(this, CrashActivity.class);
                crashIntent.putExtra(CrashActivity.EXTRA_REPORT, report);
                startActivity(crashIntent);
                finish();
            } catch (Throwable ignored) {
                try {
                    setContentView(buildErrorView());
                } catch (Throwable ignored2) {
                }
            }
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private WebView createConfiguredWebView() {
        try {
            WebView wv = new WebView(this);
            wv.setLayoutParams(new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            ));

            try {
                WebSettings settings = wv.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                settings.setDatabaseEnabled(true);
                settings.setAllowFileAccess(true);
                settings.setUseWideViewPort(true);
                settings.setLoadWithOverviewMode(true);
                settings.setBuiltInZoomControls(false);
                settings.setDisplayZoomControls(false);
                settings.setCacheMode(WebSettings.LOAD_DEFAULT);
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
                try {
                    String ua = settings.getUserAgentString();
                    if (ua == null) {
                        ua = "";
                    }
                    settings.setUserAgentString((ua + " MasarikApp/1.0.1").trim());
                } catch (Throwable ignored) {
                }
            } catch (Throwable ignored) {
            }

            try {
                wv.addJavascriptInterface(new AndroidBridge(this), "AndroidBridge");
            } catch (Throwable ignored) {
            }

            try {
                wv.setDownloadListener(new DownloadListener() {
                    @Override
                    public void onDownloadStart(
                        String url,
                        String userAgent,
                        String contentDisposition,
                        String mimeType,
                        long contentLength
                    ) {
                        openExternal(MainActivity.this, url);
                    }
                });
            } catch (Throwable ignored) {
            }

            wv.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    try {
                        if (request == null || request.getUrl() == null) {
                            return false;
                        }
                        return handleNavigation(request.getUrl());
                    } catch (Throwable ignored) {
                        return false;
                    }
                }

                @Override
                public void onPageStarted(WebView view, String url, Bitmap favicon) {
                    super.onPageStarted(view, url, favicon);
                    try {
                        if (errorLayout != null) {
                            errorLayout.setVisibility(View.GONE);
                        }
                        if (progressBar != null) {
                            progressBar.setVisibility(View.VISIBLE);
                        }
                    } catch (Throwable ignored) {
                    }
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                    try {
                        MasarikApp.recordStep(MainActivity.this, "page_finished");
                        if (progressBar != null) {
                            progressBar.setVisibility(View.GONE);
                        }
                    } catch (Throwable ignored) {
                    }
                }

                @Override
                public void onReceivedError(
                    WebView view,
                    WebResourceRequest request,
                    WebResourceError error
                ) {
                    super.onReceivedError(view, request, error);
                    try {
                        if (request != null && request.isForMainFrame()) {
                            showErrorState();
                        }
                    } catch (Throwable ignored) {
                    }
                }

                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    try {
                        boolean didCrash = detail != null && Build.VERSION.SDK_INT >= 26 && detail.didCrash();
                        MasarikApp.saveCrashReport(
                            MainActivity.this,
                            "WebView RenderProcessGone: didCrash=" + didCrash
                        );
                        if (view != null && view.getParent() instanceof ViewGroup) {
                            ((ViewGroup) view.getParent()).removeView(view);
                            view.destroy();
                        }
                        webView = null;
                        showErrorState();
                    } catch (Throwable ignored) {
                    }
                    return true;
                }
            });

            wv.setWebChromeClient(new WebChromeClient() {
                @Override
                public void onProgressChanged(WebView view, int newProgress) {
                    try {
                        if (progressBar != null) {
                            progressBar.setProgress(newProgress);
                            if (newProgress >= 100) {
                                progressBar.setVisibility(View.GONE);
                            }
                        }
                    } catch (Throwable ignored) {
                    }
                }

                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            try {
                                if (request != null) {
                                    request.grant(request.getResources());
                                }
                            } catch (Throwable ignored) {
                                try {
                                    if (request != null) {
                                        request.deny();
                                    }
                                } catch (Throwable ignored2) {
                                }
                            }
                        }
                    });
                }

                @Override
                public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams
                ) {
                    try {
                        if (fileUploadCallback != null) {
                            fileUploadCallback.onReceiveValue(null);
                        }
                        fileUploadCallback = filePathCallback;
                        Intent chooserIntent = null;
                        if (fileChooserParams != null) {
                            chooserIntent = fileChooserParams.createIntent();
                        }
                        if (chooserIntent == null) {
                            chooserIntent = new Intent(Intent.ACTION_GET_CONTENT);
                            chooserIntent.addCategory(Intent.CATEGORY_OPENABLE);
                            chooserIntent.setType("*/*");
                        }
                        startActivityForResult(chooserIntent, REQUEST_FILE_CHOOSER);
                        return true;
                    } catch (Throwable ignored) {
                        try {
                            if (fileUploadCallback != null) {
                                fileUploadCallback.onReceiveValue(null);
                            }
                        } catch (Throwable ignored2) {
                        }
                        fileUploadCallback = null;
                        return false;
                    }
                }
            });

            return wv;
        } catch (Throwable t) {
            try {
                MasarikApp.saveCrashReport(
                    this,
                    MasarikApp.buildCrashReport(this, "createConfiguredWebView", t)
                );
            } catch (Throwable ignored) {
            }
            return null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_FILE_CHOOSER) {
            try {
                ValueCallback<Uri[]> cb = fileUploadCallback;
                fileUploadCallback = null;
                if (cb != null) {
                    Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                    cb.onReceiveValue(results);
                }
            } catch (Throwable ignored) {
                try {
                    if (fileUploadCallback != null) {
                        fileUploadCallback.onReceiveValue(null);
                    }
                } catch (Throwable ignored2) {
                }
                fileUploadCallback = null;
            }
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        try {
            if (webView != null && webView.canGoBack()) {
                webView.goBack();
                return;
            }
        } catch (Throwable ignored) {
        }
        super.onBackPressed();
    }

    private boolean handleNavigation(Uri uri) {
        String url = uri.toString();
        String lower = url.toLowerCase(Locale.US);
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.US) : "";

        if (lower.contains("/releases/download/")
            || lower.contains("/releases/latest/download/")
            || DOWNLOAD_PATTERN.matcher(url).find()) {
            openExternal(this, url);
            return true;
        }

        if ("intent".equals(scheme) || lower.startsWith("intent:")) {
            try {
                Intent parsed = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                parsed.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(parsed);
            } catch (Throwable ignored) {
            }
            return true;
        }

        if (lower.startsWith("tel:")
            || lower.startsWith("sms:")
            || lower.startsWith("smsto:")
            || lower.startsWith("mailto:")
            || lower.startsWith("whatsapp:")
            || lower.startsWith("https://wa.me/")
            || lower.startsWith("http://wa.me/")
            || lower.contains("://api.whatsapp.com/")
            || lower.contains("://chat.whatsapp.com/")) {
            openExternal(this, url);
            return true;
        }

        if (!scheme.isEmpty()
            && !"http".equals(scheme)
            && !"https".equals(scheme)
            && !"about".equals(scheme)
            && !"data".equals(scheme)
            && !"blob".equals(scheme)
            && !"javascript".equals(scheme)
            && !"file".equals(scheme)) {
            openExternal(this, url);
            return true;
        }

        return false;
    }

    private LinearLayout buildErrorView() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.parseColor("#F8FAFC"));
        layout.setPadding(dp(24), dp(24), dp(24), dp(24));

        TextView title = new TextView(this);
        title.setText("مسارك للإنجاز السياحي");
        title.setTextColor(Color.parseColor("#0F2438"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleLp.bottomMargin = dp(10);
        layout.addView(title, titleLp);

        TextView msg = new TextView(this);
        msg.setText("تعذر تحميل الصفحة داخل التطبيق. يمكنك إعادة المحاولة أو فتح الموقع في المتصفح.");
        msg.setTextColor(Color.parseColor("#475569"));
        msg.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f);
        msg.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams msgLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        msgLp.bottomMargin = dp(20);
        layout.addView(msg, msgLp);

        layout.addView(makeBtn("إعادة المحاولة", "#0F2438", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    if (errorLayout != null) {
                        errorLayout.setVisibility(View.GONE);
                    }
                    if (progressBar != null) {
                        progressBar.setVisibility(View.VISIBLE);
                    }
                    if (webView != null) {
                        webView.loadUrl(HOME_URL);
                    } else {
                        recreate();
                    }
                } catch (Throwable ignored) {
                }
            }
        }));

        layout.addView(makeBtn("فتح الموقع في المتصفح", "#2563EB", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openExternal(MainActivity.this, HOME_URL);
            }
        }));

        layout.addView(makeBtn("تواصل عبر واتساب", "#25D366", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openExternal(MainActivity.this, WHATSAPP_URL);
            }
        }));

        return layout;
    }

    private Button makeBtn(String text, String colorHex, View.OnClickListener listener) {
        Button btn = new Button(this);
        btn.setText(text);
        btn.setAllCaps(false);
        btn.setTextColor(Color.WHITE);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor(colorHex));
        bg.setCornerRadius(dp(12));
        btn.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(46)
        );
        lp.bottomMargin = dp(10);
        btn.setLayoutParams(lp);
        btn.setOnClickListener(listener);
        return btn;
    }

    private void showErrorState() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    if (progressBar != null) {
                        progressBar.setVisibility(View.GONE);
                    }
                    if (errorLayout != null) {
                        errorLayout.setVisibility(View.VISIBLE);
                    }
                } catch (Throwable ignored) {
                }
            }
        });
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }

    @Override
    protected void onDestroy() {
        try {
            if (fileUploadCallback != null) {
                fileUploadCallback.onReceiveValue(null);
                fileUploadCallback = null;
            }
        } catch (Throwable ignored) {
        }
        try {
            if (webView != null) {
                if (webView.getParent() instanceof ViewGroup) {
                    ((ViewGroup) webView.getParent()).removeView(webView);
                }
                webView.stopLoading();
                webView.destroy();
                webView = null;
            }
        } catch (Throwable ignored) {
        }
        super.onDestroy();
    }

    private static void openExternal(Context context, String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Throwable ignored) {
        }
    }
}
