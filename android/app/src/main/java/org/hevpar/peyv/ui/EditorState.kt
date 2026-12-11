package org.hevpar.peyv.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.hevpar.peyv.spell.Issue
import org.hevpar.peyv.spell.Lang
import org.hevpar.peyv.spell.SpellEngine

/** Text, spelling issues and suggestions of one editor. */
class EditorState(
    private val engine: SpellEngine,
    private val scope: CoroutineScope,
    initialLang: Lang,
    private val onTextChanged: (String) -> Unit = {},
) {
    var value by mutableStateOf(TextFieldValue(""))
        private set
    var lang by mutableStateOf(initialLang)
        private set
    var issues by mutableStateOf<List<Issue>>(emptyList())
        private set
    var ready by mutableStateOf(engine.isReady(initialLang))
        private set
    /** True when the dictionary could not be loaded. */
    var failed by mutableStateOf(false)
        private set
    var suggestions by mutableStateOf<List<String>>(emptyList())
        private set
    var suggestionsFor by mutableStateOf<Issue?>(null)
        private set

    private val ignored = HashSet<String>()
    private var checkJob: Job? = null
    private var suggestJob: Job? = null

    /** The issue under the cursor, if the cursor is inside or right after a misspelled word. */
    val currentIssue: Issue?
        get() {
            val sel = value.selection
            if (!sel.collapsed) return null
            return issues.firstOrNull { sel.start in it.start..it.end }
        }

    fun setText(text: String, cursorAtEnd: Boolean = false) {
        value = TextFieldValue(text, TextRange(if (cursorAtEnd) text.length else 0))
        issues = emptyList()
        scheduleCheck(0)
    }

    fun onValueChange(newValue: TextFieldValue) {
        val old = value
        value = newValue
        if (old.text != newValue.text) {
            issues = shiftIssues(old.text, newValue.text, issues)
            onTextChanged(newValue.text)
            scheduleCheck(350)
        } else if (old.composition != null && newValue.composition == null) {
            scheduleCheck(0)
        }
        updateSuggestions()
    }

    fun changeLang(newLang: Lang) {
        if (newLang == lang) return
        lang = newLang
        issues = emptyList()
        ignored.clear()
        suggestJob?.cancel()
        suggestionsFor = null
        suggestions = emptyList()
        ready = engine.isReady(newLang)
        scheduleCheck(0)
    }

    fun replace(issue: Issue, replacement: String) {
        val t = value.text
        if (issue.end > t.length || t.substring(issue.start, issue.end) != issue.word) return
        val newText = t.replaceRange(issue.start, issue.end, replacement)
        onValueChange(TextFieldValue(newText, TextRange(issue.start + replacement.length)))
    }

    fun ignore(issue: Issue) {
        ignored += issue.word
        issues = issues.filter { it.word != issue.word }
        updateSuggestions()
    }

    fun addToDictionary(issue: Issue) {
        scope.launch {
            engine.addPersonal(issue.word, lang)
            issues = issues.filter { it.word != issue.word }
            suggestionsFor = null
            updateSuggestions()
            scheduleCheck(0)
        }
    }

    /** Moves the cursor to the end of the next misspelled word and returns its offset. */
    fun nextIssue(): Issue? {
        if (issues.isEmpty()) return null
        val pos = value.selection.end
        val next = issues.firstOrNull { it.start > pos } ?: issues.first()
        value = value.copy(selection = TextRange(next.end))
        updateSuggestions()
        return next
    }

    fun recheck() = scheduleCheck(0)

    private fun scheduleCheck(delayMs: Long) {
        checkJob?.cancel()
        checkJob = scope.launch {
            if (delayMs > 0) delay(delayMs)
            val snapshot = value
            val l = lang
            val comp = snapshot.composition
            val skip = if (comp != null && !comp.collapsed) comp.start until comp.end else null
            val found = engine.check(snapshot.text, l, HashSet(ignored), skip)
            if (found == null) {
                failed = true
                return@launch
            }
            if (snapshot.text == value.text && l == lang) {
                issues = found
                ready = true
                failed = false
                updateSuggestions()
            }
        }
    }

    private fun updateSuggestions() {
        val issue = currentIssue
        if (issue == suggestionsFor) return
        suggestJob?.cancel()
        suggestionsFor = issue
        suggestions = emptyList()
        if (issue == null) return
        val l = lang
        suggestJob = scope.launch {
            val list = engine.suggest(issue.word, l)
            if (suggestionsFor == issue) suggestions = list
        }
    }

    companion object {
        /** Keeps issues before and after an edit in place until the next check. */
        fun shiftIssues(old: String, new: String, issues: List<Issue>): List<Issue> {
            if (issues.isEmpty()) return issues
            var prefix = 0
            val max = minOf(old.length, new.length)
            while (prefix < max && old[prefix] == new[prefix]) prefix++
            var suffix = 0
            while (suffix < max - prefix && old[old.length - 1 - suffix] == new[new.length - 1 - suffix]) suffix++
            val oldEditEnd = old.length - suffix
            val delta = new.length - old.length
            return issues.mapNotNull {
                when {
                    it.end < prefix -> it
                    it.start > oldEditEnd -> it.copy(start = it.start + delta, end = it.end + delta)
                    else -> null
                }
            }
        }
    }
}
