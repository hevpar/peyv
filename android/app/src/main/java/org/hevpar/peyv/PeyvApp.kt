package org.hevpar.peyv

import android.app.Application
import org.hevpar.peyv.spell.SpellEngine

class PeyvApp : Application() {
    lateinit var engine: SpellEngine
        private set

    override fun onCreate() {
        super.onCreate()
        Settings.applyDefaultUiLanguage(this)
        engine = SpellEngine(this)
        engine.preload(Settings.checkLang(this))
    }
}
