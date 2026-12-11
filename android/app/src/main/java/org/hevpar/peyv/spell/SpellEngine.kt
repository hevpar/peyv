package org.hevpar.peyv.spell

import android.content.Context
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.hevpar.peyv.BuildConfig
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/** A misspelled word in a text: [start, end) in UTF-16 offsets. */
data class Issue(val start: Int, val end: Int, val word: String)

/**
 * Loads the dictionaries and answers spelling questions. Everything happens on
 * the device; nothing is sent anywhere.
 */
class SpellEngine(private val context: Context) {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val dicts = ConcurrentHashMap<Lang, CompletableDeferred<Hunspell>>()
    private val cache = ConcurrentHashMap<Lang, ConcurrentHashMap<String, Boolean>>()
    private val personal = ConcurrentHashMap<Lang, MutableSet<String>>()

    private val typos: Map<Lang, Map<String, String>> by lazy {
        mapOf(
            Lang.KU to readTsv("dict/ku-typos.tsv"),
            Lang.EN to mapOf(
                "teh" to "the", "recieve" to "receive", "langauge" to "language",
                "adress" to "address", "seperate" to "separate", "definately" to "definitely",
            ),
            Lang.DE to mapOf(
                "warscheinlich" to "wahrscheinlich", "sprachee" to "Sprache", "bucherr" to "Bücher",
            ),
        )
    }

    /** Words accepted for Kurmanji beyond the Hunspell lexicon (lower case). */
    private val kuExtra: Set<String> by lazy {
        val words = HashSet<String>()
        readLines("dict/ku-extra.txt").forEach { words += Kurmanji.lower(it) }
        typos[Lang.KU].orEmpty().values.flatMap { it.split(Regex("\\s+")) }.forEach { words += Kurmanji.lower(it) }
        listOf("Kurmancî", "hoste", "tren", "bisîklet", "kompîtur", "dipirsin", "dibihîzin", "Peyv", "Hevpar")
            .forEach { words += Kurmanji.lower(it) }
        words
    }

    /** Candidates for the distance fallback: corpus words and lexicon stems. */
    private val kuCandidates: List<String> by lazy {
        val set = LinkedHashSet<String>()
        set += readLines("dict/ku-corpus.txt")
        File(dictDir(), "ku.dic").useLines { lines ->
            lines.drop(1).forEach { line ->
                val w = line.trim().split('\t', ' ').first().substringBefore('/')
                if (w.isNotEmpty()) set += w
            }
        }
        set.toList()
    }

    fun preload(lang: Lang) {
        dictionary(lang)
    }

    private fun dictionary(lang: Lang): CompletableDeferred<Hunspell> =
        dicts.computeIfAbsent(lang) {
            val d = CompletableDeferred<Hunspell>()
            scope.launch {
                try {
                    installDictionaries()
                    val dir = dictDir()
                    val h = Hunspell.open(File(dir, "${lang.code}.aff"), File(dir, "${lang.code}.dic"))
                    if (lang == Lang.KU) {
                        readLines("dict/ku-corpus.txt").forEach { h.add(it) }
                        kuExtra.forEach { h.add(it) }
                    }
                    personalWords(lang).forEach { h.add(it) }
                    d.complete(h)
                } catch (t: Throwable) {
                    dicts.remove(lang, d)
                    d.completeExceptionally(t)
                }
            }
            d
        }

    suspend fun await(lang: Lang): Hunspell = dictionary(lang).await()

    /** Null if the dictionary could not be loaded (for example a full disk). */
    suspend fun awaitOrNull(lang: Lang): Hunspell? = try {
        await(lang)
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (t: Throwable) {
        null
    }

    fun isReady(lang: Lang): Boolean = dicts[lang]?.let { it.isCompleted && !it.isCancelled } == true

    // ---- checking ----


    private fun computeCorrect(word: String, lang: Lang, h: Hunspell): Boolean {
        val lower = Kurmanji.lower(word)
        if (lower in personalWords(lang)) return true
        val variants = linkedSetOf(word, Kurmanji.nfc(word), lower)
        if (variants.any { h.spell(it) }) return true
        if (lang == Lang.KU) {
            if (lower in kuExtra) return true
            if (Kurmanji.isAttestedPresentForm(word) { h.spell(it) }) return true
        }
        if (word.contains('-') || word.contains('\'') || word.contains('\u2019')) {
            val parts = word.split('-', '\'', '\u2019').filter { it.isNotEmpty() }
            if (parts.size > 1 && parts.all { p -> h.spell(p) || h.spell(Kurmanji.lower(p)) }) return true
        }
        return false
    }

    suspend fun suggest(word: String, lang: Lang): List<String> = withContext(Dispatchers.Default) {
        val h = awaitOrNull(lang) ?: return@withContext emptyList()
        suggestWith(h, word, lang)
    }

    private fun suggestWith(h: Hunspell, word: String, lang: Lang): List<String> {
        val lower = Kurmanji.lower(word)
        val out = LinkedHashSet<String>()
        typos[lang]?.get(lower)?.let { out += it }
        if (lang == Lang.KU) {
            val kb = Kurmanji.keyboard(word)
            if (kb != lower && h.spell(kb)) out += kb
            Kurmanji.diacriticVariants(word).filter { it != lower && h.spell(it) }.forEach { out += it }
            h.suggest(kb).filter { it != word }.forEach { out += it }
            if (out.size < 3) {
                val plainLen = Kurmanji.plain(word).length
                kuCandidates.asSequence()
                    .filter { kotlin.math.abs(it.length - plainLen) <= 2 }
                    .map { it to Kurmanji.distance(word, it) }
                    .filter { it.second <= 2 }
                    .sortedWith(compareBy({ it.second }, { if (Kurmanji.plain(it.first) == Kurmanji.plain(word)) 0 else 1 }, { it.first.length }))
                    .take(7)
                    .forEach { out += it.first }
            }
            return dedupe(out.map { Kurmanji.transferCase(word, it) }, lang).take(7)
        }
        h.suggest(word).forEach { out += it }
        return dedupe(out.map { if (it == typos[lang]?.get(lower)) Kurmanji.transferCase(word, it) else it }, lang).take(7)
    }

    private fun dedupe(list: List<String>, lang: Lang): List<String> {
        val seen = HashSet<String>()
        return list.filter { it.isNotBlank() && seen.add(it.lowercase(lang.locale)) }
    }

    /** Finds misspelled words. Words overlapping [skip] (the word being typed) are left out. */
    suspend fun check(text: String, lang: Lang, ignored: Set<String>, skip: IntRange? = null): List<Issue>? =
        withContext(Dispatchers.Default) {
            val h = awaitOrNull(lang) ?: return@withContext null
            checkWith(h, text, lang, ignored, skip)
        }

    private fun checkWith(h: Hunspell, text: String, lang: Lang, ignored: Set<String>, skip: IntRange?): List<Issue> {
        val map = cache.getOrPut(lang) { ConcurrentHashMap() }
        val issues = ArrayList<Issue>()
        for (m in WORD.findAll(text)) {
            val start = m.range.first
            val end = m.range.last + 1
            if (skip != null && start <= skip.last + 1 && end >= skip.first) continue
            val word = m.value
            if (word.length < 2 && lang != Lang.KU) continue
            if (isProtected(text, start, end)) continue
            if (word in ignored) continue
            val ok = map[word] ?: computeCorrect(word, lang, h).also {
                if (map.size > 50_000) map.clear()
                map[word] = it
            }
            if (!ok) issues += Issue(start, end, word)
        }
        return issues
    }

    // ---- personal dictionary ----

    fun personalWords(lang: Lang): Set<String> = personal.getOrPut(lang) {
        val f = personalFile(lang)
        val set = java.util.Collections.synchronizedSet(LinkedHashSet<String>())
        if (f.exists()) f.readLines().map { it.trim() }.filter { it.isNotEmpty() }.forEach { set += it }
        set
    }

    suspend fun addPersonal(word: String, lang: Lang) = withContext(Dispatchers.IO) {
        val w = Kurmanji.lower(word.trim())
        if (w.isEmpty()) return@withContext
        (personalWords(lang) as MutableSet<String>).add(w)
        savePersonal(lang)
        awaitOrNull(lang)?.add(w)
        cache[lang]?.clear()
    }

    /** Removing a word reloads the dictionary, so words of the main lexicon stay known. */
    suspend fun removePersonal(word: String, lang: Lang) = withContext(Dispatchers.IO) {
        (personalWords(lang) as MutableSet<String>).remove(word)
        savePersonal(lang)
        val old = dicts.remove(lang)
        cache[lang]?.clear()
        dictionary(lang)
        old?.let { d -> if (d.isCompleted) runCatching { d.getCompleted().close() } }
    }

    private fun savePersonal(lang: Lang) {
        val words = synchronized(personalWords(lang)) { personalWords(lang).toList() }
        val f = personalFile(lang)
        val tmp = File(f.parentFile, f.name + ".tmp")
        tmp.writeText(words.joinToString("\n", postfix = if (words.isEmpty()) "" else "\n"))
        if (!tmp.renameTo(f)) throw java.io.IOException("rename failed")
    }

    private fun personalFile(lang: Lang) = File(context.filesDir, "personal-${lang.code}.txt")

    // ---- files ----

    private fun dictDir() = File(context.filesDir, "dict")

    @Synchronized
    private fun installDictionaries() {
        val dir = dictDir()
        val stamp = File(dir, "installed")
        val version = BuildConfig.VERSION_CODE.toString()
        if (stamp.exists() && stamp.readText() == version) return
        dir.mkdirs()
        for (name in context.assets.list("dict").orEmpty()) {
            if (!name.endsWith(".aff") && !name.endsWith(".dic")) continue
            context.assets.open("dict/$name").use { input ->
                val tmp = File(dir, "$name.tmp")
                tmp.outputStream().use { input.copyTo(it) }
                if (!tmp.renameTo(File(dir, name))) throw java.io.IOException("rename failed: $name")
            }
        }
        stamp.writeText(version)
    }

    private fun readLines(asset: String): List<String> =
        context.assets.open(asset).bufferedReader().useLines { s -> s.map { it.trim() }.filter { it.isNotEmpty() }.toList() }

    private fun readTsv(asset: String): Map<String, String> =
        readLines(asset).mapNotNull { l -> l.split('\t').takeIf { it.size == 2 }?.let { it[0] to it[1] } }.toMap()

    companion object {
        val WORD = Regex("[\\p{L}\\p{M}]+(?:['\u2019\\-][\\p{L}\\p{M}]+)*")
        private val PROTECTED = Regex("[@#/\\\\_`=\\d\\u200c\\u200d]|\\p{L}\\.\\p{L}")

        /** Addresses, e-mail, file names, numbers and abbreviations are not checked. */
        fun isProtected(text: String, start: Int, end: Int): Boolean {
            var a = start
            while (a > 0 && !text[a - 1].isWhitespace()) a--
            var b = end
            while (b < text.length && !text[b].isWhitespace()) b++
            return PROTECTED.containsMatchIn(text.substring(a, b))
        }
    }
}
