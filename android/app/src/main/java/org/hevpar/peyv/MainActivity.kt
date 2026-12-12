package org.hevpar.peyv

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.hevpar.peyv.spell.Lang
import org.hevpar.peyv.ui.AboutDialog
import org.hevpar.peyv.ui.ConfirmDiscardDialog
import org.hevpar.peyv.ui.EditorField
import org.hevpar.peyv.ui.EditorState
import org.hevpar.peyv.ui.PersonalDictionaryDialog
import org.hevpar.peyv.ui.PeyvTheme
import org.hevpar.peyv.ui.WelcomeScreen
import org.hevpar.peyv.ui.StatusBar
import org.hevpar.peyv.ui.SuggestionBar
import org.hevpar.peyv.ui.TextSizeDialog
import org.hevpar.peyv.ui.UiLanguageDialog
import org.hevpar.peyv.ui.langLabel
import org.hevpar.peyv.ui.scrollToOffset

class MainActivity : ComponentActivity() {

    private lateinit var editor: EditorState
    private var docUri by mutableStateOf<Uri?>(null)
    private var docName by mutableStateOf<String?>(null)
    private var dirty by mutableStateOf(false)
    private var crlf = false
    private var afterCreate: (() -> Unit)? = null
    private var pendingIntentText by mutableStateOf<Incoming?>(null)
    private var welcome by mutableStateOf(false)
    private var saveJob: Job? = null

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(Settings.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val engine = (application as PeyvApp).engine
        editor = EditorState(engine, lifecycleScope, Settings.checkLang(this)) {
            dirty = true
            scheduleDraftSave()
        }
        val draft = Documents.loadDraft(this)
        editor.setText(draft.text)
        docUri = draft.uri
        docName = draft.name
        dirty = draft.dirty
        crlf = draft.crlf
        if (savedInstanceState == null) {
            // The welcome card belongs to opening Peyv from the launcher, not
            // to text or files handed over by another app.
            val action = intent?.action
            welcome = action == null || action == Intent.ACTION_MAIN
            handleIntent(intent)
        } else {
            welcome = savedInstanceState.getBoolean(KEY_WELCOME, false)
        }

        setContent {
            PeyvTheme {
                Box(Modifier.fillMaxSize()) {
                    MainScreen()
                    BackHandler(enabled = welcome) { welcome = false }
                    AnimatedVisibility(visible = welcome, enter = EnterTransition.None, exit = fadeOut(tween(350))) {
                        WelcomeScreen(onDone = { welcome = false })
                    }
                }
            }
        }
    }

    /**
     * Android rebuilds the screen only when the new app language differs from
     * the language the process runs with. On the first start Peyv shows
     * Kurmanji while the process may still run with the phone language, so
     * picking the phone language would change nothing. Rebuild it here when
     * the system did not.
     */
    private fun ensureUiLanguage(code: String) {
        window.decorView.postDelayed({
            if (!isFinishing && !isDestroyed && resources.configuration.locales[0].language != code) recreate()
        }, 400)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(KEY_WELCOME, welcome)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    override fun onStop() {
        super.onStop()
        saveDraftNow()
    }

    private fun scheduleDraftSave() {
        saveJob?.cancel()
        saveJob = lifecycleScope.launch {
            delay(800)
            saveDraftNow()
        }
    }

    private fun saveDraftNow() {
        if (!::editor.isInitialized) return
        val d = Documents.Draft(editor.value.text, docUri, docName, dirty, crlf)
        val app = applicationContext
        lifecycleScope.launch(Dispatchers.IO + NonCancellable) { Documents.saveDraft(app, d) }
    }

    /** Text shared from another app, or a text file opened with Peyv. */
    private fun handleIntent(intent: Intent?) {
        intent ?: return
        when (intent.action) {
            Intent.ACTION_SEND -> {
                val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
                @Suppress("DEPRECATION")
                val stream = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
                when {
                    text != null -> offerText(text, null, null, false)
                    stream != null -> openUri(stream, persist = false)
                }
            }
            Intent.ACTION_VIEW, Intent.ACTION_EDIT -> intent.data?.let { openUri(it, persist = false) }
        }
    }

    /**
     * Opens a text file. Only content URIs are accepted. The file becomes the
     * target of "Save" only when Peyv may write to it and it was UTF-8.
     */
    private fun openUri(uri: Uri, persist: Boolean) {
        if (uri.scheme != "content") {
            toast(R.string.open_failed)
            return
        }
        lifecycleScope.launch {
            try {
                val loaded = withContext(Dispatchers.IO) { Documents.read(this@MainActivity, uri) }
                if (persist) runCatching {
                    contentResolver.takePersistableUriPermission(
                        uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    )
                }
                val writable = persist || checkCallingOrSelfUriPermission(
                    uri, Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                ) == PackageManager.PERMISSION_GRANTED
                val target = if (writable && loaded.utf8) uri else null
                if (!loaded.utf8) Toast.makeText(this@MainActivity, R.string.not_utf8, Toast.LENGTH_LONG).show()
                offerText(loaded.text, target, Documents.displayName(this@MainActivity, uri), loaded.crlf)
            } catch (e: Exception) {
                toast(R.string.open_failed)
            }
        }
    }

    private data class Incoming(val text: String, val uri: Uri?, val name: String?, val crlf: Boolean)

    private fun offerText(text: String, uri: Uri?, name: String?, crlf: Boolean) {
        val incoming = Incoming(text, uri, name, crlf)
        if (dirty && editor.value.text.isNotBlank() && editor.value.text != text) {
            pendingIntentText = incoming
        } else {
            loadText(incoming)
        }
    }

    private fun loadText(i: Incoming) {
        editor.setText(i.text)
        docUri = i.uri
        docName = i.name
        crlf = i.crlf
        dirty = i.uri == null && i.text.isNotEmpty()
        saveDraftNow()
    }

    private fun writeTo(uri: Uri, then: () -> Unit = {}) {
        val text = editor.value.text
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) { Documents.write(this@MainActivity, uri, text, crlf) }
                docUri = uri
                docName = Documents.displayName(this@MainActivity, uri) ?: docName
                dirty = false
                saveDraftNow()
                toast(R.string.saved)
                then()
            } catch (e: Exception) {
                toast(R.string.save_failed)
            }
        }
    }

    private fun share() {
        val text = editor.value.text
        if (text.isBlank()) return
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
            docName?.let { putExtra(Intent.EXTRA_TITLE, it) }
        }
        startActivity(Intent.createChooser(send, getString(R.string.share)))
    }

    private fun toast(res: Int) = Toast.makeText(this, res, Toast.LENGTH_SHORT).show()

    private fun suggestedName(): String {
        val first = editor.value.text.lineSequence().firstOrNull { it.isNotBlank() }?.trim().orEmpty()
        val base = first.take(40).replace(Regex("[\\\\/:*?\"<>|]"), "").trim()
        return (if (base.isEmpty()) "Peyv" else base) + ".txt"
    }

    @OptIn(ExperimentalMaterial3Api::class)
    @Composable
    private fun MainScreen() {
        val scope = rememberCoroutineScope()
        val density = LocalDensity.current
        val scroll = rememberScrollState()
        val focus = remember { FocusRequester() }
        var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
        var menu by remember { mutableStateOf(false) }
        var langMenu by remember { mutableStateOf(false) }
        var dialog by remember { mutableStateOf<String?>(null) }
        var afterDiscard by remember { mutableStateOf<(() -> Unit)?>(null) }
        var textSize by remember { mutableStateOf(Settings.textSize(this)) }

        val openLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            uri?.let { openUri(it, persist = true) }
        }
        val createLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/plain")) { uri ->
            val next = afterCreate
            afterCreate = null
            uri?.let { writeTo(it) { next?.invoke() } }
        }

        fun guarded(action: () -> Unit) {
            if (dirty && editor.value.text.isNotBlank()) afterDiscard = action else action()
        }

        LaunchedEffect(welcome) { if (!welcome && editor.value.text.isEmpty()) focus.requestFocus() }

        Scaffold(
            topBar = {
                TopAppBar(
                    title = {
                        Column {
                            Text(stringResource(R.string.app_name), maxLines = 1)
                            val name = docName ?: stringResource(R.string.untitled)
                            Text(
                                if (dirty) "$name \u2022" else name,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    },
                    actions = {
                        TextButton(onClick = { langMenu = true }) {
                            Text(editor.lang.code.uppercase())
                            Icon(Icons.Filled.ArrowDropDown, contentDescription = stringResource(R.string.check_language))
                        }
                        DropdownMenu(expanded = langMenu, onDismissRequest = { langMenu = false }) {
                            Text(
                                stringResource(R.string.check_language),
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                            )
                            Lang.entries.forEach { l ->
                                DropdownMenuItem(
                                    text = { Text(langLabel(l)) },
                                    onClick = {
                                        langMenu = false
                                        Settings.setCheckLang(this@MainActivity, l)
                                        editor.changeLang(l)
                                    },
                                    trailingIcon = if (l == editor.lang) ({ Text("✓") }) else null,
                                )
                            }
                        }
                        IconButton(onClick = { share() }, enabled = editor.value.text.isNotBlank()) {
                            Icon(Icons.Filled.Share, contentDescription = stringResource(R.string.share))
                        }
                        IconButton(onClick = { menu = true }) {
                            Icon(Icons.Filled.MoreVert, contentDescription = stringResource(R.string.more))
                        }
                        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                            DropdownMenuItem(text = { Text(stringResource(R.string.new_document)) }, onClick = {
                                menu = false
                                guarded { loadText(Incoming("", null, null, false)) }
                            })
                            DropdownMenuItem(text = { Text(stringResource(R.string.open)) }, onClick = {
                                menu = false
                                guarded { openLauncher.launch(arrayOf("text/*")) }
                            })
                            DropdownMenuItem(text = { Text(stringResource(R.string.save)) }, onClick = {
                                menu = false
                                val uri = docUri
                                if (uri != null) writeTo(uri) else { afterCreate = null; createLauncher.launch(suggestedName()) }
                            })
                            DropdownMenuItem(text = { Text(stringResource(R.string.save_as)) }, onClick = {
                                menu = false
                                afterCreate = null
                                createLauncher.launch(docName ?: suggestedName())
                            })
                            HorizontalDivider()
                            DropdownMenuItem(text = { Text(stringResource(R.string.my_dictionary)) }, onClick = { menu = false; dialog = "dict" })
                            DropdownMenuItem(text = { Text(stringResource(R.string.text_size)) }, onClick = { menu = false; dialog = "size" })
                            DropdownMenuItem(text = { Text(stringResource(R.string.app_language)) }, onClick = { menu = false; dialog = "lang" })
                            DropdownMenuItem(text = { Text(stringResource(R.string.about)) }, onClick = { menu = false; dialog = "about" })
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.surface),
                )
            },
        ) { padding ->
            Column(
                Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .consumeWindowInsets(padding)
                    .imePadding()
            ) {
                EditorField(
                    state = editor,
                    textSize = textSize,
                    scroll = scroll,
                    focusRequester = focus,
                    layoutHolder = { layout = it },
                    modifier = Modifier.weight(1f),
                )
                SuggestionBar(editor)
                StatusBar(editor) { issue ->
                    focus.requestFocus()
                    scope.launch { scrollToOffset(scroll, layout, issue.start, density) }
                }
            }
        }

        afterDiscard?.let { action ->
            ConfirmDiscardDialog(
                onDiscard = { afterDiscard = null; action() },
                onSave = {
                    afterDiscard = null
                    val uri = docUri
                    if (uri != null) writeTo(uri) { action() } else {
                        afterCreate = action
                        createLauncher.launch(suggestedName())
                    }
                },
                onDismiss = { afterDiscard = null },
            )
        }
        pendingIntentText?.let { incoming ->
            ConfirmDiscardDialog(
                onDiscard = { pendingIntentText = null; loadText(incoming) },
                onSave = null,
                onDismiss = { pendingIntentText = null },
            )
        }
        when (dialog) {
            "dict" -> PersonalDictionaryDialog((application as PeyvApp).engine, editor.lang) {
                dialog = null
                editor.recheck()
            }
            "size" -> TextSizeDialog(textSize, onChange = { textSize = it; Settings.setTextSize(this, it) }) { dialog = null }
            "lang" -> UiLanguageDialog(Settings.uiLanguage(this), onPick = { code ->
                dialog = null
                saveDraftNow()
                Settings.setUiLanguage(this, code)
                if (android.os.Build.VERSION.SDK_INT < 33) recreate() else ensureUiLanguage(code)
            }) { dialog = null }
            "about" -> AboutDialog { dialog = null }
        }
    }

    private companion object {
        const val KEY_WELCOME = "welcome"
    }
}

