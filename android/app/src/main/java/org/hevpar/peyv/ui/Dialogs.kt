package org.hevpar.peyv.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.hevpar.peyv.BuildConfig
import org.hevpar.peyv.R
import org.hevpar.peyv.spell.Lang
import org.hevpar.peyv.spell.SpellEngine

@Composable
fun langLabel(l: Lang): String = stringResource(
    when (l) {
        Lang.KU -> R.string.lang_ku
        Lang.DE -> R.string.lang_de
        Lang.EN -> R.string.lang_en
    }
)

@Composable
fun ConfirmDiscardDialog(onDiscard: () -> Unit, onSave: (() -> Unit)?, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.unsaved_title)) },
        text = { Text(stringResource(R.string.unsaved_text)) },
        confirmButton = {
            Row {
                TextButton(onClick = onDiscard) { Text(stringResource(R.string.discard)) }
                if (onSave != null) TextButton(onClick = onSave) { Text(stringResource(R.string.save)) }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
fun PersonalDictionaryDialog(engine: SpellEngine, lang: Lang, onDismiss: () -> Unit) {
    val scope = rememberCoroutineScope()
    var words by remember { mutableStateOf(engine.personalWords(lang).toList().sorted()) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.my_dictionary) + " · " + langLabel(lang)) },
        text = {
            if (words.isEmpty()) {
                Text(stringResource(R.string.my_dictionary_empty))
            } else {
                LazyColumn(Modifier.heightIn(max = 360.dp)) {
                    items(words, key = { it }) { w ->
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                            Text(w, modifier = Modifier.weight(1f))
                            IconButton(onClick = {
                                scope.launch {
                                    engine.removePersonal(w, lang)
                                    words = engine.personalWords(lang).toList().sorted()
                                }
                            }) { Icon(Icons.Filled.Delete, contentDescription = stringResource(R.string.remove_word, w)) }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.close)) } },
    )
}

@Composable
fun TextSizeDialog(size: Int, onChange: (Int) -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.text_size)) },
        text = {
            Column {
                Text(stringResource(R.string.text_size_sample), fontSize = size.sp, lineHeight = (size * 1.4f).sp)
                Spacer(Modifier.height(12.dp))
                Slider(value = size.toFloat(), onValueChange = { onChange(it.toInt()) }, valueRange = 14f..30f, steps = 7)
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.close)) } },
    )
}

@Composable
fun UiLanguageDialog(current: String, onPick: (String) -> Unit, onDismiss: () -> Unit) {
    val options = listOf(
        "" to stringResource(R.string.lang_system),
        "ku" to "Kurmancî",
        "de" to "Deutsch",
        "en" to "English",
    )
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.app_language)) },
        text = {
            Column {
                options.forEach { (code, label) ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .selectable(selected = code == current, onClick = { onPick(code) }, role = Role.RadioButton)
                            .padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        RadioButton(selected = code == current, onClick = null)
                        Text(label, modifier = Modifier.padding(start = 12.dp))
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
fun AboutDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.app_name) + " " + BuildConfig.VERSION_NAME) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Text(stringResource(R.string.about_text))
                Spacer(Modifier.height(12.dp))
                Text(stringResource(R.string.about_credits), style = MaterialTheme.typography.bodySmall)
                Spacer(Modifier.height(12.dp))
                Text("https://hevpar.github.io", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.close)) } },
    )
}
