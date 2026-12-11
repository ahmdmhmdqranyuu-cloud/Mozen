package com.muslim.azan.data

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Log
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap

object MediaFileManager {
    private const val TAG = "MediaFileManager"
    private const val GALLERY_FOLDER = "AlMuadhin"

    // Set of actively downloading temporary file names to shield them from cache cleanup
    private val activeDownloadFiles = ConcurrentHashMap.newKeySet<String>()

    /**
     * Permanent app-private storage: Survives system reboots, app updates, and cache cleaners.
     * Stored in Context.filesDir/media/<subFolder>
     */
    fun getPermanentDir(context: Context, subFolder: String = "audio"): File {
        val dir = File(context.filesDir, "media/$subFolder")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    /**
     * Temporary cache storage: For transient data and in-progress downloads.
     */
    fun getCacheDir(context: Context, subFolder: String = "downloads"): File {
        val dir = File(context.cacheDir, subFolder)
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    fun isNetworkAvailable(context: Context): Boolean {
        return try {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
            val activeNetwork = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(activeNetwork) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (_: Exception) {
            true
        }
    }

    suspend fun fetchImageBytesFromUrl(imageUrl: String): Result<ByteArray> = withContext(Dispatchers.IO) {
        var connection: HttpURLConnection? = null
        try {
            val url = URL(imageUrl)
            connection = (url.openConnection() as HttpURLConnection).apply {
                connectTimeout = 12000
                readTimeout = 20000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "AlMoazen-Android/2.3")
            }
            connection.connect()
            val code = connection.responseCode
            if (code !in 200..299) {
                return@withContext Result.failure(Exception("فشل الاتصال بالخادم (HTTP $code)"))
            }
            val bytes = connection.inputStream.use { input ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(8192)
                var n: Int
                while (input.read(buf).also { n = it } != -1) {
                    out.write(buf, 0, n)
                }
                out.toByteArray()
            }
            if (bytes.size < 512) {
                return@withContext Result.failure(Exception("بيانات الصورة غير مكتملة"))
            }
            Result.success(bytes)
        } catch (e: Exception) {
            Log.w(TAG, "Failed downloading image: $imageUrl", e)
            Result.failure(e)
        } finally {
            connection?.disconnect()
        }
    }

    suspend fun createShareableImageUri(
        context: Context,
        bytes: ByteArray,
        fileNameHint: String = "wallpaper"
    ): Result<Uri> = withContext(Dispatchers.IO) {
        try {
            if (bytes.isEmpty()) {
                return@withContext Result.failure(IllegalArgumentException("بيانات الصورة فارغة"))
            }
            val isPng = bytes.size >= 4 &&
                bytes[0] == 0x89.toByte() &&
                bytes[1] == 0x50.toByte() &&
                bytes[2] == 0x4E.toByte() &&
                bytes[3] == 0x47.toByte()
            val ext = if (isPng) "png" else "jpg"
            val shareDir = getCacheDir(context, "shared_wallpapers")
            val safeHint = fileNameHint.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(24).ifEmpty { "wallpaper" }
            val outFile = File(shareDir, "${safeHint}_${System.currentTimeMillis()}.$ext")
            FileOutputStream(outFile).use { out ->
                out.write(bytes)
                out.flush()
            }
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
            Result.success(uri)
        } catch (e: Exception) {
            Log.e(TAG, "Failed creating shareable image URI", e)
            Result.failure(e)
        }
    }

    /**
     * Saves image bytes directly into the user's phone gallery (MediaStore Scoped Storage on API 29+).
     * Complies fully with Google Play policies without requiring broad storage permissions.
     */
    suspend fun saveImageToGallery(
        context: Context,
        bytes: ByteArray,
        title: String = "AlMuadhin"
    ): Result<Uri> = withContext(Dispatchers.IO) {
        try {
            if (bytes.isEmpty()) {
                return@withContext Result.failure(IllegalArgumentException("Image bytes cannot be empty"))
            }

            // Validate that bytes represent a valid image
            val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
            if (opts.outWidth <= 0 || opts.outHeight <= 0) {
                return@withContext Result.failure(IllegalArgumentException("Invalid image byte format"))
            }

            val isPng = bytes.size >= 4 &&
                bytes[0] == 0x89.toByte() &&
                bytes[1] == 0x50.toByte() &&
                bytes[2] == 0x4E.toByte() &&
                bytes[3] == 0x47.toByte()
            val ext = if (isPng) "png" else "jpg"
            val mimeType = if (isPng) "image/png" else "image/jpeg"
            val safeName = "almuadhin_${System.currentTimeMillis()}.$ext"

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
                    put(MediaStore.Images.Media.MIME_TYPE, mimeType)
                    put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/$GALLERY_FOLDER")
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: return@withContext Result.failure(Exception("Could not create MediaStore entry"))

                try {
                    resolver.openOutputStream(uri)?.use { out ->
                        out.write(bytes)
                        out.flush()
                    }
                    values.clear()
                    values.put(MediaStore.Images.Media.IS_PENDING, 0)
                    resolver.update(uri, values, null, null)
                    Result.success(uri)
                } catch (e: Exception) {
                    resolver.delete(uri, null, null)
                    throw e
                }
            } else {
                val picturesDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES)
                val appDir = File(picturesDir, GALLERY_FOLDER)
                if (!appDir.exists()) appDir.mkdirs()
                val targetFile = File(appDir, safeName)

                FileOutputStream(targetFile).use { out ->
                    out.write(bytes)
                    out.flush()
                }

                val uri = Uri.fromFile(targetFile)
                val scanIntent = Intent(Intent.ACTION_MEDIA_SCANNER_SCAN_FILE).apply {
                    data = uri
                }
                context.sendBroadcast(scanIntent)
                Result.success(uri)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed saving image to gallery", e)
            Result.failure(e)
        }
    }

    /**
     * Downloads an audio/media file with genuine HTTP Range resumption support.
     * - Resumes from where it stopped if the server supports Accept-Ranges: bytes.
     * - Protects active temporary files from concurrent cache cleanup.
     * - Atomically moves the finished file to permanent storage after byte-integrity validation.
     */
    suspend fun downloadAudioWithResume(
        context: Context,
        audioUrl: String,
        fileName: String
    ): Result<File> = withContext(Dispatchers.IO) {
        val permanentDir = getPermanentDir(context, "audio")
        val targetFile = File(permanentDir, fileName)

        // 1. If already completely downloaded, return immediate success
        if (targetFile.exists() && targetFile.length() > 4096) {
            return@withContext Result.success(targetFile)
        }

        val cacheDir = getCacheDir(context, "downloads")
        val tempFile = File(cacheDir, "$fileName.part")
        val tempFileName = tempFile.name
        activeDownloadFiles.add(tempFileName)

        var connection: HttpURLConnection? = null
        var inputStream: InputStream? = null
        var outputStream: FileOutputStream? = null

        try {
            val url = URL(audioUrl)
            connection = url.openConnection() as HttpURLConnection
            connection.connectTimeout = 15000
            connection.readTimeout = 25000
            connection.instanceFollowRedirects = true

            val existingLength = if (tempFile.exists()) tempFile.length() else 0L
            var appendMode = false

            // Ask for HTTP Range if we already have partial content
            if (existingLength > 0L) {
                connection.setRequestProperty("Range", "bytes=$existingLength-")
            }

            connection.connect()
            val responseCode = connection.responseCode

            if (responseCode == HttpURLConnection.HTTP_PARTIAL) { // 206 Partial Content
                appendMode = true
                Log.d(TAG, "Server supports HTTP Range. Resuming from byte: $existingLength")
            } else if (responseCode == HttpURLConnection.HTTP_OK) { // 200 OK (fresh download or Range not supported)
                appendMode = false
                if (tempFile.exists()) tempFile.delete()
            } else if (responseCode == 416) { // Range Not Satisfiable (file may be complete or modified)
                if (tempFile.exists()) tempFile.delete()
                connection.disconnect()
                // Retry once from start
                val retryConn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15000
                    readTimeout = 25000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "AlMoazen-Android/2.3")
                }
                retryConn.connect()
                val retryCode = retryConn.responseCode
                if (retryCode !in 200..299) {
                    retryConn.disconnect()
                    return@withContext Result.failure(Exception("HTTP retry after 416 failed with code: $retryCode"))
                }
                connection = retryConn
                appendMode = false
            } else {
                return@withContext Result.failure(Exception("HTTP download failed with code: $responseCode"))
            }

            inputStream = connection.inputStream
            outputStream = FileOutputStream(tempFile, appendMode)

            val buffer = ByteArray(8192)
            var bytesRead: Int
            while (inputStream.read(buffer).also { bytesRead = it } != -1) {
                outputStream.write(buffer, 0, bytesRead)
            }
            outputStream.flush()

            // Validate downloaded file integrity (minimum valid MP3/audio size)
            if (tempFile.length() < 2048) {
                tempFile.delete()
                return@withContext Result.failure(Exception("Downloaded file too small or incomplete"))
            }

            // Move atomically to permanent directory
            if (targetFile.exists()) targetFile.delete()
            val moved = tempFile.renameTo(targetFile)
            if (moved) {
                Result.success(targetFile)
            } else {
                // Fallback copy if rename fails across mounts
                tempFile.inputStream().use { input ->
                    targetFile.outputStream().use { output ->
                        input.copyTo(output)
                    }
                }
                tempFile.delete()
                Result.success(targetFile)
            }

        } catch (e: Exception) {
            Log.e(TAG, "Download interrupted for $audioUrl", e)
            Result.failure(e)
        } finally {
            activeDownloadFiles.remove(tempFileName)
            try { outputStream?.close() } catch (ignored: Exception) {}
            try { inputStream?.close() } catch (ignored: Exception) {}
            connection?.disconnect()
        }
    }

    /**
     * Cleans temporary cache files ONLY.
     * - Never touches user permanent media, bookmarks, or saved audio in filesDir/media.
     * - Never deletes active in-progress downloads.
     */
    fun cleanTemporaryCache(context: Context): Long {
        var freedBytes = 0L
        try {
            val cacheDir = context.cacheDir
            if (cacheDir.exists()) {
                cacheDir.walkBottomUp().forEach { file ->
                    if (file.isFile && !activeDownloadFiles.contains(file.name)) {
                        freedBytes += file.length()
                        file.delete()
                    }
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error cleaning cache", e)
        }
        return freedBytes
    }

    // =========================================================================
    // Offline Azan Library Download Manager (filesDir/media/azan/<id>.mp3)
    // =========================================================================
    private data class AzanDownloadState(
        val id: String,
        val status: String,
        val progressPercent: Int,
        val receivedBytes: Long,
        val totalBytes: Long,
        val localUrl: String = "",
        val errorMessage: String = ""
    )

    private val azanExecutor = java.util.concurrent.Executors.newCachedThreadPool()
    private val azanProgressMap = ConcurrentHashMap<String, AzanDownloadState>()
    private val azanCancelFlags = ConcurrentHashMap<String, java.util.concurrent.atomic.AtomicBoolean>()
    private val azanActiveLocks = ConcurrentHashMap.newKeySet<String>()

    fun isValidAzanTrackId(id: String?): Boolean {
        val clean = id?.trim().orEmpty()
        return Regex("^[a-z0-9_-]{2,64}$").matches(clean)
    }

    fun isAllowedAzanAudioUrl(rawUrl: String?): Boolean {
        if (rawUrl.isNullOrBlank()) return false
        return try {
            val parsed = URL(rawUrl.trim())
            if (!"https".equals(parsed.protocol, ignoreCase = true)) return false
            if (!parsed.userInfo.isNullOrBlank()) return false
            if (parsed.port != -1 && parsed.port != 443) return false
            val host = parsed.host.lowercase(java.util.Locale.US)
            host == "archive.org" || host.endsWith(".archive.org") ||
                host == "islamcan.com" || host == "www.islamcan.com" ||
                host == "cdn.islamic.network" ||
                host == "server8.mp3quran.net"
        } catch (_: Exception) {
            false
        }
    }

    fun hasValidAudioHeaderAndSize(file: File): Boolean {
        if (!file.exists() || !file.isFile || file.length() < 4096L) return false
        return try {
            val header = ByteArray(16)
            val readCount = file.inputStream().use { it.read(header) }
            if (readCount < 8) return false
            val isId3 = header[0] == 0x49.toByte() && header[1] == 0x44.toByte() && header[2] == 0x33.toByte()
            val isMpegSync = (header[0].toInt() and 0xFF) == 0xFF && (header[1].toInt() and 0xE0) == 0xE0
            val isOgg = header[0] == 0x4F.toByte() && header[1] == 0x67.toByte() && header[2] == 0x67.toByte() && header[3] == 0x53.toByte()
            val isFlac = header[0] == 0x66.toByte() && header[1] == 0x4C.toByte() && header[2] == 0x61.toByte() && header[3] == 0x43.toByte()
            val isRiff = header[0] == 0x52.toByte() && header[1] == 0x49.toByte() && header[2] == 0x46.toByte() && header[3] == 0x46.toByte()
            val isMp4Ftyp = header[4] == 0x66.toByte() && header[5] == 0x74.toByte() && header[6] == 0x79.toByte() && header[7] == 0x70.toByte()
            isId3 || isMpegSync || isOgg || isFlac || isRiff || isMp4Ftyp
        } catch (_: Exception) {
            false
        }
    }

    fun getDownloadedAzanFile(context: Context, trackIdOrFileName: String?): File? {
        val raw = trackIdOrFileName?.trim().orEmpty()
        if (raw.isEmpty()) return null
        val cleanId = if (raw.endsWith(".mp3")) raw.removeSuffix(".mp3") else raw
        if (!isValidAzanTrackId(cleanId)) return null
        val file = File(getPermanentDir(context, "azan"), "$cleanId.mp3")
        return if (file.exists() && file.isFile && file.length() >= 4096L) file else null
    }

    fun startAzanLibraryDownload(context: Context, trackId: String?, rawUrl: String?): Boolean {
        val appCtx = context.applicationContext
        val cleanId = trackId?.trim().orEmpty()
        if (!isValidAzanTrackId(cleanId) || !isAllowedAzanAudioUrl(rawUrl)) {
            azanProgressMap[cleanId] = AzanDownloadState(
                id = cleanId,
                status = "error",
                progressPercent = 0,
                receivedBytes = 0L,
                totalBytes = 0L,
                errorMessage = "رابط أو معرّف الأذان غير مسموح به"
            )
            return false
        }

        val azanDir = getPermanentDir(appCtx, "azan")
        val targetFile = File(azanDir, "$cleanId.mp3")
        val localVirtualUrl = "https://appassets.androidplatform.net/downloaded-azan/$cleanId.mp3"
        if (hasValidAudioHeaderAndSize(targetFile)) {
            azanProgressMap[cleanId] = AzanDownloadState(
                id = cleanId,
                status = "completed",
                progressPercent = 100,
                receivedBytes = targetFile.length(),
                totalBytes = targetFile.length(),
                localUrl = localVirtualUrl
            )
            return true
        }

        if (!azanActiveLocks.add(cleanId)) {
            return true
        }

        val cancelFlag = java.util.concurrent.atomic.AtomicBoolean(false)
        azanCancelFlags[cleanId] = cancelFlag

        val partDir = getCacheDir(appCtx, "azan_downloads")
        val partFile = File(partDir, "$cleanId.mp3.part")
        activeDownloadFiles.add(partFile.name)

        val initialOffset = if (partFile.exists()) partFile.length() else 0L
        azanProgressMap[cleanId] = AzanDownloadState(
            id = cleanId,
            status = "downloading",
            progressPercent = if (initialOffset > 0L) 5 else 1,
            receivedBytes = initialOffset,
            totalBytes = 0L
        )

        azanExecutor.execute {
            var connection: HttpURLConnection? = null
            var input: InputStream? = null
            var output: FileOutputStream? = null
            try {
                var currentUrl = URL(rawUrl!!.trim())
                var redirects = 0
                var existingBytes = if (partFile.exists()) partFile.length() else 0L
                var appendMode = false

                while (true) {
                    if (cancelFlag.get()) {
                        azanProgressMap[cleanId] = AzanDownloadState(
                            id = cleanId,
                            status = "cancelled",
                            progressPercent = 0,
                            receivedBytes = existingBytes,
                            totalBytes = 0L,
                            errorMessage = "تم إلغاء التحميل"
                        )
                        return@execute
                    }
                    connection?.disconnect()
                    connection = (currentUrl.openConnection() as HttpURLConnection).apply {
                        connectTimeout = 15000
                        readTimeout = 25000
                        instanceFollowRedirects = false
                        setRequestProperty("User-Agent", "AlMoazen-Android/2.3")
                        if (existingBytes > 0L) {
                            setRequestProperty("Range", "bytes=$existingBytes-")
                        }
                    }
                    connection.connect()
                    val code = connection.responseCode
                    if (code in listOf(301, 302, 303, 307, 308)) {
                        val loc = connection.getHeaderField("Location")
                        if (loc.isNullOrBlank() || redirects >= 5) {
                            throw Exception("تعذر متابعة التحويل من الخادم")
                        }
                        val nextUrl = URL(currentUrl, loc)
                        if (!isAllowedAzanAudioUrl(nextUrl.toString())) {
                            throw Exception("تم رفض التحويل لمصدر غير موثوق")
                        }
                        currentUrl = nextUrl
                        redirects++
                        continue
                    }
                    if (code == HttpURLConnection.HTTP_PARTIAL && existingBytes > 0L) {
                        appendMode = true
                        break
                    } else if (code == HttpURLConnection.HTTP_OK) {
                        appendMode = false
                        existingBytes = 0L
                        if (partFile.exists()) partFile.delete()
                        break
                    } else if (code == 416) {
                        appendMode = false
                        existingBytes = 0L
                        if (partFile.exists()) partFile.delete()
                        continue
                    } else {
                        throw Exception("فشل التحميل من الخادم (HTTP $code)")
                    }
                }

                val conn = connection ?: throw Exception("تعذر الاتصال بالخادم")
                val contentRange = conn.getHeaderField("Content-Range") ?: ""
                val contentLen = conn.contentLengthLong
                val totalExpected = run {
                    val slashIdx = contentRange.lastIndexOf('/')
                    if (slashIdx > 0 && slashIdx < contentRange.length - 1) {
                        contentRange.substring(slashIdx + 1).trim().toLongOrNull() ?: 0L
                    } else if (contentLen > 0L) {
                        if (appendMode) existingBytes + contentLen else contentLen
                    } else {
                        0L
                    }
                }

                input = conn.inputStream
                output = FileOutputStream(partFile, appendMode)
                val buf = ByteArray(8192)
                var received = existingBytes
                var bytesRead: Int
                while (input.read(buf).also { bytesRead = it } != -1) {
                    if (cancelFlag.get()) {
                        output.flush()
                        val pct = if (totalExpected > 0L) ((received * 100L) / totalExpected).toInt().coerceIn(0, 99) else 0
                        azanProgressMap[cleanId] = AzanDownloadState(
                            id = cleanId,
                            status = "cancelled",
                            progressPercent = pct,
                            receivedBytes = received,
                            totalBytes = totalExpected,
                            errorMessage = "تم إلغاء التحميل"
                        )
                        return@execute
                    }
                    output.write(buf, 0, bytesRead)
                    received += bytesRead
                    val pct = if (totalExpected > 0L) ((received * 100L) / totalExpected).toInt().coerceIn(1, 99) else 50
                    azanProgressMap[cleanId] = AzanDownloadState(
                        id = cleanId,
                        status = "downloading",
                        progressPercent = pct,
                        receivedBytes = received,
                        totalBytes = totalExpected
                    )
                }
                output.flush()
                output.close()
                output = null

                if (!hasValidAudioHeaderAndSize(partFile)) {
                    partFile.delete()
                    throw Exception("الملف الصوتي المحمّل تالف أو غير مكتمل")
                }

                if (targetFile.exists()) targetFile.delete()
                if (!partFile.renameTo(targetFile)) {
                    partFile.inputStream().use { src ->
                        targetFile.outputStream().use { dst -> src.copyTo(dst) }
                    }
                    partFile.delete()
                }

                azanProgressMap[cleanId] = AzanDownloadState(
                    id = cleanId,
                    status = "completed",
                    progressPercent = 100,
                    receivedBytes = targetFile.length(),
                    totalBytes = targetFile.length(),
                    localUrl = localVirtualUrl
                )
            } catch (e: Exception) {
                Log.w(TAG, "Azan library download error for $cleanId", e)
                val partialLen = if (partFile.exists()) partFile.length() else 0L
                val cur = azanProgressMap[cleanId]
                azanProgressMap[cleanId] = AzanDownloadState(
                    id = cleanId,
                    status = if (cancelFlag.get()) "cancelled" else "error",
                    progressPercent = cur?.progressPercent ?: 0,
                    receivedBytes = partialLen,
                    totalBytes = cur?.totalBytes ?: 0L,
                    errorMessage = if (cancelFlag.get()) "تم إلغاء التحميل" else (e.message ?: "تعذر إكمال التحميل")
                )
            } finally {
                activeDownloadFiles.remove(partFile.name)
                azanActiveLocks.remove(cleanId)
                try { output?.close() } catch (_: Exception) {}
                try { input?.close() } catch (_: Exception) {}
                connection?.disconnect()
            }
        }
        return true
    }

    fun cancelAzanLibraryDownload(context: Context, trackId: String?): Boolean {
        val cleanId = trackId?.trim().orEmpty()
        if (!isValidAzanTrackId(cleanId)) return false
        azanCancelFlags[cleanId]?.set(true)
        val cur = azanProgressMap[cleanId]
        val partFile = File(getCacheDir(context, "azan_downloads"), "$cleanId.mp3.part")
        val partialLen = if (partFile.exists()) partFile.length() else (cur?.receivedBytes ?: 0L)
        azanProgressMap[cleanId] = AzanDownloadState(
            id = cleanId,
            status = "cancelled",
            progressPercent = cur?.progressPercent ?: 0,
            receivedBytes = partialLen,
            totalBytes = cur?.totalBytes ?: 0L,
            errorMessage = "تم إلغاء التحميل"
        )
        return true
    }

    fun deleteAzanLibraryTrack(context: Context, trackId: String?): Boolean {
        val cleanId = trackId?.trim().orEmpty()
        if (!isValidAzanTrackId(cleanId)) return false
        cancelAzanLibraryDownload(context, cleanId)
        val targetFile = File(getPermanentDir(context, "azan"), "$cleanId.mp3")
        val partFile = File(getCacheDir(context, "azan_downloads"), "$cleanId.mp3.part")
        val d1 = if (targetFile.exists()) targetFile.delete() else true
        if (partFile.exists()) partFile.delete()
        azanProgressMap.remove(cleanId)
        return d1
    }

    fun getDownloadedAzansJson(context: Context): String {
        val arr = org.json.JSONArray()
        val azanDir = getPermanentDir(context, "azan")
        azanDir.listFiles()?.sortedBy { it.name }?.forEach { file ->
            if (file.isFile && file.name.endsWith(".mp3") && file.length() >= 4096L) {
                val id = file.name.removeSuffix(".mp3")
                if (isValidAzanTrackId(id)) {
                    arr.put(
                        org.json.JSONObject().apply {
                            put("id", id)
                            put("sizeBytes", file.length())
                            put("url", "https://appassets.androidplatform.net/downloaded-azan/$id.mp3")
                        }
                    )
                }
            }
        }
        return arr.toString()
    }

    fun getAzanLibraryDownloadProgressJson(context: Context, trackId: String?): String {
        val cleanId = trackId?.trim().orEmpty()
        val targetFile = if (isValidAzanTrackId(cleanId)) File(getPermanentDir(context, "azan"), "$cleanId.mp3") else null
        if (targetFile != null && hasValidAudioHeaderAndSize(targetFile)) {
            return org.json.JSONObject().apply {
                put("status", "completed")
                put("progressPercent", 100)
                put("receivedBytes", targetFile.length())
                put("totalBytes", targetFile.length())
                put("localUrl", "https://appassets.androidplatform.net/downloaded-azan/$cleanId.mp3")
                put("errorMessage", "")
            }.toString()
        }
        val state = azanProgressMap[cleanId]
        return org.json.JSONObject().apply {
            put("status", state?.status ?: "idle")
            put("progressPercent", state?.progressPercent ?: 0)
            put("receivedBytes", state?.receivedBytes ?: 0L)
            put("totalBytes", state?.totalBytes ?: 0L)
            put("localUrl", state?.localUrl ?: "")
            put("errorMessage", state?.errorMessage ?: "")
        }.toString()
    }
}
