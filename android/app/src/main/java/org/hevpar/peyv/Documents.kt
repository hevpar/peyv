package org.hevpar.peyv

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.CodingErrorAction

/** The draft kept in private storage, and reading and writing user files. */
object Documents {
    const val MAX_BYTES = 8 * 1024 * 1024

    data class Draft(val text: String, val uri: Uri?, val name: String?, val dirty: Boolean, val crlf: Boolean = false)

    private fun draftFile(c: Context) = File(c.filesDir, "draft.txt")
    private fun prefs(c: Context) = c.getSharedPreferences("draft", Context.MODE_PRIVATE)

    fun loadDraft(c: Context): Draft {
        val f = draftFile(c)
        val text = if (f.exists()) f.readText() else ""
        val p = prefs(c)
        return Draft(
            text, p.getString("uri", null)?.let(Uri::parse), p.getString("name", null),
            p.getBoolean("dirty", false), p.getBoolean("crlf", false),
        )
    }

    /** Writes the draft; returns false if the disk is full or writing failed. */
    @Synchronized
    fun saveDraft(c: Context, d: Draft): Boolean {
        val f = draftFile(c)
        val tmp = File(c.filesDir, "draft.txt.tmp")
        try {
            tmp.writeText(d.text)
            if (!tmp.renameTo(f)) return false
        } catch (e: IOException) {
            return false
        }
        prefs(c).edit()
            .putString("uri", d.uri?.toString())
            .putString("name", d.name)
            .putBoolean("dirty", d.dirty)
            .putBoolean("crlf", d.crlf)
            .apply()
        return true
    }

    /** A text file: [utf8] is false when it had to be decoded as Windows text. */
    data class Loaded(val text: String, val utf8: Boolean, val crlf: Boolean)

    @Throws(IOException::class)
    fun read(c: Context, uri: Uri): Loaded {
        c.contentResolver.openInputStream(uri).use { input ->
            input ?: throw IOException("no stream")
            val bytes = input.readNBytesCompat(MAX_BYTES + 1)
            if (bytes.size > MAX_BYTES) throw IOException("too large")
            var utf8 = true
            var s = when {
                bytes.size >= 2 && bytes[0] == 0xFF.toByte() && bytes[1] == 0xFE.toByte() -> { utf8 = false; String(bytes, Charsets.UTF_16LE) }
                bytes.size >= 2 && bytes[0] == 0xFE.toByte() && bytes[1] == 0xFF.toByte() -> { utf8 = false; String(bytes, Charsets.UTF_16BE) }
                else -> try {
                    Charsets.UTF_8.newDecoder()
                        .onMalformedInput(CodingErrorAction.REPORT)
                        .onUnmappableCharacter(CodingErrorAction.REPORT)
                        .decode(ByteBuffer.wrap(bytes)).toString()
                } catch (e: CharacterCodingException) {
                    utf8 = false
                    String(bytes, charset("windows-1254"))
                }
            }
            if (s.startsWith('\uFEFF')) s = s.substring(1)
            val crlf = s.contains("\r\n")
            return Loaded(s.replace("\r\n", "\n"), utf8, crlf)
        }
    }

    @Throws(IOException::class)
    fun write(c: Context, uri: Uri, text: String, crlf: Boolean) {
        val out = if (crlf) text.replace("\n", "\r\n") else text
        c.contentResolver.openOutputStream(uri, "wt").use { stream ->
            stream ?: throw IOException("no stream")
            stream.write(out.toByteArray(Charsets.UTF_8))
        }
    }

    fun displayName(c: Context, uri: Uri): String? = try {
        c.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
            if (it.moveToFirst()) it.getString(0) else null
        }
    } catch (e: Exception) {
        null
    }

    private fun java.io.InputStream.readNBytesCompat(limit: Int): ByteArray {
        val out = java.io.ByteArrayOutputStream()
        val buf = ByteArray(64 * 1024)
        var total = 0
        while (total < limit) {
            val n = read(buf, 0, minOf(buf.size, limit - total))
            if (n < 0) break
            out.write(buf, 0, n)
            total += n
        }
        return out.toByteArray()
    }
}
