package org.hevpar.peyv.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.platform.LocalContext
import android.view.accessibility.AccessibilityManager
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import org.hevpar.peyv.R

private val CaptionStart = Color(0xFF173D2C)
private val CaptionEnd = Color(0xFF285942)
private val CardBackground = Color(0xFFF4F4F1)

/**
 * The welcome card of Peyv: the same portrait and quote as on the computer,
 * laid out for a phone held upright. It closes by itself or on a tap.
 */
@Composable
fun WelcomeScreen(onDone: () -> Unit) {
    val context = LocalContext.current
    LaunchedEffect(Unit) {
        // With a screen reader the card stays until it is tapped, so the
        // quote can be heard to the end.
        val a11y = context.getSystemService(AccessibilityManager::class.java)
        if (a11y?.isTouchExplorationEnabled == true) return@LaunchedEffect
        delay(2400)
        onDone()
    }
    val dark = isSystemInDarkTheme()
    val quote = stringResource(R.string.welcome_quote)
    val label = stringResource(R.string.welcome_image_label)
    Box(
        Modifier
            .fillMaxSize()
            .background(if (dark) Color(0xFF0E1511) else Color(0xFFE9ECE8))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onDone,
            )
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 24.dp)
            .clearAndSetSemantics { contentDescription = "$label. $quote" },
        contentAlignment = Alignment.Center,
    ) {
        val shape = RoundedCornerShape(16.dp)
        Column(
            Modifier
                .widthIn(max = 480.dp)
                .fillMaxWidth()
                .shadow(18.dp, shape)
                .clip(shape)
                .background(CardBackground),
        ) {
            Image(
                painter = painterResource(R.drawable.welcome_photo),
                contentDescription = null,
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f, fill = false),
            )
            Column(
                Modifier
                    .fillMaxWidth()
                    .background(Brush.linearGradient(listOf(CaptionStart, CaptionEnd)))
                    .padding(start = 24.dp, end = 24.dp, top = 18.dp, bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp),
            ) {
                Text(
                    quote,
                    color = Color.White,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    lineHeight = 26.sp,
                )
                Text(
                    "A.Öcalan",
                    color = Color(0xFFD8E6DD),
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.sp,
                    letterSpacing = 1.sp,
                )
            }
        }
    }
}
