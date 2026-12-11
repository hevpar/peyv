package org.hevpar.peyv

import android.app.LocaleManager
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.LocaleList
import org.hevpar.peyv.spell.Lang
import java.util.Locale

/** Small settings kept in private preferences. */
object Settings {
    private const val PREFS = "peyv"

    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun checkLang(c: Context): Lang = Lang.fromCode(prefs(c).getString("checkLang", null))
    fun setCheckLang(c: Context, lang: Lang) = prefs(c).edit().putString("checkLang", lang.code).apply()

    fun textSize(c: Context): Int = prefs(c).getInt("textSize", 18)
    fun setTextSize(c: Context, size: Int) = prefs(c).edit().putInt("textSize", size).apply()

    // ---- language of the interface ----
    // On Android 13 and newer the system keeps the per app language. Older
    // versions keep it here and apply it in attachBaseContext.

    // The same languages as Peyv on the computer, each named in itself.
    // Kurmanji comes first and is used until another one is picked.
    const val DEFAULT_UI = "ku"
    val uiLanguages = listOf(
        "ku" to "Kurmancî",
        "tr" to "Türkçe",
        "en" to "English",
        "de" to "Deutsch",
        "ar" to "العربية",
        "fa" to "فارسی",
    )

    /** The chosen language; empty when the phone settings reset it to the system language. */
    fun uiLanguage(c: Context): String =
        if (Build.VERSION.SDK_INT >= 33) {
            val list = c.getSystemService(LocaleManager::class.java).applicationLocales
            if (list.isEmpty) "" else list[0].language
        } else (prefs(c).getString("uiLang", "") ?: "").ifEmpty { DEFAULT_UI }

    /**
     * On the very first start Peyv speaks Kurmanji, whatever the phone
     * language is. Later the choice of the person is kept.
     */
    fun applyDefaultUiLanguage(c: Context) {
        val p = prefs(c)
        if (p.getBoolean("uiLangChosen", false)) return
        if (Build.VERSION.SDK_INT >= 33) {
            val lm = c.getSystemService(LocaleManager::class.java)
            if (lm.applicationLocales.isEmpty) lm.applicationLocales = LocaleList.forLanguageTags(DEFAULT_UI)
        }
        p.edit().putBoolean("uiLangChosen", true).apply()
    }

    fun setUiLanguage(c: Context, code: String) {
        if (Build.VERSION.SDK_INT >= 33) {
            c.getSystemService(LocaleManager::class.java).applicationLocales = LocaleList.forLanguageTags(code)
        } else {
            prefs(c).edit().putString("uiLang", code).commit()
        }
    }

    fun wrap(base: Context): Context {
        val code = if (Build.VERSION.SDK_INT >= 33) {
            // The system applies a newly set app language only a moment
            // later, so the very first start would still show the phone
            // language. Apply the chosen one at once when it is missing.
            val list = base.getSystemService(LocaleManager::class.java)?.applicationLocales
            if (list == null || list.isEmpty) return base
            val want = list[0].language
            if (base.resources.configuration.locales[0].language == want) return base
            want
        } else (base.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("uiLang", "") ?: "")
            .ifEmpty { DEFAULT_UI }
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(code))
        return base.createConfigurationContext(config)
    }
}
