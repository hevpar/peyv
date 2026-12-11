package org.hevpar.peyv.ui

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.SuggestionChipDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.hevpar.peyv.R
import org.hevpar.peyv.spell.Issue

private val EditorPadding = 20.dp

/** The writing area with wavy lines under misspelled words. */
@Composable
fun EditorField(
    state: EditorState,
    textSize: Int,
    scroll: ScrollState,
    focusRequester: FocusRequester,
    layoutHolder: (TextLayoutResult) -> Unit,
    modifier: Modifier = Modifier,
) {
    var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
    val errorColor = MaterialTheme.colorScheme.error
    val density = LocalDensity.current
    val placeholder = stringResource(R.string.editor_placeholder)
    val hint = stringResource(R.string.editor_label)
    // Peyv checks Latin script only. The writing area keeps left to right
    // also when the interface is Arabic or Persian, so text and the wavy
    // lines under misspelled words stay in their place.
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
    Box(
        modifier
            .fillMaxSize()
            .verticalScroll(scroll)
    ) {
        BasicTextField(
            value = state.value,
            onValueChange = state::onValueChange,
            textStyle = TextStyle(
                fontSize = textSize.sp,
                lineHeight = (textSize * 1.5f).sp,
                color = MaterialTheme.colorScheme.onSurface,
            ),
            cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, autoCorrectEnabled = true),
            onTextLayout = { layout = it; layoutHolder(it) },
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 400.dp)
                .focusRequester(focusRequester)
                .semantics { contentDescription = hint },
            decorationBox = { inner ->
                Box(
                    Modifier
                        .padding(EditorPadding)
                        .drawBehind {
                            val l = layout ?: return@drawBehind
                            val amp = with(density) { 1.6.dp.toPx() }
                            val wave = with(density) { 3.5.dp.toPx() }
                            val stroke = with(density) { 1.3.dp.toPx() }
                            val textLen = l.layoutInput.text.length
                            for (issue in state.issues) {
                                if (issue.end > textLen) continue
                                val first = l.getLineForOffset(issue.start)
                                val last = l.getLineForOffset(issue.end)
                                for (line in first..last) {
                                    val x1 = if (line == first) l.getHorizontalPosition(issue.start, true) else l.getLineLeft(line)
                                    val x2 = if (line == last) l.getHorizontalPosition(issue.end, true) else l.getLineRight(line)
                                    if (x2 - x1 < 1f) continue
                                    val y = l.getLineBaseline(line) + amp * 1.8f
                                    val path = Path().apply {
                                        moveTo(minOf(x1, x2), y)
                                        var x = minOf(x1, x2)
                                        val end = maxOf(x1, x2)
                                        var up = true
                                        while (x < end) {
                                            val nx = minOf(x + wave, end)
                                            quadraticTo((x + nx) / 2, if (up) y - amp else y + amp, nx, y)
                                            x = nx
                                            up = !up
                                        }
                                    }
                                    drawPath(path, errorColor, style = Stroke(width = stroke))
                                }
                            }
                        }
                ) {
                    if (state.value.text.isEmpty()) {
                        Text(
                            placeholder,
                            style = TextStyle(fontSize = textSize.sp, lineHeight = (textSize * 1.5f).sp),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    inner()
                }
            },
        )
    }
    }
}

/** Scrolls so that the given offset is visible. */
suspend fun scrollToOffset(scroll: ScrollState, layout: TextLayoutResult?, offset: Int, density: androidx.compose.ui.unit.Density) {
    val l = layout ?: return
    if (offset > l.layoutInput.text.length) return
    val rect = l.getCursorRect(offset)
    val pad = with(density) { EditorPadding.toPx() }
    val target = (rect.top + pad - scroll.viewportSize / 3f).toInt().coerceIn(0, scroll.maxValue)
    scroll.animateScrollTo(target)
}

/** Suggestions for the word under the cursor, plus add and ignore. */
@Composable
fun SuggestionBar(state: EditorState) {
    val issue = state.currentIssue ?: return
    Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, tonalElevation = 2.dp) {
        Column {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val list = if (state.suggestionsFor == issue) state.suggestions else emptyList()
                if (list.isEmpty()) {
                    Text(
                        stringResource(R.string.no_suggestions),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(horizontal = 4.dp),
                    )
                }
                list.forEach { s ->
                    SuggestionChip(
                        onClick = { state.replace(issue, s) },
                        label = { Text(s, style = MaterialTheme.typography.titleSmall) },
                        colors = SuggestionChipDefaults.suggestionChipColors(
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            labelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                        ),
                        border = null,
                    )
                }
                AssistChip(
                    onClick = { state.addToDictionary(issue) },
                    label = { Text(stringResource(R.string.add_to_dictionary)) },
                    leadingIcon = { Icon(Icons.Filled.Add, null, Modifier.size(AssistChipDefaults.IconSize)) },
                )
                AssistChip(
                    onClick = { state.ignore(issue) },
                    label = { Text(stringResource(R.string.ignore)) },
                    leadingIcon = { Icon(Icons.Filled.Close, null, Modifier.size(AssistChipDefaults.IconSize)) },
                )
            }
        }
    }
}

/** Word count and the number of misspelled words, with a button to the next one. */
@Composable
fun StatusBar(state: EditorState, onNext: (Issue) -> Unit) {
    val words = remember(state.value.text) { org.hevpar.peyv.spell.SpellEngine.WORD.findAll(state.value.text).count() }
    Surface(color = MaterialTheme.colorScheme.surfaceContainer) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                pluralStringResource(R.plurals.words, words, words),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.weight(1f))
            when {
                state.failed -> Text(
                    stringResource(R.string.dictionary_failed),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.error,
                )
                !state.ready -> Text(
                    stringResource(R.string.loading_dictionary),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                state.issues.isNotEmpty() -> FilledTonalButton(onClick = { state.nextIssue()?.let(onNext) }) {
                    Text(pluralStringResource(R.plurals.errors, state.issues.size, state.issues.size))
                    Spacer(Modifier.width(4.dp))
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = stringResource(R.string.next_error))
                }
                state.value.text.isNotBlank() -> Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Check, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.no_errors), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
                }
            }
        }
    }
}
