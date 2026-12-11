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

    val uiLanguages = listOf("", "ku", "de", "en")

    fun uiLanguage(c: Context): String =
        if (Build.VERSION.SDK_INT >= 33) {
            val list = c.getSystemService(LocaleManager::class.java).applicationLocales
            if (list.isEmpty) "" else list[0].language
        } else prefs(c).getString("uiLang", "") ?: ""

    fun setUiLanguage(c: Context, code: String) {
        if (Build.VERSION.SDK_INT >= 33) {
            c.getSystemService(LocaleManager::class.java).applicationLocales =
                if (code.isEmpty()) LocaleList.getEmptyLocaleList() else LocaleList.forLanguageTags(code)
        } else {
            prefs(c).edit().putString("uiLang", code).commit()
        }
    }

    fun wrap(base: Context): Context {
        if (Build.VERSION.SDK_INT >= 33) return base
        val code = base.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("uiLang", "") ?: ""
        if (code.isEmpty()) return base
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(code))
        return base.createConfigurationContext(config)
    }
}
