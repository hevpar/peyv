package org.hevpar.peyv.spell

import java.util.Locale

/** Languages Peyv can check. Kurmanji comes first and is the default. */
enum class Lang(val code: String, val locale: Locale) {
    KU("ku", Locale("ku")),
    DE("de", Locale.GERMAN),
    EN("en", Locale.ENGLISH);

    companion object {
        fun fromCode(code: String?): Lang = entries.firstOrNull { it.code == code } ?: KU
    }
}
