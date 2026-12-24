package com.masarik.tourism

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class AndroidBridge(private val context: Context) {
    @JavascriptInterface
    fun openExternalUrl(url: String) {
        if (url.isBlank()) return
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        } catch (_: Throwable) {
        }
    }

    @JavascriptInterface
    fun hasNotificationPermission(): Boolean {
        return try {
            MasarikNotificationHelper.hasPermission(context)
        } catch (_: Throwable) {
            false
        }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        // Handled safely without interrupting startup on ColorOS / Android 12-15
    }

    @JavascriptInterface
    fun getNativeFcmToken(): String = ""

    @JavascriptInterface
    fun refreshNativeFcmToken() {}

    @JavascriptInterface
    fun showNativeNotification(
        title: String,
        body: String,
        role: String,
        action: String,
        phone: String
    ) {
        try {
            MasarikNotificationHelper.showNotification(
                context = context,
                title = title,
                body = body,
                role = role,
                action = action,
                phone = phone
            )
        } catch (_: Throwable) {
        }
    }

    @JavascriptInterface
    fun showNotification(title: String, body: String) {
        try {
            MasarikNotificationHelper.showNotification(
                context = context,
                title = title,
                body = body
            )
        } catch (_: Throwable) {
        }
    }
}

class MainActivity : AppCompatActivity() {

    private var webView: WebView? = null
    private var progressBar: ProgressBar? = null
    private var errorLayout: LinearLayout? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        try {
            val callback = fileUploadCallback
            fileUploadCallback = null
            if (callback != null) {
                val uris = WebChromeClient.FileChooserParams.parseResult(
                    result.resultCode,
                    result.data
                )
                callback.onReceiveValue(uris)
            }
        } catch (_: Throwable) {
            try {
                fileUploadCallback?.onReceiveValue(null)
            } catch (_: Throwable) {
            }
            fileUploadCallback = null
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        MasarikApp.recordStep(this, "main_before_super")
        super.onCreate(savedInstanceState)
        MasarikApp.recordStep(this, "main_after_super")

        try {
            val root = FrameLayout(this).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                setBackgroundColor(Color.WHITE)
            }

            // Respect system bars / notch cleanly without calling enableEdgeToEdge()
            try {
                ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
                    try {
                        val bars = insets.getInsets(
                            WindowInsetsCompat.Type.systemBars() or
                                WindowInsetsCompat.Type.displayCutout()
                        )
                        view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                    } catch (_: Throwable) {
                    }
                    insets
                }
            } catch (_: Throwable) {
            }

            val bar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                max = 100
                progress = 0
                visibility = View.VISIBLE
            }
            progressBar = bar

            val errView = buildErrorView().apply {
                visibility = View.GONE
            }
            errorLayout = errView

            val wv = createConfiguredWebView()
            if (wv != null) {
                webView = wv
                root.addView(
                    wv,
                    FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT
                    )
                )
                try {
                    wv.loadUrl(HOME_URL)
                } catch (_: Throwable) {
                    showErrorState()
                }
            } else {
                showErrorState()
                bar.visibility = View.GONE
            }

            root.addView(
                bar,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    dp(3),
                    Gravity.TOP
                )
            )
            root.addView(
                errView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )

            setContentView(root)
            MasarikApp.recordStep(this, "main_content_set")
        } catch (t: Throwable) {
            try {
                val report = MasarikApp.buildCrashReport(this, "MainActivity.onCreate", t)
                MasarikApp.saveCrashReport(this, report)
                startActivity(
                    Intent(this, CrashActivity::class.java).apply {
                        putExtra(CrashActivity.EXTRA_REPORT, report)
                    }
                )
            } catch (_: Throwable) {
                try {
                    setContentView(buildErrorView())
                } catch (_: Throwable) {
                }
            }
        }

        try {
            onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    try {
                        val wv = webView
                        if (wv != null && wv.canGoBack()) {
                            wv.goBack()
                        } else {
                            finish()
                        }
                    } catch (_: Throwable) {
                        finish()
                    }
                }
            })
        } catch (_: Throwable) {
        }
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun createConfiguredWebView(): WebView? {
        return try {
            WebView(this).apply {
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )

                try {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    @Suppress("DEPRECATION")
                    settings.databaseEnabled = true
                    settings.allowFileAccess = true
                    settings.useWideViewPort = true
                    settings.loadWithOverviewMode = true
                    settings.builtInZoomControls = false
                    settings.displayZoomControls = false
                    settings.cacheMode = WebSettings.LOAD_DEFAULT
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                    try {
                        val ua = settings.userAgentString ?: ""
                        settings.userAgentString = "$ua MasarikApp/1.0.1".trim()
                    } catch (_: Throwable) {
                    }
                } catch (_: Throwable) {
                }

                try {
                    addJavascriptInterface(AndroidBridge(this@MainActivity), "AndroidBridge")
                } catch (_: Throwable) {
                }

                try {
                    setDownloadListener { url, _, _, _, _ ->
                        openExternal(this@MainActivity, url)
                    }
                } catch (_: Throwable) {
                }

                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): Boolean {
                        return try {
                            val uri = request?.url ?: return false
                            handleNavigation(uri)
                        } catch (_: Throwable) {
                            false
                        }
                    }

                    override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                        super.onPageStarted(view, url, favicon)
                        try {
                            errorLayout?.visibility = View.GONE
                            progressBar?.visibility = View.VISIBLE
                        } catch (_: Throwable) {
                        }
                    }

                    override fun onPageFinished(view: WebView?, url: String?) {
                        super.onPageFinished(view, url)
                        try {
                            MasarikApp.recordStep(this@MainActivity, "page_finished")
                            progressBar?.visibility = View.GONE
                        } catch (_: Throwable) {
                        }
                    }

                    override fun onReceivedError(
                        view: WebView?,
                        request: WebResourceRequest?,
                        error: WebResourceError?
                    ) {
                        super.onReceivedError(view, request, error)
                        try {
                            if (request?.isForMainFrame == true) {
                                showErrorState()
                            }
                        } catch (_: Throwable) {
                        }
                    }

                    override fun onRenderProcessGone(
                        view: WebView?,
                        detail: RenderProcessGoneDetail?
                    ): Boolean {
                        try {
                            val didCrash = detail?.didCrash() == true
                            val report = "WebView RenderProcessGone: didCrash=$didCrash, priority=${detail?.rendererPriorityAtExit()}"
                            MasarikApp.saveCrashReport(this@MainActivity, report)
                            (view?.parent as? ViewGroup)?.removeView(view)
                            view?.destroy()
                            webView = null
                            showErrorState()
                        } catch (_: Throwable) {
                        }
                        return true
                    }
                }

                webChromeClient = object : WebChromeClient() {
                    override fun onProgressChanged(view: WebView?, newProgress: Int) {
                        try {
                            progressBar?.progress = newProgress
                            if (newProgress >= 100) {
                                progressBar?.visibility = View.GONE
                            }
                        } catch (_: Throwable) {
                        }
                    }

                    override fun onPermissionRequest(request: PermissionRequest?) {
                        runOnUiThread {
                            try {
                                request?.grant(request.resources)
                            } catch (_: Throwable) {
                                try {
                                    request?.deny()
                                } catch (_: Throwable) {
                                }
                            }
                        }
                    }

                    override fun onShowFileChooser(
                        webView: WebView?,
                        filePathCallback: ValueCallback<Array<Uri>>?,
                        fileChooserParams: FileChooserParams?
                    ): Boolean {
                        return try {
                            fileUploadCallback?.onReceiveValue(null)
                            fileUploadCallback = filePathCallback
                            val intent = fileChooserParams?.createIntent()
                                ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                    addCategory(Intent.CATEGORY_OPENABLE)
                                    type = "*/*"
                                }
                            fileChooserLauncher.launch(intent)
                            true
                        } catch (_: Throwable) {
                            try {
                                fileUploadCallback?.onReceiveValue(null)
                            } catch (_: Throwable) {
                            }
                            fileUploadCallback = null
                            false
                        }
                    }
                }
            }
        } catch (t: Throwable) {
            try {
                val report = MasarikApp.buildCrashReport(this, "createConfiguredWebView", t)
                MasarikApp.saveCrashReport(this, report)
            } catch (_: Throwable) {
            }
            null
        }
    }

    private fun handleNavigation(uri: Uri): Boolean {
        val url = uri.toString()
        val lower = url.lowercase()
        val scheme = uri.scheme?.lowercase() ?: ""
        val host = uri.host?.lowercase() ?: ""

        // Direct file / APK downloads open with the system handler
        if (lower.contains("/releases/download/") ||
            lower.contains("/releases/latest/download/") ||
            DOWNLOAD_REGEX.containsMatchIn(url)
        ) {
            openExternal(this, url)
            return true
        }

        // Explicit external handoffs (WhatsApp, phone, SMS, email, Chrome intent)
        if (scheme == "intent" || lower.startsWith("intent:")) {
            try {
                val parsed = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                parsed.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(parsed)
            } catch (_: Throwable) {
            }
            return true
        }

        if (lower.startsWith("tel:") ||
            lower.startsWith("sms:") ||
            lower.startsWith("smsto:") ||
            lower.startsWith("mailto:") ||
            lower.startsWith("whatsapp:") ||
            lower.startsWith("https://wa.me/") ||
            lower.startsWith("http://wa.me/") ||
            lower.contains("://api.whatsapp.com/") ||
            lower.contains("://chat.whatsapp.com/")
        ) {
            openExternal(this, url)
            return true
        }

        // Unknown non-web schemes hand off safely
        if (scheme.isNotEmpty() &&
            scheme != "http" &&
            scheme != "https" &&
            scheme != "about" &&
            scheme != "data" &&
            scheme != "blob" &&
            scheme != "javascript" &&
            scheme != "file"
        ) {
            openExternal(this, url)
            return true
        }

        // Keep internal hosts and regular web links inside the WebView
        if (host in INTERNAL_HOSTS) return false
        return false
    }

    private fun buildErrorView(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#F8FAFC"))
            setPadding(dp(24), dp(24), dp(24), dp(24))

            addView(TextView(this@MainActivity).apply {
                text = "مسارك للإنجاز السياحي"
                setTextColor(Color.parseColor("#0F2438"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
                typeface = Typeface.DEFAULT_BOLD
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dp(10) }
            })

            addView(TextView(this@MainActivity).apply {
                text = "تعذر تحميل الصفحة، يرجى التحقق من اتصال الإنترنت ثم إعادة المحاولة."
                setTextColor(Color.parseColor("#475569"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dp(20) }
            })

            addView(Button(this@MainActivity).apply {
                text = "إعادة المحاولة"
                isAllCaps = false
                setTextColor(Color.WHITE)
                typeface = Typeface.DEFAULT_BOLD
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#0F2438"))
                    cornerRadius = dp(12).toFloat()
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    dp(48)
                ).apply { bottomMargin = dp(10) }
                setOnClickListener {
                    try {
                        errorLayout?.visibility = View.GONE
                        progressBar?.visibility = View.VISIBLE
                        webView?.loadUrl(HOME_URL)
                    } catch (_: Throwable) {
                    }
                }
            })

            addView(Button(this@MainActivity).apply {
                text = "تواصل عبر واتساب"
                isAllCaps = false
                setTextColor(Color.WHITE)
                typeface = Typeface.DEFAULT_BOLD
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#25D366"))
                    cornerRadius = dp(12).toFloat()
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    dp(46)
                )
                setOnClickListener {
                    openExternal(this@MainActivity, WHATSAPP_URL)
                }
            })
        }
    }

    private fun showErrorState() {
        runOnUiThread {
            try {
                progressBar?.visibility = View.GONE
                errorLayout?.visibility = View.VISIBLE
            } catch (_: Throwable) {
            }
        }
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()
    }

    override fun onDestroy() {
        try {
            fileUploadCallback?.onReceiveValue(null)
            fileUploadCallback = null
        } catch (_: Throwable) {
        }
        try {
            webView?.let { wv ->
                (wv.parent as? ViewGroup)?.removeView(wv)
                wv.stopLoading()
                wv.destroy()
            }
        } catch (_: Throwable) {
        }
        webView = null
        super.onDestroy()
    }

    companion object {
        private const val HOME_URL = "https://masarik-tourism.github.io/"
        private const val WHATSAPP_URL = "https://wa.me/201128440008"
        private val INTERNAL_HOSTS = setOf(
            "masarik-tourism.github.io",
            "masarik-tourism.web.app",
            "masarik-tourism.firebaseapp.com"
        )
        private val DOWNLOAD_REGEX =
            Regex("\\.(apk|pdf|zip|rar|7z|doc|docx|xls|xlsx|csv)(\\?|#|\$)", RegexOption.IGNORE_CASE)

        private fun openExternal(context: Context, url: String) {
            try {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
            } catch (_: Throwable) {
            }
        }
    }
}
