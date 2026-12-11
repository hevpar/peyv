package org.hevpar.peyv.spell

import java.text.Normalizer
import java.util.Locale

/**
 * Kurmanji rules on top of Hunspell, ported from the spell worker of Peyv for
 * the desktop: typing without the letters ç ê î ş û, Turkish keyboard letters,
 * a list of common typos and attested present tense forms.
 */
object Kurmanji {
    private val ku = Locale("ku")

    private val hats = mapOf(
        'c' to charArrayOf('c', 'ç'),
        'e' to charArrayOf('e', 'ê'),
        'i' to charArrayOf('i', 'î'),
        's' to charArrayOf('s', 'ş'),
        'u' to charArrayOf('u', 'û'),
    )

    private val validForms = setOf(
        "binivîsim", "binivîsin", "binivîse", "binivîsî", "binivîsîn",
        "dinivîsim", "dinivîsin", "dinivîse", "dinivîsî", "dinivîsîn",
        "meşiyam",
    )

    private val presentForm = Regex("^(ve)?di(\\p{L}{2,}?)(im|î|e|in)$")
    private val vowelEnd = Regex("[aeêiîouû]$")

    fun nfc(s: String): String = Normalizer.normalize(s, Normalizer.Form.NFC)

    fun lower(s: String): String = nfc(s).lowercase(ku)

    /** Lower case with Turkish keyboard letters mapped to Kurmanji ones. */
    fun keyboard(s: String): String =
        lower(s).replace('ı', 'i').replace('ö', 'o').replace('ü', 'u')

    /** Lower case without any diacritics, for distance comparisons. */
    fun plain(s: String): String = keyboard(s)
        .replace('ç', 'c').replace('ê', 'e').replace('î', 'i').replace('ş', 's').replace('û', 'u')

    /** All spellings that differ only by the five Kurmanji letters with marks. */
    fun diacriticVariants(word: String): List<String> {
        var out = listOf("")
        for (ch in keyboard(word)) {
            val options = hats[ch] ?: charArrayOf(ch)
            out = out.flatMap { prefix -> options.map { prefix + it } }
            if (out.size > 4096) return emptyList()
        }
        return out
    }

    fun transferCase(source: String, target: String): String {
        if (target.isEmpty()) return target
        val upper = source.uppercase(ku)
        return when {
            source.length > 1 && source == upper && source != source.lowercase(ku) -> target.uppercase(ku)
            source.first().isUpperCase() -> target.substring(0, 1).uppercase(ku) + target.substring(1)
            else -> target
        }
    }

    fun isAttestedPresentForm(word: String, correct: (String) -> Boolean): Boolean {
        val lower = lower(word)
        if (lower in validForms) return true
        val m = presentForm.matchEntire(lower) ?: return false
        val preverb = m.groupValues[1]
        val stem = m.groupValues[2]
        val ending = m.groupValues[3]
        if (preverb.isEmpty() && correct("bi$stem$ending")) return true
        if (vowelEnd.containsMatchIn(stem)) return false
        return listOf("im", "î", "e", "in").any { suffix ->
            correct(preverb + "di" + stem + suffix) || (preverb.isEmpty() && correct("bi$stem$suffix"))
        }
    }

    /** Edit distance (Damerau, adjacent swaps) on the plain forms. */
    fun distance(a: String, b: String): Int {
        val x = plain(a)
        val y = plain(b)
        val d = Array(x.length + 1) { IntArray(y.length + 1) }
        for (i in 0..x.length) d[i][0] = i
        for (j in 0..y.length) d[0][j] = j
        for (i in 1..x.length) for (j in 1..y.length) {
            val cost = if (x[i - 1] == y[j - 1]) 0 else 1
            var v = minOf(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
            if (i > 1 && j > 1 && x[i - 1] == y[j - 2] && x[i - 2] == y[j - 1]) v = minOf(v, d[i - 2][j - 2] + 1)
            d[i][j] = v
        }
        return d[x.length][y.length]
    }
}
