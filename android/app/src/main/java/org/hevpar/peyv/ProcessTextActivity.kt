package org.hevpar.peyv

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import org.hevpar.peyv.ui.EditorField
import org.hevpar.peyv.ui.EditorState
import org.hevpar.peyv.ui.PeyvTheme
import org.hevpar.peyv.ui.StatusBar
import org.hevpar.peyv.ui.SuggestionBar
import org.hevpar.peyv.ui.scrollToOffset

/**
 * "Check with Peyv" in the text selection menu of other apps. The corrected
 * text goes back to the app when it allows changes, otherwise it can be copied.
 */
class ProcessTextActivity : ComponentActivity() {

    private var current: EditorState? = null

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        current?.let { outState.putString(KEY_TEXT, it.value.text) }
    }

    private companion object {
        const val KEY_TEXT = "text"
    }

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(Settings.wrap(newBase))
    }

    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val input = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString().orEmpty()
        val readOnly = intent.getBooleanExtra(Intent.EXTRA_PROCESS_TEXT_READONLY, false)
        val editor = EditorState((application as PeyvApp).engine, lifecycleScope, Settings.checkLang(this))
        editor.setText(savedInstanceState?.getString(KEY_TEXT) ?: input)
        current = editor

        setContent {
            PeyvTheme {
                val scope = rememberCoroutineScope()
                val density = LocalDensity.current
                val scroll = rememberScrollState()
                val focus = remember { FocusRequester() }
                var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
                val clipboard = LocalClipboardManager.current
                Scaffold(
                    topBar = {
                        TopAppBar(
                            navigationIcon = {
                                IconButton(onClick = { finish() }) {
                                    Icon(Icons.Filled.Close, contentDescription = stringResource(R.string.close))
                                }
                            },
                            title = { Text(stringResource(R.string.process_text_title)) },
                            actions = {
                                Button(
                                    onClick = {
                                        val out = editor.value.text
                                        if (readOnly) {
                                            clipboard.setText(AnnotatedString(out))
                                            finish()
                                        } else {
                                            setResult(RESULT_OK, Intent().putExtra(Intent.EXTRA_PROCESS_TEXT, out))
                                            finish()
                                        }
                                    },
                                    modifier = Modifier.padding(end = 8.dp),
                                ) { Text(stringResource(if (readOnly) R.string.copy else R.string.apply)) }
                            },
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
                        EditorField(editor, Settings.textSize(this@ProcessTextActivity), scroll, focus, { layout = it }, Modifier.weight(1f))
                        SuggestionBar(editor)
                        StatusBar(editor) { issue ->
                            focus.requestFocus()
                            scope.launch { scrollToOffset(scroll, layout, issue.start, density) }
                        }
                    }
                }
            }
        }
    }
}
