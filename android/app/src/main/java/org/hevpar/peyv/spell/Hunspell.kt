package org.hevpar.peyv.spell

import java.io.Closeable
import java.io.File

/** Thin wrapper around the native Hunspell library. All calls are serialised. */
class Hunspell private constructor(private var ptr: Long) : Closeable {

    @Synchronized
    fun spell(word: String): Boolean = ptr != 0L && nativeSpell(ptr, word.toByteArray())

    @Synchronized
    fun suggest(word: String): List<String> {
        if (ptr == 0L) return emptyList()
        val bytes = nativeSuggest(ptr, word.toByteArray()) ?: return emptyList()
        val raw = String(bytes, Charsets.UTF_8)
        return raw.split('\n').filter { it.isNotEmpty() }
    }

    @Synchronized
    fun add(word: String) {
        if (ptr != 0L && word.isNotBlank()) nativeAdd(ptr, word.toByteArray())
    }

    @Synchronized
    fun remove(word: String) {
        if (ptr != 0L && word.isNotBlank()) nativeRemove(ptr, word.toByteArray())
    }

    @Synchronized
    override fun close() {
        if (ptr != 0L) nativeClose(ptr)
        ptr = 0L
    }

    companion object {
        init {
            System.loadLibrary("peyvspell")
        }

        fun open(aff: File, dic: File): Hunspell {
            val ptr = nativeOpen(aff.absolutePath.toByteArray(), dic.absolutePath.toByteArray())
            if (ptr == 0L) throw java.io.IOException("dictionary could not be loaded")
            return Hunspell(ptr)
        }

        @JvmStatic private external fun nativeOpen(aff: ByteArray, dic: ByteArray): Long
        @JvmStatic private external fun nativeClose(ptr: Long)
        @JvmStatic private external fun nativeSpell(ptr: Long, word: ByteArray): Boolean
        @JvmStatic private external fun nativeSuggest(ptr: Long, word: ByteArray): ByteArray?
        @JvmStatic private external fun nativeAdd(ptr: Long, word: ByteArray)
        @JvmStatic private external fun nativeRemove(ptr: Long, word: ByteArray)
    }
}
