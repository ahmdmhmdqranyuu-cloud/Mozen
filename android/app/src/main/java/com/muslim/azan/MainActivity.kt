package com.muslim.azan

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import com.muslim.azan.data.NativePreferences
import com.muslim.azan.data.PermissionMonitorNotifier
import com.muslim.azan.data.SystemPermissionHelper
import com.muslim.azan.service.VolumeKeyStopPolicy
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class MainActivity : ComponentActivity() {

    private lateinit var prefs: NativePreferences
    private lateinit var assetHandler: WebViewAssetHandler
    private lateinit var webBridge: AndroidWebBridge
    private lateinit var webView: WebView
    private var splashOverlay: View? = null

    private var pendingRoute: String? = null
    private var pageLoaded = false

    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null
    private var pendingAudioPermissionRequest: PermissionRequest? = null
    private var pendingFileChooserCallback: ValueCallback<Array<Uri>>? = null

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val granted = (results[Manifest.permission.ACCESS_FINE_LOCATION] == true) ||
            (results[Manifest.permission.ACCESS_COARSE_LOCATION] == true) ||
            SystemPermissionHelper.checkPermissions(this).locationGranted

        val geoOrigin = pendingGeoOrigin
        val geoCb = pendingGeoCallback
        pendingGeoOrigin = null
        pendingGeoCallback = null
        if (geoOrigin != null && geoCb != null) {
            geoCb.invoke(geoOrigin, granted, false)
        }
        notifyPermissionsResumedToWeb()
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            lifecycleScope.launch(Dispatchers.IO) {
                PermissionMonitorNotifier.evaluateAndSyncNotifications(applicationContext, prefs.language)
            }
        }
        notifyPermissionsResumedToWeb()
    }

    private val audioPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val req = pendingAudioPermissionRequest
        pendingAudioPermissionRequest = null
        if (req != null) {
            if (granted) {
                req.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                req.deny()
            }
        }
        notifyPermissionsResumedToWeb()
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFileChooserCallback
        pendingFileChooserCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode != RESULT_OK || result.data == null) {
            callback.onReceiveValue(null)
            return@registerForActivityResult
        }

        val data = result.data
        val sourceUris = mutableListOf<Uri>()
        data?.clipData?.let { clip ->
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i)?.uri?.let { sourceUris.add(it) }
            }
        }
        if (sourceUris.isEmpty()) {
            data?.data?.let { sourceUris.add(it) }
        }

        if (sourceUris.isEmpty()) {
            callback.onReceiveValue(null)
            return@registerForActivityResult
        }

        val takeFlags = (data?.flags ?: 0) and Intent.FLAG_GRANT_READ_URI_PERMISSION
        lifecycleScope.launch(Dispatchers.IO) {
            val resolvedUris = mutableListOf<Uri>()
            for (uri in sourceUris) {
                try {
                    if (takeFlags != 0) {
                        try {
                            contentResolver.takePersistableUriPermission(
                                uri,
                                Intent.FLAG_GRANT_READ_URI_PERMISSION
                            )
                        } catch (_: SecurityException) {
                            // Some providers grant transient read access only; immediate cache copy handles both safely.
                        }
                    }
                    val cached = copyDocumentUriToCacheProvider(uri)
                    if (cached != null) {
                        resolvedUris.add(cached)
                    }
                } catch (_: Exception) {
                }
            }
            withContext(Dispatchers.Main) {
                if (resolvedUris.isNotEmpty()) {
                    callback.onReceiveValue(resolvedUris.toTypedArray())
                } else {
                    callback.onReceiveValue(null)
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(
                Color.parseColor("#FBF6E8"),
                Color.parseColor("#FBF6E8")
            ),
            navigationBarStyle = SystemBarStyle.light(
                Color.parseColor("#FBF6E8"),
                Color.parseColor("#FBF6E8")
            )
        )
        super.onCreate(savedInstanceState)

        prefs = NativePreferences(this)
        assetHandler = WebViewAssetHandler(this)
        webBridge = AndroidWebBridge(this, prefs)
        pendingRoute = intent?.getStringExtra("open_route")

        val rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#FBF6E8"))
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#FBF6E8"))
            overScrollMode = View.OVER_SCROLL_NEVER
            configureWebSettings(settings)

            addJavascriptInterface(webBridge, "AndroidBridge")
            addJavascriptInterface(webBridge, "Android")
            addJavascriptInterface(webBridge, "AndroidPrayerBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    return assetHandler.shouldInterceptRequest(request)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    if ("https".equals(uri.scheme, ignoreCase = true) &&
                        WebViewAssetHandler.ASSET_HOST.equals(uri.host, ignoreCase = true)
                    ) {
                        return false
                    }
                    if (!"https".equals(uri.scheme, ignoreCase = true) || uri.host.isNullOrBlank()) {
                        return true
                    }
                    return try {
                        val viewIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                            addCategory(Intent.CATEGORY_BROWSABLE)
                        }
                        startActivity(viewIntent)
                        true
                    } catch (_: Exception) {
                        true
                    }
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    pageLoaded = true
                    injectRuntimeBootstrap(view)
                    dismissSplashOverlay()
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onGeolocationPermissionsShowPrompt(
                    origin: String?,
                    callback: GeolocationPermissions.Callback?
                ) {
                    if (callback == null || origin == null) return
                    if (!origin.startsWith(WebViewAssetHandler.ASSET_ORIGIN)) {
                        callback.invoke(origin, false, false)
                        return
                    }
                    if (SystemPermissionHelper.checkPermissions(this@MainActivity).locationGranted) {
                        callback.invoke(origin, true, false)
                    } else {
                        pendingGeoOrigin = origin
                        pendingGeoCallback = callback
                        locationPermissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                            )
                        )
                    }
                }

                override fun onPermissionRequest(request: PermissionRequest?) {
                    if (request == null) return
                    val originStr = request.origin?.toString().orEmpty()
                    if (!originStr.startsWith(WebViewAssetHandler.ASSET_ORIGIN)) {
                        request.deny()
                        return
                    }
                    val resources = request.resources ?: emptyArray()
                    if (resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                        val granted = ContextCompat.checkSelfPermission(
                            this@MainActivity,
                            Manifest.permission.RECORD_AUDIO
                        ) == PackageManager.PERMISSION_GRANTED
                        if (granted) {
                            request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                        } else {
                            pendingAudioPermissionRequest = request
                            audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        }
                    } else {
                        request.deny()
                    }
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    if (filePathCallback == null) return false
                    val url = webView?.url.orEmpty()
                    if (url.isNotEmpty() && !url.startsWith(WebViewAssetHandler.ASSET_ORIGIN)) {
                        filePathCallback.onReceiveValue(null)
                        return false
                    }

                    pendingFileChooserCallback?.onReceiveValue(null)
                    pendingFileChooserCallback = filePathCallback

                    val mimeList = buildAcceptedMimeTypes(fileChooserParams?.acceptTypes)
                    val openDocIntent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, mimeList)
                        addFlags(
                            Intent.FLAG_GRANT_READ_URI_PERMISSION or
                                Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                        )
                        if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                    }

                    return try {
                        fileChooserLauncher.launch(openDocIntent)
                        true
                    } catch (_: Exception) {
                        try {
                            val fallbackIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = "*/*"
                                putExtra(Intent.EXTRA_MIME_TYPES, mimeList)
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            }
                            fileChooserLauncher.launch(
                                Intent.createChooser(fallbackIntent, "اختيار ملف")
                            )
                            true
                        } catch (_: Exception) {
                            pendingFileChooserCallback?.onReceiveValue(null)
                            pendingFileChooserCallback = null
                            false
                        }
                    }
                }
            }
        }

        val splash = createBrandSplashOverlay()
        splashOverlay = splash

        rootContainer.addView(webView)
        rootContainer.addView(splash)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val sysBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(sysBars.left, sysBars.top, sysBars.right, sysBars.bottom)
            insets
        }

        setContentView(rootContainer)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (pageLoaded) {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('nativeHardwareBack'));",
                        null
                    )
                } else {
                    finish()
                }
            }
        })

        // Fail-safe dismissal if WebView renders earlier or slowly
        rootContainer.postDelayed({ dismissSplashOverlay() }, 2400L)

        webView.loadUrl(WebViewAssetHandler.ENTRY_URL)

        // Proactively request POST_NOTIFICATIONS once on Android 13+ if missing
        maybeRequestInitialNotificationPermission()

        // Autonomously reconcile ringer restore, monitor notifications, and keep native alarm backup healthy
        lifecycleScope.launch(Dispatchers.IO) {
            RingerRestoreCoordinator.reconcileOrRescheduleOnWake(applicationContext)
            val nowMs = System.currentTimeMillis()
            if (nowMs - prefs.lastWebScheduleSyncMs > 6L * 3600_000L) {
                BootReceiver.recalculateAndScheduleAll(applicationContext)
            }
            if (prefs.onboardingCompleted) {
                PermissionMonitorNotifier.evaluateAndSyncNotifications(applicationContext, prefs.language)
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebSettings(settings: WebSettings) {
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        @Suppress("DEPRECATION")
        settings.allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        settings.allowUniversalAccessFromFileURLs = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.safeBrowsingEnabled = true
        }
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.textZoom = 100
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.setGeolocationEnabled(true)
        settings.cacheMode = WebSettings.LOAD_DEFAULT
    }

    private fun createBrandSplashOverlay(): View {
        val container = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#FBF4DF"))
        }

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            )
        }

        val dp = resources.displayMetrics.density
        val iconView = ImageView(this).apply {
            setImageResource(R.drawable.ic_rafeeq_app_icon)
            scaleType = ImageView.ScaleType.CENTER_CROP
            layoutParams = LinearLayout.LayoutParams((118 * dp).toInt(), (118 * dp).toInt()).apply {
                bottomMargin = (14 * dp).toInt()
            }
        }
        val titleView = TextView(this).apply {
            text = if (prefs.language == "en") "Rafeeq Al-Muslim" else "رفيق المسلم"
            setTextColor(Color.parseColor("#104B40"))
            textSize = 23f
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
        }
        val subtitleView = TextView(this).apply {
            text = if (prefs.language == "en") {
                "Your Islamic Companion in the Path of Faith"
            } else {
                "مؤذنك الإسلامي .. رفيقك في طريق الإيمان"
            }
            setTextColor(Color.parseColor("#9A7732"))
            textSize = 12.5f
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            setPadding(0, (6 * dp).toInt(), 0, 0)
        }

        col.addView(iconView)
        col.addView(titleView)
        col.addView(subtitleView)
        container.addView(col)
        return container
    }

    private fun dismissSplashOverlay() {
        val overlay = splashOverlay ?: return
        if (overlay.visibility == View.GONE) return
        overlay.animate()
            .alpha(0f)
            .setDuration(260L)
            .withEndAction {
                overlay.visibility = View.GONE
            }
            .start()
    }

    private fun injectRuntimeBootstrap(view: WebView?) {
        val targetView = view ?: return
        val apiBaseQuoted = JSONObject.quote("")
        val route = pendingRoute
        pendingRoute = null
        val routeScript = if (!route.isNullOrBlank()) {
            val safeRoute = JSONObject.quote(route)
            "window.dispatchEvent(new CustomEvent('nativeOpenRoute', { detail: { route: $safeRoute } }));"
        } else {
            ""
        }
        val script = "window.__MOAZEN_API_BASE__ = window.__MOAZEN_API_BASE__ || $apiBaseQuoted; $routeScript"
        targetView.evaluateJavascript(script, null)
    }

    private fun maybeRequestInitialNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        val granted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) return

        val sp = getSharedPreferences("azan_reminders_prefs", MODE_PRIVATE)
        if (!sp.getBoolean("prompted_post_notifications_once", false)) {
            sp.edit().putBoolean("prompted_post_notifications_once", true).apply()
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    fun requestLocationPermissionFromBridge() {
        if (SystemPermissionHelper.checkPermissions(this).locationGranted) {
            if (!SystemPermissionHelper.isDeviceLocationEnabled(this)) {
                SystemPermissionHelper.openLocationSourceSettings(this)
            }
            notifyPermissionsResumedToWeb()
            return
        }
        locationPermissionLauncher.launch(
            arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            )
        )
    }

    fun requestNotificationPermissionFromBridge() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                notifyPermissionsResumedToWeb()
            } else {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } else {
            SystemPermissionHelper.openNotificationSettings(this)
        }
    }

    fun requestMicrophonePermissionFromBridge() {
        val granted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            notifyPermissionsResumedToWeb()
        } else {
            audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    fun dispatchWebAudioFocusChange(focusChange: Int) {
        if (!pageLoaded) return
        runOnUiThread {
            val state = when (focusChange) {
                AudioManager.AUDIOFOCUS_GAIN -> "AUDIOFOCUS_GAIN"
                AudioManager.AUDIOFOCUS_LOSS -> "AUDIOFOCUS_LOSS"
                AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> "AUDIOFOCUS_LOSS_TRANSIENT"
                AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> "AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK"
                else -> return@runOnUiThread
            }
            val safe = JSONObject.quote(state)
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('nativeAudioFocusChange', { detail: $safe }));",
                null
            )
        }
    }

    private fun notifyPermissionsResumedToWeb() {
        if (!pageLoaded) return
        runOnUiThread {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('androidPermissionsResume'));",
                null
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val targetRoute = intent.getStringExtra("open_route")
        if (!targetRoute.isNullOrBlank()) {
            if (pageLoaded) {
                val safeRoute = JSONObject.quote(targetRoute)
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('nativeOpenRoute', { detail: { route: $safeRoute } }));",
                    null
                )
            } else {
                pendingRoute = targetRoute
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.onResume()
        }
        val status = SystemPermissionHelper.checkPermissions(this)
        prefs.canScheduleExactAlarms = status.exactAlarmsGranted
        prefs.isIgnoringBatteryOptimizations = status.batteryUnrestricted

        notifyPermissionsResumedToWeb()

        lifecycleScope.launch(Dispatchers.IO) {
            RingerRestoreCoordinator.reconcileOrRescheduleOnWake(applicationContext)
            val nowMs = System.currentTimeMillis()
            if (nowMs - prefs.lastWebScheduleSyncMs > 6L * 3600_000L) {
                BootReceiver.recalculateAndScheduleAll(applicationContext)
            }
            if (prefs.onboardingCompleted) {
                PermissionMonitorNotifier.evaluateAndSyncNotifications(applicationContext, prefs.language)
            }
        }
    }

    override fun onPause() {
        if (::webView.isInitialized) {
            webView.onPause()
        }
        super.onPause()
    }

    override fun onDestroy() {
        pendingFileChooserCallback?.onReceiveValue(null)
        pendingFileChooserCallback = null
        if (::webView.isInitialized) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.destroy()
        }
        super.onDestroy()
    }

    private fun buildAcceptedMimeTypes(acceptTypes: Array<String>?): Array<String> {
        val defaultMimes = linkedSetOf(
            "application/pdf",
            "text/plain",
            "image/*",
            "audio/*"
        )
        if (acceptTypes.isNullOrEmpty()) {
            return defaultMimes.toTypedArray()
        }
        val parsed = linkedSetOf<String>()
        for (raw in acceptTypes) {
            raw.split(",").forEach { token ->
                val clean = token.trim().lowercase()
                when {
                    clean.isEmpty() -> Unit
                    clean.contains("/") -> parsed.add(clean)
                    clean.startsWith(".") -> {
                        val ext = clean.removePrefix(".")
                        val mapped = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
                        if (!mapped.isNullOrBlank()) {
                            parsed.add(mapped)
                        } else if (ext == "txt") {
                            parsed.add("text/plain")
                        } else if (ext == "pdf") {
                            parsed.add("application/pdf")
                        }
                    }
                }
            }
        }
        if (parsed.isEmpty()) {
            return defaultMimes.toTypedArray()
        }
        parsed.addAll(defaultMimes)
        return parsed.toTypedArray()
    }

    private fun copyDocumentUriToCacheProvider(uri: Uri): Uri? {
        val maxBytes = 20L * 1024L * 1024L
        var displayName = "upload_${System.currentTimeMillis()}"
        var declaredSize = -1L

        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (nameIdx >= 0) {
                    val fetchedName = cursor.getString(nameIdx)
                    if (!fetchedName.isNullOrBlank()) {
                        displayName = fetchedName
                    }
                }
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                    declaredSize = cursor.getLong(sizeIdx)
                }
            }
        }

        if (declaredSize > maxBytes) {
            return null
        }

        val mime = contentResolver.getType(uri).orEmpty()
        val extFromMime = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime)
        val sanitizedBase = displayName
            .replace(Regex("[^a-zA-Z0-9\\u0600-\\u06FF._-]"), "_")
            .take(80)
            .ifBlank { "document_${System.currentTimeMillis()}" }
        val finalName = if (!sanitizedBase.contains(".") && !extFromMime.isNullOrBlank()) {
            "$sanitizedBase.$extFromMime"
        } else {
            sanitizedBase
        }

        val uploadDir = File(cacheDir, "sheikh_uploads")
        if (!uploadDir.exists()) uploadDir.mkdirs()

        // Clean stale cached upload files older than 2 hours
        val cutoff = System.currentTimeMillis() - 2L * 3600_000L
        uploadDir.listFiles()?.forEach { old ->
            if (old.lastModified() < cutoff) {
                old.delete()
            }
        }

        val outFile = File(uploadDir, "${System.currentTimeMillis()}_$finalName")
        contentResolver.openInputStream(uri)?.use { input ->
            FileOutputStream(outFile).use { output ->
                val buffer = ByteArray(16 * 1024)
                var totalRead = 0L
                while (true) {
                    val read = input.read(buffer)
                    if (read <= 0) break
                    totalRead += read
                    if (totalRead > maxBytes) {
                        outFile.delete()
                        return null
                    }
                    output.write(buffer, 0, read)
                }
                output.flush()
            }
        } ?: return null

        if (outFile.length() <= 0L) {
            outFile.delete()
            return null
        }

        return FileProvider.getUriForFile(this, "$packageName.fileprovider", outFile)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN && prefs.volumeKeyStopsAzan) {
            val nativePlaying = VolumeKeyStopPolicy.shouldStopAzanOnVolumeDown(
                settingEnabled = prefs.volumeKeyStopsAzan,
                servicePlayingNow = AzkarAudioService.isPlayingNow,
                activeSection = AzkarAudioService.currentSection
            )
            if (nativePlaying) {
                val stopIntent = Intent(this, AzkarAudioService::class.java).apply {
                    action = AzkarAudioService.ACTION_MUTE_AUDIO_ONLY
                }
                startService(stopIntent)
            }
            if (pageLoaded) {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('nativeVolumeDownStopAzan'));",
                    null
                )
            }
            if (nativePlaying) {
                return true
            }
        }
        return super.onKeyDown(keyCode, event)
    }
}
