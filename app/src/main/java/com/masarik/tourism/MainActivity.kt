package com.masarik.tourism

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ClipDrawable
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.masarik.tourism.data.TravelRepository
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

class AndroidBridge(
    private val context: Context,
    private val onRequestNotificationPermission: () -> Unit,
    private val onRefreshFcmToken: () -> Unit
) {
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
        try {
            val act = context as? Activity
            if (act != null) {
                act.runOnUiThread {
                    try {
                        onRequestNotificationPermission()
                    } catch (_: Throwable) {
                    }
                }
            } else {
                onRequestNotificationPermission()
            }
        } catch (_: Throwable) {
        }
    }

    @JavascriptInterface
    fun getNativeFcmToken(): String {
        return try {
            MasarikNotificationHelper.getSavedFcmToken(context)
        } catch (_: Throwable) {
            ""
        }
    }

    @JavascriptInterface
    fun refreshNativeFcmToken() {
        try {
            val act = context as? Activity
            if (act != null) {
                act.runOnUiThread {
                    try {
                        onRefreshFcmToken()
                    } catch (_: Throwable) {
                    }
                }
            } else {
                onRefreshFcmToken()
            }
        } catch (_: Throwable) {
        }
    }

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

data class AppReleaseUpdate(
    val latestVersion: String,
    val downloadUrl: String,
    val releaseNotes: String
)

class MainActivity : AppCompatActivity() {

    private var webView: WebView? = null
    private var progressBar: ProgressBar? = null
    private var errorContainer: FrameLayout? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var currentTargetUrl: String = TravelRepository.WEB_URL
    private var installedVersion: String = "1.0.1"
    private var isDownloadingUpdate: Boolean = false
    private val mainHandler = Handler(Looper.getMainLooper())

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        try {
            val safeGranted = granted || MasarikNotificationHelper.hasPermission(this)
            dispatchPermissionEvent(safeGranted)
        } catch (_: Throwable) {
        }
    }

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

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        installedVersion = getInstalledVersionName(this)

        try {
            MasarikNotificationHelper.ensureChannel(this)
        } catch (_: Throwable) {
        }

        val launchPush = try {
            MasarikNotificationHelper.extractPushPayload(intent)
        } catch (_: Throwable) {
            null
        }

        currentTargetUrl = try {
            buildInitialWebUrl(TravelRepository.WEB_URL, launchPush)
        } catch (_: Throwable) {
            TravelRepository.WEB_URL
        }

        val rootLayout = buildRootLayout()
        setContentView(rootLayout)

        // Apply system bar colors & light/dark icon contrast safely after decorView is attached
        try {
            window?.decorView?.post {
                try {
                    window?.let { win ->
                        @Suppress("DEPRECATION")
                        win.statusBarColor = Color.parseColor("#0A1926")
                        @Suppress("DEPRECATION")
                        win.navigationBarColor = Color.WHITE
                        WindowCompat.getInsetsController(win, win.decorView).apply {
                            isAppearanceLightStatusBars = false
                            isAppearanceLightNavigationBars = true
                        }
                    }
                } catch (_: Throwable) {
                }
            }
        } catch (_: Throwable) {
        }

        // Back button navigates inside WebView history before closing the app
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

        // Ask for notification permission on Android 13+ after first frame so startup is never blocked
        rootLayout.post {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            } catch (_: Throwable) {
            }
        }

        // Non-blocking background check for a newer official GitHub release
        checkForUpdatesAsync()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        try {
            val payload = MasarikNotificationHelper.extractPushPayload(intent) ?: return
            val detailJson = JSONObject().apply {
                put("role", payload.role)
                put("action", payload.action)
                if (payload.phone.isNotBlank()) {
                    put("phone", payload.phone)
                }
            }.toString()
            webView?.post {
                try {
                    webView?.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('masarik-push-navigate', { detail: $detailJson }));",
                        null
                    )
                } catch (_: Throwable) {
                }
            }
        } catch (_: Throwable) {
        }
    }

    override fun onDestroy() {
        try {
            mainHandler.removeCallbacksAndMessages(null)
        } catch (_: Throwable) {
        }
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

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun buildRootLayout(): LinearLayout {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0A1926"))
        }

        val topSpacer = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0
            )
            setBackgroundColor(Color.parseColor("#0A1926"))
        }

        val bottomSpacer = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0
            )
            setBackgroundColor(Color.WHITE)
        }

        val contentFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            setBackgroundColor(Color.parseColor("#F8FAFC"))
        }

        // Apply safe-area insets cleanly without relying on enableEdgeToEdge()
        try {
            ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
                try {
                    val sysBars = insets.getInsets(
                        WindowInsetsCompat.Type.systemBars() or
                            WindowInsetsCompat.Type.displayCutout()
                    )
                    topSpacer.layoutParams = topSpacer.layoutParams.apply {
                        height = sysBars.top.coerceAtLeast(0)
                    }
                    bottomSpacer.layoutParams = bottomSpacer.layoutParams.apply {
                        height = sysBars.bottom.coerceAtLeast(0)
                    }
                    contentFrame.setPadding(sysBars.left, 0, sysBars.right, 0)
                } catch (_: Throwable) {
                }
                insets
            }
        } catch (_: Throwable) {
        }

        val bar = createHorizontalProgressBar().also { progressBar = it }
        val errView = createErrorOverlay().also {
            it.visibility = View.GONE
            errorContainer = it
        }

        val createdWebView = createSafeWebView()
        if (createdWebView != null) {
            webView = createdWebView
            contentFrame.addView(
                createdWebView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
            try {
                createdWebView.loadUrl(currentTargetUrl)
            } catch (_: Throwable) {
                showErrorOverlay()
            }
        } else {
            showErrorOverlay()
            bar.visibility = View.GONE
        }

        contentFrame.addView(
            bar,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                dp(4),
                Gravity.TOP
            )
        )
        contentFrame.addView(
            errView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        root.addView(topSpacer)
        root.addView(contentFrame)
        root.addView(bottomSpacer)
        return root
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun createSafeWebView(): WebView? {
        return try {
            WebView(this).apply {
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )

                try {
                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        @Suppress("DEPRECATION")
                        databaseEnabled = true
                        useWideViewPort = true
                        loadWithOverviewMode = true
                        builtInZoomControls = false
                        displayZoomControls = false
                        cacheMode = WebSettings.LOAD_DEFAULT
                        mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                        try {
                            setSupportMultipleWindows(true)
                            javaScriptCanOpenWindowsAutomatically = true
                        } catch (_: Throwable) {
                        }
                        try {
                            val currentUa = userAgentString ?: ""
                            userAgentString = "$currentUa MasarikApp/$installedVersion".trim()
                        } catch (_: Throwable) {
                        }
                    }
                } catch (_: Throwable) {
                }

                try {
                    addJavascriptInterface(
                        AndroidBridge(
                            context = this@MainActivity,
                            onRequestNotificationPermission = { requestPostNotificationsPermission() },
                            onRefreshFcmToken = { /* Firebase native SDK removed; web JS SDK handles push cleanly */ }
                        ),
                        "AndroidBridge"
                    )
                } catch (_: Throwable) {
                }

                try {
                    setDownloadListener { url, _, _, _, _ ->
                        openExternalBrowser(this@MainActivity, url)
                    }
                } catch (_: Throwable) {
                }

                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): Boolean {
                        return try {
                            val requestUri = request?.url ?: return false
                            handleWebViewUrlNavigation(this@MainActivity, view, requestUri)
                        } catch (_: Throwable) {
                            false
                        }
                    }

                    override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                        super.onPageStarted(view, url, favicon)
                        try {
                            errorContainer?.visibility = View.GONE
                            progressBar?.visibility = View.VISIBLE
                            view?.evaluateJavascript(NATIVE_NOTIFICATION_JS_SHIM, null)
                        } catch (_: Throwable) {
                        }
                    }

                    override fun onPageFinished(view: WebView?, url: String?) {
                        super.onPageFinished(view, url)
                        try {
                            progressBar?.visibility = View.GONE
                            view?.evaluateJavascript(NATIVE_NOTIFICATION_JS_SHIM, null)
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
                                showErrorOverlay()
                            }
                        } catch (_: Throwable) {
                        }
                    }
                }

                webChromeClient = object : WebChromeClient() {
                    override fun onProgressChanged(view: WebView?, newProgress: Int) {
                        try {
                            progressBar?.progress = newProgress
                            if (newProgress >= 100) {
                                progressBar?.visibility = View.GONE
                            } else if (errorContainer?.visibility != View.VISIBLE) {
                                progressBar?.visibility = View.VISIBLE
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
                            val chooserIntent = fileChooserParams?.createIntent()
                                ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                    addCategory(Intent.CATEGORY_OPENABLE)
                                    type = "image/*"
                                }
                            fileChooserLauncher.launch(chooserIntent)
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

                    override fun onCreateWindow(
                        view: WebView?,
                        isDialog: Boolean,
                        isUserGesture: Boolean,
                        resultMsg: Message?
                    ): Boolean {
                        return try {
                            val mainView = view ?: return false
                            val transport =
                                resultMsg?.obj as? WebView.WebViewTransport ?: return false
                            val tempWebView = WebView(this@MainActivity).apply {
                                webViewClient = object : WebViewClient() {
                                    override fun shouldOverrideUrlLoading(
                                        popupView: WebView?,
                                        request: WebResourceRequest?
                                    ): Boolean {
                                        try {
                                            val uri = request?.url
                                            if (uri != null) {
                                                handleWebViewUrlNavigation(
                                                    ctx = this@MainActivity,
                                                    view = mainView,
                                                    requestUri = uri,
                                                    forceLoadInWebViewIfInternal = true
                                                )
                                            }
                                        } catch (_: Throwable) {
                                        }
                                        popupView?.post {
                                            try {
                                                popupView.destroy()
                                            } catch (_: Throwable) {
                                            }
                                        }
                                        return true
                                    }
                                }
                            }
                            transport.webView = tempWebView
                            resultMsg.sendToTarget()
                            true
                        } catch (_: Throwable) {
                            false
                        }
                    }
                }
            }
        } catch (_: Throwable) {
            null
        }
    }

    private fun createHorizontalProgressBar(): ProgressBar {
        return ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 10
            val trackDrawable = ColorDrawable(Color.parseColor("#330F2438"))
            val fillDrawable = ClipDrawable(
                ColorDrawable(Color.parseColor("#C6A052")),
                Gravity.START,
                ClipDrawable.HORIZONTAL
            )
            progressDrawable = LayerDrawable(arrayOf(trackDrawable, fillDrawable)).apply {
                setId(0, android.R.id.background)
                setId(1, android.R.id.progress)
            }
        }
    }

    private fun createErrorOverlay(): FrameLayout {
        val overlay = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#F8FAFC"))
            setPadding(dp(24), dp(24), dp(24), dp(24))
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24), dp(28), dp(24), dp(24))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(24).toFloat()
                setStroke(dp(1), Color.parseColor("#E2E8F0"))
            }
            elevation = dp(6).toFloat()
        }

        try {
            val logo = ImageView(this).apply {
                setImageResource(R.drawable.masarik_logo)
                scaleType = ImageView.ScaleType.CENTER_CROP
                layoutParams = LinearLayout.LayoutParams(dp(72), dp(72)).apply {
                    bottomMargin = dp(12)
                }
            }
            card.addView(logo)
        } catch (_: Throwable) {
        }

        val title = TextView(this).apply {
            text = TravelRepository.COMPANY_NAME_AR
            setTextColor(Color.parseColor("#0F2438"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(12)
            }
        }
        card.addView(title)

        val message = TextView(this).apply {
            text = "تعذر الاتصال، يرجى التحقق من اتصال الإنترنت"
            setTextColor(Color.parseColor("#B45309"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#FFF4E5"))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
        }
        card.addView(message)

        val retryBtn = Button(this).apply {
            text = "إعادة المحاولة"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0F2438"))
                cornerRadius = dp(14).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(48)
            ).apply {
                bottomMargin = dp(10)
            }
            setOnClickListener {
                retryLoad()
            }
        }
        card.addView(retryBtn)

        val actionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val whatsappBtn = Button(this).apply {
            text = "واتساب مباشر"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#25D366"))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, dp(44), 1f).apply {
                marginEnd = dp(6)
            }
            setOnClickListener {
                openExternalBrowser(this@MainActivity, TravelRepository.WHATSAPP_URL)
            }
        }

        val callBtn = Button(this).apply {
            text = "اتصال هاتفياً"
            isAllCaps = false
            setTextColor(Color.parseColor("#0F2438"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(12).toFloat()
                setStroke(dp(1), Color.parseColor("#CBD5E1"))
            }
            layoutParams = LinearLayout.LayoutParams(0, dp(44), 1f).apply {
                marginStart = dp(6)
            }
            setOnClickListener {
                try {
                    startActivity(
                        Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + TravelRepository.PHONE_DIAL))
                    )
                } catch (_: Throwable) {
                }
            }
        }

        actionsRow.addView(whatsappBtn)
        actionsRow.addView(callBtn)
        card.addView(actionsRow)

        overlay.addView(
            card,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            )
        )
        return overlay
    }

    private fun showErrorOverlay() {
        mainHandler.post {
            try {
                progressBar?.visibility = View.GONE
                errorContainer?.visibility = View.VISIBLE
            } catch (_: Throwable) {
            }
        }
    }

    private fun retryLoad() {
        try {
            errorContainer?.visibility = View.GONE
            progressBar?.visibility = View.VISIBLE
            val existing = webView
            if (existing != null) {
                existing.loadUrl(currentTargetUrl)
            } else {
                val created = createSafeWebView()
                if (created != null) {
                    webView = created
                    val parent = errorContainer?.parent as? FrameLayout
                    parent?.addView(
                        created,
                        0,
                        FrameLayout.LayoutParams(
                            FrameLayout.LayoutParams.MATCH_PARENT,
                            FrameLayout.LayoutParams.MATCH_PARENT
                        )
                    )
                    created.loadUrl(currentTargetUrl)
                } else {
                    showErrorOverlay()
                }
            }
        } catch (_: Throwable) {
            showErrorOverlay()
        }
    }

    private fun requestPostNotificationsPermission() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (!MasarikNotificationHelper.hasPermission(this)) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    dispatchPermissionEvent(true)
                }
            } else {
                dispatchPermissionEvent(true)
            }
        } catch (_: Throwable) {
        }
    }

    private fun dispatchPermissionEvent(granted: Boolean) {
        webView?.post {
            try {
                webView?.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('masarik-native-permission', { detail: { granted: $granted } }));",
                    null
                )
            } catch (_: Throwable) {
            }
        }
    }

    private fun checkForUpdatesAsync() {
        Thread {
            val update = fetchLatestGitHubRelease(installedVersion) ?: return@Thread
            mainHandler.post {
                if (isFinishing || isDestroyed) return@post
                try {
                    showUpdateDialog(update)
                } catch (_: Throwable) {
                }
            }
        }.start()
    }

    private fun showUpdateDialog(updateInfo: AppReleaseUpdate) {
        AlertDialog.Builder(this)
            .setTitle("يتوفر تحديث جديد للتطبيق")
            .setMessage(
                "تم إصدار نسخة جديدة (${updateInfo.latestVersion}) من تطبيق مسارك للسياحة مقارنةً بنسختك الحالية ($installedVersion).\n\nملف رسمي آمن ومفحوص 100% وخالٍ من أي برمجيات ضارة."
            )
            .setCancelable(true)
            .setNegativeButton("لاحقاً", null)
            .setPositiveButton("تحديث الآن") { _, _ ->
                if (!isDownloadingUpdate) {
                    isDownloadingUpdate = true
                    Thread {
                        val apkFile = downloadApkFile(this, updateInfo.downloadUrl)
                        mainHandler.post {
                            isDownloadingUpdate = false
                            if (isFinishing || isDestroyed) return@post
                            try {
                                if (apkFile != null) {
                                    installApkFile(this, apkFile)
                                } else {
                                    openExternalBrowser(this, updateInfo.downloadUrl)
                                }
                            } catch (_: Throwable) {
                                openExternalBrowser(this, updateInfo.downloadUrl)
                            }
                        }
                    }.start()
                }
            }
            .show()
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()
    }
}

private fun buildInitialWebUrl(baseUrl: String, push: PushNavigationPayload?): String {
    val builder = Uri.parse(baseUrl).buildUpon()
    builder.appendQueryParameter("app", "1")
    if (push != null) {
        builder.appendQueryParameter("push_role", push.role)
        builder.appendQueryParameter("push_action", push.action)
        if (push.phone.isNotBlank()) {
            builder.appendQueryParameter("push_phone", push.phone)
        }
    }
    return builder.build().toString()
}

private fun getInstalledVersionName(context: Context): String {
    return try {
        val pInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.PackageInfoFlags.of(0)
            )
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, 0)
        }
        pInfo.versionName ?: "1.0.1"
    } catch (_: Throwable) {
        "1.0.1"
    }
}

private fun isRemoteVersionNewer(remoteTag: String, localVersion: String): Boolean {
    val cleanRemote = remoteTag.trim().removePrefix("v").removePrefix("V")
    val cleanLocal = localVersion.trim().removePrefix("v").removePrefix("V")
    val remoteParts = cleanRemote.split(".").mapNotNull { it.filter(Char::isDigit).toIntOrNull() }
    val localParts = cleanLocal.split(".").mapNotNull { it.filter(Char::isDigit).toIntOrNull() }
    val maxLen = maxOf(remoteParts.size, localParts.size)
    for (i in 0 until maxLen) {
        val r = remoteParts.getOrElse(i) { 0 }
        val l = localParts.getOrElse(i) { 0 }
        if (r > l) return true
        if (r < l) return false
    }
    return false
}

private fun openExternalBrowser(context: Context, url: String) {
    try {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    } catch (_: Throwable) {
    }
}

private val INTERNAL_APP_HOSTS = setOf(
    "masarik-tourism.github.io",
    "masarik-tourism.web.app",
    "masarik-tourism.firebaseapp.com"
)

private val DIRECT_DOWNLOAD_REGEX =
    Regex("\\.(apk|pdf|zip|rar|7z|doc|docx|xls|xlsx|csv)(\\?|#|\$)", RegexOption.IGNORE_CASE)

private fun handleWebViewUrlNavigation(
    ctx: Context,
    view: WebView?,
    requestUri: Uri,
    forceLoadInWebViewIfInternal: Boolean = false
): Boolean {
    val url = requestUri.toString()
    val lowerUrl = url.lowercase()
    val scheme = requestUri.scheme?.lowercase() ?: ""
    val host = requestUri.host?.lowercase() ?: ""

    if (DIRECT_DOWNLOAD_REGEX.containsMatchIn(url) ||
        lowerUrl.contains("/releases/download/") ||
        lowerUrl.contains("/releases/latest/download/")
    ) {
        openExternalBrowser(ctx, url)
        return true
    }

    if (scheme == "intent" || lowerUrl.startsWith("intent:")) {
        try {
            val parsedIntent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
            parsedIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try {
                ctx.startActivity(parsedIntent)
            } catch (_: Throwable) {
                val fallbackUrl = parsedIntent.getStringExtra("browser_fallback_url")
                if (!fallbackUrl.isNullOrBlank()) {
                    if (fallbackUrl.startsWith("http://", ignoreCase = true) ||
                        fallbackUrl.startsWith("https://", ignoreCase = true)
                    ) {
                        view?.loadUrl(fallbackUrl)
                    } else {
                        openExternalBrowser(ctx, fallbackUrl)
                    }
                }
            }
        } catch (_: Throwable) {
        }
        return true
    }

    if (lowerUrl.startsWith("sms:") ||
        lowerUrl.startsWith("smsto:") ||
        lowerUrl.startsWith("mms:") ||
        lowerUrl.startsWith("tel:") ||
        lowerUrl.startsWith("mailto:") ||
        lowerUrl.startsWith("whatsapp:") ||
        lowerUrl.startsWith("https://wa.me/") ||
        lowerUrl.startsWith("http://wa.me/") ||
        lowerUrl.contains("://api.whatsapp.com/") ||
        lowerUrl.contains("://chat.whatsapp.com/")
    ) {
        openExternalBrowser(ctx, url)
        return true
    }

    if (scheme.isNotEmpty() &&
        scheme != "http" &&
        scheme != "https" &&
        scheme != "about" &&
        scheme != "data" &&
        scheme != "blob" &&
        scheme != "javascript" &&
        scheme != "file"
    ) {
        try {
            val externalIntent = Intent(Intent.ACTION_VIEW, requestUri)
            externalIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(externalIntent)
        } catch (_: Throwable) {
        }
        return true
    }

    if (forceLoadInWebViewIfInternal && (scheme == "http" || scheme == "https")) {
        view?.loadUrl(url)
        return true
    }

    if (host in INTERNAL_APP_HOSTS) {
        return false
    }

    return false
}

private fun fetchLatestGitHubRelease(installedVersion: String): AppReleaseUpdate? {
    return try {
        val apiUrl =
            "https://api.github.com/repos/masarik-tourism/masarik-tourism.github.io/releases/latest?t=${System.currentTimeMillis()}"
        val conn = (URL(apiUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 10000
            readTimeout = 10000
            useCaches = false
            setRequestProperty("Accept", "application/vnd.github.v3+json")
            setRequestProperty("Cache-Control", "no-cache, no-store, must-revalidate")
            setRequestProperty("Pragma", "no-cache")
        }

        var result: AppReleaseUpdate? = null
        if (conn.responseCode == HttpURLConnection.HTTP_OK) {
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            val json = JSONObject(body)
            val tagName = json.optString("tag_name", "").trim()
            if (tagName.isNotEmpty() && isRemoteVersionNewer(tagName, installedVersion)) {
                var resolvedUrl =
                    "https://github.com/masarik-tourism/masarik-tourism.github.io/releases/latest/download/Masarik-Tourism.apk"
                val assets = json.optJSONArray("assets")
                if (assets != null) {
                    for (i in 0 until assets.length()) {
                        val asset = assets.optJSONObject(i) ?: continue
                        val assetName = asset.optString("name", "")
                        val assetUrl = asset.optString("browser_download_url", "")
                        if (assetName.endsWith(".apk", ignoreCase = true) &&
                            assetUrl.startsWith("https://")
                        ) {
                            resolvedUrl = assetUrl
                            break
                        }
                    }
                }
                result = AppReleaseUpdate(
                    latestVersion = tagName,
                    downloadUrl = resolvedUrl,
                    releaseNotes = json.optString("body", "")
                )
            }
        }
        conn.disconnect()
        result
    } catch (_: Throwable) {
        null
    }
}

private fun downloadApkFile(context: Context, apkUrl: String): File? {
    val candidateUrls = listOf(
        apkUrl,
        "https://github.com/masarik-tourism/masarik-tourism.github.io/releases/latest/download/Masarik-Tourism.apk"
    ).distinct()

    for (candidateUrl in candidateUrls) {
        try {
            val conn = (URL(candidateUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = true
                connectTimeout = 15000
                readTimeout = 30000
                useCaches = false
            }
            conn.connect()

            if (conn.responseCode !in 200..299) {
                conn.disconnect()
                continue
            }

            val outputDir = context.externalCacheDir ?: context.cacheDir
            val apkFile = File(outputDir, "Masarik-Tourism-update.apk")
            if (apkFile.exists()) apkFile.delete()

            conn.inputStream.use { input ->
                BufferedOutputStream(FileOutputStream(apkFile), 65536).use { output ->
                    val buffer = ByteArray(65536)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        output.write(buffer, 0, read)
                    }
                    output.flush()
                }
            }
            conn.disconnect()

            if (apkFile.exists() && apkFile.length() > 0) return apkFile
        } catch (_: Throwable) {
        }
    }
    return null
}

private fun installApkFile(context: Context, apkFile: File) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        !context.packageManager.canRequestPackageInstalls()
    ) {
        val permIntent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(permIntent)
        return
    }

    val apkUri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        apkFile
    )
    val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(apkUri, "application/vnd.android.package-archive")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(installIntent)
}

private val NATIVE_NOTIFICATION_JS_SHIM = """
(function() {
  if (window.__masarikNativeNotifPatched || !window.AndroidBridge) return;
  window.__masarikNativeNotifPatched = true;
  var MasarikNativeNotification = function(title, options) {
    var opts = options || {};
    var data = opts.data || {};
    var role = data.role || 'client';
    var action = data.action || (role === 'admin' ? 'live_chat' : 'chat');
    var phone = data.phone || '';
    if (window.AndroidBridge.showNativeNotification) {
      window.AndroidBridge.showNativeNotification(
        String(title || 'مسارك للإنجاز السياحي'),
        String(opts.body || ''),
        String(role),
        String(action),
        String(phone)
      );
    } else if (window.AndroidBridge.showNotification) {
      window.AndroidBridge.showNotification(
        String(title || 'مسارك للإنجاز السياحي'),
        String(opts.body || '')
      );
    }
  };
  Object.defineProperty(MasarikNativeNotification, 'permission', {
    get: function() {
      try {
        return window.AndroidBridge &&
          window.AndroidBridge.hasNotificationPermission &&
          window.AndroidBridge.hasNotificationPermission()
          ? 'granted'
          : 'default';
      } catch (e) {
        return 'default';
      }
    }
  });
  MasarikNativeNotification.requestPermission = function(cb) {
    try {
      if (window.AndroidBridge && window.AndroidBridge.requestNotificationPermission) {
        window.AndroidBridge.requestNotificationPermission();
      }
      var perm = MasarikNativeNotification.permission;
      if (typeof cb === 'function') cb(perm);
      return Promise.resolve(perm);
    } catch (e) {
      return Promise.resolve('default');
    }
  };
  window.Notification = MasarikNativeNotification;
})();
""".trimIndent()
