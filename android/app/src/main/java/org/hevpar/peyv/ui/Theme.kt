package org.hevpar.peyv.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Colours of the Peyv mark: deep blue and silver.
private val Light = lightColorScheme(
    primary = Color(0xFF1F4FD1),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFDCE4FF),
    onPrimaryContainer = Color(0xFF0B2370),
    secondary = Color(0xFF5A6478),
    secondaryContainer = Color(0xFFE2E6EF),
    onSecondaryContainer = Color(0xFF1B2333),
    background = Color(0xFFFBFBFE),
    surface = Color(0xFFFBFBFE),
    surfaceContainer = Color(0xFFF0F2F8),
    surfaceContainerHigh = Color(0xFFE9ECF4),
    error = Color(0xFFC62828),
)

private val Dark = darkColorScheme(
    primary = Color(0xFFB4C5FF),
    onPrimary = Color(0xFF0B2370),
    primaryContainer = Color(0xFF2A44A0),
    onPrimaryContainer = Color(0xFFDCE4FF),
    secondary = Color(0xFFBEC6DA),
    secondaryContainer = Color(0xFF3A4252),
    onSecondaryContainer = Color(0xFFDDE3F2),
    background = Color(0xFF111318),
    surface = Color(0xFF111318),
    surfaceContainer = Color(0xFF1C1F26),
    surfaceContainerHigh = Color(0xFF262A32),
    error = Color(0xFFFF8A80),
)

@Composable
fun PeyvTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}
