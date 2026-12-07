package com.muslim.azan

import android.content.Context
import android.content.res.AssetManager
import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.util.Locale

/**
 * Offline asset request handler for the bundled React PWA (`assets/webapp/`) and shared
 * audio/data resources (`assets/audio/`, `assets/data/`) served under HTTPS origin
 * `https://appassets.androidplatform.net/` with full MIME types and HTTP 206 byte-range seeking.
 */
class WebViewAssetHandler(context: Context) {

    private val appContext: Context = context.applicationContext
    private val assets: AssetManager = appContext.assets

    fun shouldInterceptRequest(request: WebResourceRequest?): WebResourceResponse? {
        val url = request?.url ?: return null
        if (!"https".equals(url.scheme, ignoreCase = true) ||
            !ASSET_HOST.equals(url.host, ignoreCase = true)
        ) {
            return null
        }

        val rawPath = url.path ?: "/"
        val decodedPath = try {
            Uri.decode(rawPath)
        } catch (_: Exception) {
            rawPath
        }

        if (decodedPath.contains("..") || decodedPath.contains('\\') || decodedPath.contains('\u0000')) {
            return errorResponse(403, "Forbidden")
        }

        var cleanPath = decodedPath.trimStart('/')
        if (cleanPath.isEmpty()) {
            cleanPath = "index.html"
        }

        val rangeHeader = request.requestHeaders?.entries
            ?.firstOrNull { "range".equals(it.key, ignoreCase = true) }
            ?.value

        if (cleanPath.startsWith("downloaded-azan/")) {
            val fileName = cleanPath.removePrefix("downloaded-azan/")
            if (!Regex("^[a-z0-9_-]{2,64}\\.mp3$").matches(fileName)) {
                return errorResponse(403, "Forbidden")
            }
            val downloadedFile = java.io.File(java.io.File(appContext.filesDir, "media/azan"), fileName)
            if (!downloadedFile.exists() || !downloadedFile.isFile || downloadedFile.length() < 4096L) {
                return errorResponse(404, "Not Found")
            }
            return try {
                if (!rangeHeader.isNullOrBlank() && rangeHeader.trim().lowercase(Locale.US).startsWith("bytes=")) {
                    serveDownloadedFileRangeResponse(downloadedFile, rangeHeader)
                } else {
                    serveDownloadedFileFullResponse(downloadedFile)
                }
            } catch (_: Exception) {
                errorResponse(404, "Not Found")
            }
        }

        val resolvedAssetPath = resolveAssetPath(cleanPath)
            ?: return errorResponse(404, "Not Found")

        val mimeType = resolveMimeType(resolvedAssetPath)
        val encoding = if (isTextMimeType(mimeType)) "UTF-8" else null

        return try {
            if (!rangeHeader.isNullOrBlank() && rangeHeader.trim().lowercase(Locale.US).startsWith("bytes=")) {
                serveRangeResponse(resolvedAssetPath, mimeType, encoding, rangeHeader)
            } else {
                serveFullResponse(resolvedAssetPath, mimeType, encoding)
            }
        } catch (_: Exception) {
            errorResponse(404, "Not Found")
        }
    }

    private fun serveDownloadedFileFullResponse(file: java.io.File): WebResourceResponse {
        val stream = java.io.FileInputStream(file)
        val headers = mapOf(
            "Access-Control-Allow-Origin" to ASSET_ORIGIN,
            "Accept-Ranges" to "bytes",
            "Content-Length" to file.length().toString(),
            "Cache-Control" to "public, max-age=31536000, immutable"
        )
        return WebResourceResponse("audio/mpeg", null, 200, "OK", headers, stream)
    }

    private fun serveDownloadedFileRangeResponse(
        file: java.io.File,
        rangeHeader: String
    ): WebResourceResponse {
        val totalLength = file.length()
        if (totalLength <= 0L) {
            return serveDownloadedFileFullResponse(file)
        }
        val spec = rangeHeader.substringAfter('=').trim().substringBefore(',')
        val dashIdx = spec.indexOf('-')
        if (dashIdx < 0) {
            return serveDownloadedFileFullResponse(file)
        }
        val startPart = spec.substring(0, dashIdx).trim()
        val endPart = spec.substring(dashIdx + 1).trim()
        val start: Long
        val end: Long
        if (startPart.isEmpty()) {
            val suffix = endPart.toLongOrNull()?.coerceAtLeast(1L) ?: return errorResponse(416, "Range Not Satisfiable")
            start = (totalLength - suffix).coerceAtLeast(0L)
            end = totalLength - 1L
        } else {
            start = startPart.toLongOrNull() ?: return errorResponse(416, "Range Not Satisfiable")
            val parsedEnd = if (endPart.isEmpty()) totalLength - 1L else (endPart.toLongOrNull() ?: (totalLength - 1L))
            end = parsedEnd.coerceAtMost(totalLength - 1L)
        }
        if (start < 0L || start >= totalLength || end < start) {
            return WebResourceResponse(
                "text/plain",
                "UTF-8",
                416,
                "Range Not Satisfiable",
                mapOf(
                    "Content-Range" to "bytes */$totalLength",
                    "Access-Control-Allow-Origin" to ASSET_ORIGIN
                ),
                ByteArrayInputStream(ByteArray(0))
            )
        }
        val contentLength = end - start + 1L
        val rawStream = java.io.FileInputStream(file)
        skipExact(rawStream, start)
        val boundedStream = BoundedAssetInputStream(rawStream, contentLength)
        val headers = mapOf(
            "Access-Control-Allow-Origin" to ASSET_ORIGIN,
            "Accept-Ranges" to "bytes",
            "Content-Range" to "bytes $start-$end/$totalLength",
            "Content-Length" to contentLength.toString(),
            "Cache-Control" to "public, max-age=31536000"
        )
        return WebResourceResponse("audio/mpeg", null, 206, "Partial Content", headers, boundedStream)
    }

    private fun resolveAssetPath(cleanPath: String): String? {
        val webappCandidate = "webapp/$cleanPath"
        if (assetExists(webappCandidate)) {
            return webappCandidate
        }
        if (assetExists(cleanPath)) {
            return cleanPath
        }
        val lastSegment = cleanPath.substringAfterLast('/')
        if (!lastSegment.contains('.') && assetExists("webapp/index.html")) {
            return "webapp/index.html"
        }
        return null
    }

    private fun assetExists(assetPath: String): Boolean {
        return try {
            assets.open(assetPath).use { true }
        } catch (_: Exception) {
            false
        }
    }

    private fun computeAssetLength(assetPath: String): Long {
        try {
            assets.openFd(assetPath).use { afd ->
                if (afd.length >= 0) return afd.length
            }
        } catch (_: Exception) {
            // Compressed assets fall back to stream counting below
        }
        assets.open(assetPath).use { input ->
            val buf = ByteArray(8192)
            var total = 0L
            while (true) {
                val read = input.read(buf)
                if (read <= 0) break
                total += read
            }
            return total
        }
    }

    private fun serveFullResponse(
        assetPath: String,
        mimeType: String,
        encoding: String?
    ): WebResourceResponse {
        val stream = assets.open(assetPath)
        val headers = mutableMapOf(
            "Access-Control-Allow-Origin" to ASSET_ORIGIN,
            "Accept-Ranges" to "bytes",
            "Cache-Control" to if (assetPath.endsWith(".html")) "no-cache" else "public, max-age=31536000, immutable"
        )
        return WebResourceResponse(mimeType, encoding, 200, "OK", headers, stream)
    }

    private fun serveRangeResponse(
        assetPath: String,
        mimeType: String,
        encoding: String?,
        rangeHeader: String
    ): WebResourceResponse {
        val totalLength = computeAssetLength(assetPath)
        if (totalLength <= 0L) {
            return serveFullResponse(assetPath, mimeType, encoding)
        }

        val spec = rangeHeader.substringAfter('=').trim().substringBefore(',')
        val dashIdx = spec.indexOf('-')
        if (dashIdx < 0) {
            return serveFullResponse(assetPath, mimeType, encoding)
        }

        val startPart = spec.substring(0, dashIdx).trim()
        val endPart = spec.substring(dashIdx + 1).trim()

        val start: Long
        val end: Long
        if (startPart.isEmpty()) {
            val suffix = endPart.toLongOrNull()?.coerceAtLeast(1L) ?: return errorResponse(416, "Range Not Satisfiable")
            start = (totalLength - suffix).coerceAtLeast(0L)
            end = totalLength - 1L
        } else {
            start = startPart.toLongOrNull() ?: return errorResponse(416, "Range Not Satisfiable")
            val parsedEnd = if (endPart.isEmpty()) totalLength - 1L else (endPart.toLongOrNull() ?: (totalLength - 1L))
            end = parsedEnd.coerceAtMost(totalLength - 1L)
        }

        if (start < 0L || start >= totalLength || end < start) {
            return WebResourceResponse(
                "text/plain",
                "UTF-8",
                416,
                "Range Not Satisfiable",
                mapOf(
                    "Content-Range" to "bytes */$totalLength",
                    "Access-Control-Allow-Origin" to ASSET_ORIGIN
                ),
                ByteArrayInputStream(ByteArray(0))
            )
        }

        val contentLength = end - start + 1L
        val rawStream = assets.open(assetPath)
        skipExact(rawStream, start)
        val boundedStream = BoundedAssetInputStream(rawStream, contentLength)

        val headers = mapOf(
            "Access-Control-Allow-Origin" to ASSET_ORIGIN,
            "Accept-Ranges" to "bytes",
            "Content-Range" to "bytes $start-$end/$totalLength",
            "Content-Length" to contentLength.toString(),
            "Cache-Control" to "public, max-age=31536000"
        )
        return WebResourceResponse(mimeType, encoding, 206, "Partial Content", headers, boundedStream)
    }

    @Throws(IOException::class)
    private fun skipExact(stream: InputStream, bytesToSkip: Long) {
        var remaining = bytesToSkip
        val skipBuf = ByteArray(8192)
        while (remaining > 0L) {
            val skipped = stream.skip(remaining)
            if (skipped > 0L) {
                remaining -= skipped
            } else {
                val read = stream.read(skipBuf, 0, minOf(skipBuf.size.toLong(), remaining).toInt())
                if (read <= 0) break
                remaining -= read
            }
        }
    }

    private fun errorResponse(statusCode: Int, reason: String): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "UTF-8",
            statusCode,
            reason,
            mapOf("Access-Control-Allow-Origin" to ASSET_ORIGIN),
            ByteArrayInputStream(ByteArray(0))
        )
    }

    private fun resolveMimeType(path: String): String {
        val ext = path.substringAfterLast('.', "").lowercase(Locale.US)
        return when (ext) {
            "html", "htm" -> "text/html"
            "js", "mjs", "cjs" -> "application/javascript"
            "css" -> "text/css"
            "json", "webmanifest" -> "application/json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "ico" -> "image/x-icon"
            "mp3" -> "audio/mpeg"
            "wav" -> "audio/wav"
            "ogg" -> "audio/ogg"
            "m4a" -> "audio/mp4"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            "otf" -> "font/otf"
            "xml" -> "application/xml"
            "txt" -> "text/plain"
            else -> "application/octet-stream"
        }
    }

    private fun isTextMimeType(mime: String): Boolean {
        return mime.startsWith("text/") ||
            mime == "application/javascript" ||
            mime == "application/json" ||
            mime == "image/svg+xml" ||
            mime == "application/xml"
    }

    private class BoundedAssetInputStream(
        input: InputStream,
        private var remaining: Long
    ) : FilterInputStream(input) {
        override fun read(): Int {
            if (remaining <= 0L) return -1
            val b = super.read()
            if (b != -1) remaining--
            return b
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (remaining <= 0L) return -1
            val toRead = minOf(len.toLong(), remaining).toInt()
            val count = super.read(b, off, toRead)
            if (count > 0) remaining -= count
            return count
        }

        override fun available(): Int {
            return minOf(super.available().toLong(), remaining).toInt()
        }
    }

    companion object {
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val ASSET_ORIGIN = "https://$ASSET_HOST"
        const val ENTRY_URL = "$ASSET_ORIGIN/index.html"
    }
}
