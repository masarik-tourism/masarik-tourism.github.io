package com.masarik.tourism

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.provider.Settings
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
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.WifiOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import com.google.firebase.messaging.FirebaseMessaging
import com.masarik.tourism.data.TravelRepository
import com.masarik.tourism.ui.theme.MasarikTourismTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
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
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun hasNotificationPermission(): Boolean {
        return MasarikNotificationHelper.hasPermission(context)
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        val act = context as? Activity
        if (act != null) {
            act.runOnUiThread { onRequestNotificationPermission() }
        } else {
            onRequestNotificationPermission()
        }
    }

    @JavascriptInterface
    fun getNativeFcmToken(): String {
        val saved = MasarikNotificationHelper.getSavedFcmToken(context)
        if (saved.isEmpty()) {
            refreshNativeFcmToken()
        }
        return saved
    }

    @JavascriptInterface
    fun refreshNativeFcmToken() {
        val act = context as? Activity
        if (act != null) {
            act.runOnUiThread { onRefreshFcmToken() }
        } else {
            onRefreshFcmToken()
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
        MasarikNotificationHelper.showNotification(
            context = context,
            title = title,
            body = body,
            role = role,
            action = action,
            phone = phone
        )
    }

    @JavascriptInterface
    fun showNotification(title: String, body: String) {
        MasarikNotificationHelper.showNotification(
            context = context,
            title = title,
            body = body
        )
    }
}

data class AppReleaseUpdate(
    val latestVersion: String,
    val downloadUrl: String,
    val releaseNotes: String
)

class MainActivity : ComponentActivity() {
    private var incomingPushPayload by mutableStateOf<PushNavigationPayload?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        try {
            enableEdgeToEdge()
        } catch (_: Throwable) {
        }

        try {
            MasarikNotificationHelper.ensureChannel(this)
        } catch (_: Throwable) {
        }

        try {
            incomingPushPayload = MasarikNotificationHelper.extractPushPayload(intent)
        } catch (_: Throwable) {
            incomingPushPayload = null
        }

        try {
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                try {
                    if (task.isSuccessful) {
                        val token = task.result?.trim().orEmpty()
                        if (token.isNotEmpty()) {
                            MasarikNotificationHelper.saveFcmToken(this, token)
                            val updateIntent = Intent(MasarikNotificationHelper.ACTION_FCM_TOKEN_UPDATED).apply {
                                setPackage(packageName)
                                putExtra(MasarikNotificationHelper.EXTRA_FCM_TOKEN, token)
                            }
                            sendBroadcast(updateIntent)
                        }
                    }
                } catch (_: Throwable) {
                }
            }
        } catch (_: Throwable) {
        }

        setContent {
            MasarikTourismTheme {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    val launchPush = remember { incomingPushPayload }
                    val finalUrl = remember(launchPush) {
                        try {
                            buildInitialWebUrl(TravelRepository.WEB_URL, launchPush)
                        } catch (_: Throwable) {
                            TravelRepository.WEB_URL
                        }
                    }
                    MainWebViewScreen(
                        targetUrl = finalUrl,
                        livePushPayload = incomingPushPayload,
                        onConsumeLivePush = { incomingPushPayload = null },
                        onFinishActivity = { finish() }
                    )
                }
            }
        }

        // Apply system bar icon appearance AFTER setContent attaches decorView safely
        try {
            window?.decorView?.post {
                try {
                    window?.let { win ->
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
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        MasarikNotificationHelper.extractPushPayload(intent)?.let { payload ->
            incomingPushPayload = payload
        }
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
                android.content.pm.PackageManager.PackageInfoFlags.of(0)
            )
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, 0)
        }
        pInfo.versionName ?: "1.0.1"
    } catch (_: Exception) {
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
    } catch (_: Exception) {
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

    // 1. Explicit direct file / APK downloads hand off to external system handler
    if (DIRECT_DOWNLOAD_REGEX.containsMatchIn(url) ||
        lowerUrl.contains("/releases/download/") ||
        lowerUrl.contains("/releases/latest/download/")
    ) {
        openExternalBrowser(ctx, url)
        return true
    }

    // 2. Explicit intent:// handoffs (e.g. user chooses "Open in Chrome") with fallback recovery
    if (scheme == "intent" || lowerUrl.startsWith("intent:")) {
        try {
            val parsedIntent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
            parsedIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try {
                ctx.startActivity(parsedIntent)
            } catch (_: Exception) {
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
        } catch (_: Exception) {
        }
        return true
    }

    // 3. Explicit communication & WhatsApp handoffs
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
        try {
            val externalIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            externalIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(externalIntent)
        } catch (_: Exception) {
        }
        return true
    }

    // 4. Other non-web custom schemes hand off cleanly so WebView never triggers onReceivedError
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
        } catch (_: Exception) {
        }
        return true
    }

    // 5. Keep all internal app hosts & regular http/https navigation strictly inside the WebView
    if (forceLoadInWebViewIfInternal && (scheme == "http" || scheme == "https")) {
        view?.loadUrl(url)
        return true
    }

    if (host in INTERNAL_APP_HOSTS) {
        return false
    }

    return false
}

private suspend fun checkLatestGitHubRelease(installedVersion: String): AppReleaseUpdate? =
    withContext(Dispatchers.IO) {
        try {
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
                            if (assetName.endsWith(".apk", ignoreCase = true) && assetUrl.startsWith("https://")) {
                                resolvedUrl = assetUrl
                                break
                            }
                        }
                    }
                    conn.disconnect()
                    return@withContext AppReleaseUpdate(
                        latestVersion = tagName,
                        downloadUrl = resolvedUrl,
                        releaseNotes = json.optString("body", "")
                    )
                }
            }
            conn.disconnect()
        } catch (_: Exception) {
        }
        null
    }

private suspend fun downloadAndInstallApk(
    context: Context,
    apkUrl: String,
    onProgress: (Float) -> Unit
): File? = withContext(Dispatchers.IO) {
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

            val totalBytes = conn.contentLength.toLong()
            val outputDir = context.externalCacheDir ?: context.cacheDir
            val apkFile = File(outputDir, "Masarik-Tourism-update.apk")
            if (apkFile.exists()) apkFile.delete()

            conn.inputStream.use { input ->
                BufferedOutputStream(FileOutputStream(apkFile), 65536).use { output ->
                    val buffer = ByteArray(65536)
                    var downloaded = 0L
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        output.write(buffer, 0, read)
                        downloaded += read
                        if (totalBytes > 0) {
                            val pct = (downloaded.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
                            withContext(Dispatchers.Main) { onProgress(pct) }
                        }
                    }
                    output.flush()
                }
            }
            conn.disconnect()

            if (apkFile.exists() && apkFile.length() > 0) return@withContext apkFile
        } catch (_: Exception) {
        }
    }
    null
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

@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
@Composable
fun MainWebViewScreen(
    targetUrl: String,
    livePushPayload: PushNavigationPayload?,
    onConsumeLivePush: () -> Unit,
    onFinishActivity: () -> Unit
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val installedVersion = remember { getInstalledVersionName(context) }

    var webViewInstance by remember { mutableStateOf<WebView?>(null) }
    var isLoading by remember { mutableStateOf(true) }
    var progress by remember { mutableFloatStateOf(0f) }
    var hasError by remember { mutableStateOf(false) }

    var availableUpdate by remember { mutableStateOf<AppReleaseUpdate?>(null) }
    var isDownloadingUpdate by remember { mutableStateOf(false) }
    var downloadProgress by remember { mutableFloatStateOf(0f) }
    var fileUploadCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        val safeGranted = granted || MasarikNotificationHelper.hasPermission(context)
        webViewInstance?.post {
            webViewInstance?.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('masarik-native-permission', { detail: { granted: $safeGranted } }));",
                null
            )
        }
    }

    val requestPostNotificationsPermission = rememberUpdatedState {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (!MasarikNotificationHelper.hasPermission(context)) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                webViewInstance?.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('masarik-native-permission', { detail: { granted: true } }));",
                    null
                )
            }
        } else {
            webViewInstance?.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('masarik-native-permission', { detail: { granted: true } }));",
                null
            )
        }
    }

    val fileChooserLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileUploadCallback
        fileUploadCallback = null
        if (callback == null) return@rememberLauncherForActivityResult
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        callback.onReceiveValue(uris)
    }

    val fetchAndDispatchFcmToken = rememberUpdatedState {
        try {
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    val token = task.result?.trim().orEmpty()
                    if (token.isNotEmpty()) {
                        MasarikNotificationHelper.saveFcmToken(context, token)
                        val tokenJson = JSONObject.quote(token)
                        webViewInstance?.post {
                            webViewInstance?.evaluateJavascript(
                                "window.__MASARIK_NATIVE_FCM_TOKEN__ = $tokenJson; window.dispatchEvent(new CustomEvent('masarik-native-fcm-token', { detail: { token: $tokenJson } }));",
                                null
                            )
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    DisposableEffect(context) {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                val token = intent?.getStringExtra(MasarikNotificationHelper.EXTRA_FCM_TOKEN)?.trim().orEmpty()
                if (token.isNotEmpty()) {
                    val tokenJson = JSONObject.quote(token)
                    webViewInstance?.post {
                        webViewInstance?.evaluateJavascript(
                            "window.__MASARIK_NATIVE_FCM_TOKEN__ = $tokenJson; window.dispatchEvent(new CustomEvent('masarik-native-fcm-token', { detail: { token: $tokenJson } }));",
                            null
                        )
                    }
                }
            }
        }
        val filter = IntentFilter(MasarikNotificationHelper.ACTION_FCM_TOKEN_UPDATED)
        try {
            ContextCompat.registerReceiver(context, receiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
        } catch (_: Throwable) {
        }
        onDispose {
            try {
                context.unregisterReceiver(receiver)
            } catch (_: Throwable) {
            }
        }
    }

    LaunchedEffect(Unit) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } catch (_: Throwable) {
        }
        try {
            fetchAndDispatchFcmToken.value.invoke()
        } catch (_: Throwable) {
        }
        try {
            availableUpdate = checkLatestGitHubRelease(installedVersion)
        } catch (_: Throwable) {
        }
    }

    LaunchedEffect(webViewInstance) {
        val wv = webViewInstance ?: return@LaunchedEffect
        val cachedToken = MasarikNotificationHelper.getSavedFcmToken(context)
        if (cachedToken.isNotEmpty()) {
            val tokenJson = JSONObject.quote(cachedToken)
            wv.post {
                wv.evaluateJavascript(
                    "window.__MASARIK_NATIVE_FCM_TOKEN__ = $tokenJson; window.dispatchEvent(new CustomEvent('masarik-native-fcm-token', { detail: { token: $tokenJson } }));",
                    null
                )
            }
        }
    }

    LaunchedEffect(livePushPayload, webViewInstance) {
        val payload = livePushPayload ?: return@LaunchedEffect
        val wv = webViewInstance ?: return@LaunchedEffect
        val detailJson = JSONObject().apply {
            put("role", payload.role)
            put("action", payload.action)
            if (payload.phone.isNotBlank()) put("phone", payload.phone)
        }.toString()
        wv.post {
            wv.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('masarik-push-navigate', { detail: $detailJson }));",
                null
            )
        }
        onConsumeLivePush()
    }

    BackHandler {
        if (webViewInstance?.canGoBack() == true) {
            webViewInstance?.goBack()
        } else {
            onFinishActivity()
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Safe-area top spacer matching the official dark navy header (#0A1926)
        Spacer(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0A1926))
                .statusBarsPadding()
        )

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(Color(0xFFF8FAFC))
        ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                val safeWebView = try {
                    WebView(ctx)
                } catch (_: Throwable) {
                    hasError = true
                    isLoading = false
                    return@AndroidView android.view.View(ctx)
                }

                safeWebView.apply {
                    try {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    } catch (_: Throwable) {
                    }

                    try {
                        settings.apply {
                            javaScriptEnabled = true
                            domStorageEnabled = true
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

                    // Register JS-to-Android bridge for external URLs, Native OS Notifications & FCM Token
                    try {
                        addJavascriptInterface(
                            AndroidBridge(
                                context = ctx,
                                onRequestNotificationPermission = { requestPostNotificationsPermission.value.invoke() },
                                onRefreshFcmToken = { fetchAndDispatchFcmToken.value.invoke() }
                            ),
                            "AndroidBridge"
                        )
                    } catch (_: Throwable) {
                    }

                    // Secondary fallback: open external browser for all WebView download events
                    try {
                        setDownloadListener { url, _, _, _, _ ->
                            try {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                ctx.startActivity(intent)
                            } catch (_: Throwable) {
                            }
                        }
                    } catch (_: Throwable) {
                    }

                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): Boolean {
                            val requestUri = request?.url ?: return false
                            return handleWebViewUrlNavigation(ctx, view, requestUri)
                        }

                        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                            super.onPageStarted(view, url, favicon)
                            isLoading = true
                            hasError = false
                            view?.evaluateJavascript(NATIVE_NOTIFICATION_JS_SHIM, null)
                            val cachedToken = MasarikNotificationHelper.getSavedFcmToken(ctx)
                            if (cachedToken.isNotEmpty()) {
                                val quoted = JSONObject.quote(cachedToken)
                                view?.evaluateJavascript(
                                    "window.__MASARIK_NATIVE_FCM_TOKEN__ = $quoted;",
                                    null
                                )
                            }
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            isLoading = false
                            view?.evaluateJavascript(NATIVE_NOTIFICATION_JS_SHIM, null)
                            val cachedToken = MasarikNotificationHelper.getSavedFcmToken(ctx)
                            if (cachedToken.isNotEmpty()) {
                                val quoted = JSONObject.quote(cachedToken)
                                view?.evaluateJavascript(
                                    "window.__MASARIK_NATIVE_FCM_TOKEN__ = $quoted; window.dispatchEvent(new CustomEvent('masarik-native-fcm-token', { detail: { token: $quoted } }));",
                                    null
                                )
                            }
                            fetchAndDispatchFcmToken.value.invoke()
                        }

                        override fun onReceivedError(
                            view: WebView?,
                            request: WebResourceRequest?,
                            error: WebResourceError?
                        ) {
                            super.onReceivedError(view, request, error)
                            if (request?.isForMainFrame == true) {
                                hasError = true
                                isLoading = false
                            }
                        }
                    }

                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                            progress = newProgress / 100f
                            if (newProgress >= 100) {
                                isLoading = false
                            }
                        }

                        override fun onPermissionRequest(request: PermissionRequest?) {
                            val act = ctx as? Activity
                            if (act != null) {
                                act.runOnUiThread {
                                    try {
                                        request?.grant(request.resources)
                                    } catch (_: Exception) {
                                        try {
                                            request?.deny()
                                        } catch (_: Exception) {
                                        }
                                    }
                                }
                            } else {
                                try {
                                    request?.grant(request.resources)
                                } catch (_: Exception) {
                                }
                            }
                        }

                        override fun onShowFileChooser(
                            webView: WebView?,
                            filePathCallback: ValueCallback<Array<Uri>>?,
                            fileChooserParams: FileChooserParams?
                        ): Boolean {
                            fileUploadCallback?.onReceiveValue(null)
                            fileUploadCallback = filePathCallback
                            return try {
                                val intent = fileChooserParams?.createIntent()
                                    ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                        addCategory(Intent.CATEGORY_OPENABLE)
                                        type = "image/*"
                                    }
                                fileChooserLauncher.launch(intent)
                                true
                            } catch (_: Exception) {
                                fileUploadCallback?.onReceiveValue(null)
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
                                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                                val tempWebView = WebView(ctx).apply {
                                    webViewClient = object : WebViewClient() {
                                        override fun shouldOverrideUrlLoading(
                                            popupView: WebView?,
                                            request: WebResourceRequest?
                                        ): Boolean {
                                            try {
                                                val uri = request?.url
                                                if (uri != null) {
                                                    handleWebViewUrlNavigation(
                                                        ctx = ctx,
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

                    try {
                        loadUrl(targetUrl)
                    } catch (_: Throwable) {
                        hasError = true
                        isLoading = false
                    }
                    webViewInstance = this
                }
            },
            update = { view ->
                if (view is WebView) {
                    webViewInstance = view
                }
            }
        )

        AnimatedVisibility(
            visible = isLoading && progress < 1f,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
        ) {
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.5.dp),
                color = Color(0xFFC6A052),
                trackColor = Color(0x330F2438)
            )
        }

        if (hasError) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFFF8FAFC))
                    .padding(24.dp),
                contentAlignment = Alignment.Center
            ) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 6.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.masarik_logo),
                            contentDescription = "شعار مسارك للإنجاز السياحي",
                            modifier = Modifier
                                .size(72.dp)
                                .clip(CircleShape)
                                .border(2.dp, Color(0xFFC6A052), CircleShape),
                            contentScale = ContentScale.Crop
                        )

                        Text(
                            text = TravelRepository.COMPANY_NAME_AR,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Black,
                            color = Color(0xFF0F2438),
                            textAlign = TextAlign.Center
                        )

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier
                                .background(Color(0xFFFFF4E5), RoundedCornerShape(12.dp))
                                .padding(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.WifiOff,
                                contentDescription = null,
                                tint = Color(0xFFD97706),
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                text = "تعذر الاتصال، يرجى التحقق من اتصال الإنترنت",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFFB45309)
                            )
                        }

                        Button(
                            onClick = {
                                hasError = false
                                isLoading = true
                                webViewInstance?.loadUrl(targetUrl)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0F2438)),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "إعادة المحاولة",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Button(
                                onClick = {
                                    try {
                                        context.startActivity(
                                            Intent(Intent.ACTION_VIEW, Uri.parse(TravelRepository.WHATSAPP_URL))
                                        )
                                    } catch (_: Exception) {
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF25D366)),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(
                                    text = "واتساب مباشر",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            }

                            OutlinedButton(
                                onClick = {
                                    try {
                                        context.startActivity(
                                            Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + TravelRepository.PHONE_DIAL))
                                        )
                                    } catch (_: Exception) {
                                    }
                                },
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Phone,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp),
                                    tint = Color(0xFF0F2438)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "اتصال هاتفياً",
                                    color = Color(0xFF0F2438),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            }
                        }
                    }
                }
            }
        }

        val updateInfo = availableUpdate
        if (updateInfo != null) {
            AlertDialog(
                onDismissRequest = {
                    if (!isDownloadingUpdate) availableUpdate = null
                },
                containerColor = Color.White,
                shape = RoundedCornerShape(20.dp),
                icon = {
                    Icon(
                        imageVector = Icons.Default.SystemUpdate,
                        contentDescription = null,
                        tint = Color(0xFFC6A052),
                        modifier = Modifier.size(36.dp)
                    )
                },
                title = {
                    Text(
                        text = "يتوفر تحديث جديد للتطبيق",
                        fontWeight = FontWeight.Black,
                        fontSize = 17.sp,
                        color = Color(0xFF0F2438),
                        textAlign = TextAlign.Center
                    )
                },
                text = {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "تم إصدار نسخة جديدة (${updateInfo.latestVersion}) من تطبيق مسارك للسياحة مقارنةً بنسختك الحالية ($installedVersion).",
                            fontSize = 13.sp,
                            color = Color(0xFF334155)
                        )
                        Text(
                            text = "ملف رسمي آمن ومفحوص 100% وخالٍ من أي برمجيات ضارة.",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF0F2438)
                        )

                        if (isDownloadingUpdate) {
                            Spacer(modifier = Modifier.height(4.dp))
                            LinearProgressIndicator(
                                progress = { downloadProgress },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = Color(0xFFC6A052),
                                trackColor = Color(0xFFE2E8F0)
                            )
                            Text(
                                text = "جاري تحميل التحديث... ${(downloadProgress * 100).toInt()}%",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF0284C7)
                            )
                        }
                    }
                },
                confirmButton = {
                    Button(
                        enabled = !isDownloadingUpdate,
                        onClick = {
                            isDownloadingUpdate = true
                            downloadProgress = 0f
                            coroutineScope.launch {
                                val apkFile = downloadAndInstallApk(
                                    context = context,
                                    apkUrl = updateInfo.downloadUrl,
                                    onProgress = { pct -> downloadProgress = pct }
                                )
                                isDownloadingUpdate = false
                                availableUpdate = null
                                if (apkFile != null) {
                                    installApkFile(context, apkFile)
                                } else {
                                    openExternalBrowser(context, updateInfo.downloadUrl)
                                }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color(0xFF0F2438),
                            contentColor = Color(0xFFE5C887)
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(
                            text = if (isDownloadingUpdate) "جاري التحميل..." else "تحديث الآن",
                            fontWeight = FontWeight.Bold
                        )
                    }
                },
                dismissButton = {
                    if (!isDownloadingUpdate) {
                        TextButton(onClick = { availableUpdate = null }) {
                            Text(
                                text = "لاحقاً",
                                color = Color(0xFF64748B),
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            )
        }
        }

        // Safe-area bottom spacer matching the white mobile bottom navigation bar
        Spacer(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color.White)
                .navigationBarsPadding()
        )
    }
}
