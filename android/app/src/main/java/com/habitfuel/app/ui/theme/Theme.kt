package com.habitfuel.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Immutable
data class HabitFuelExtendedColors(
    val nutrition: Color,
    val hydration: Color,
    val success: Color,
    val cardElevated: Color,
    val cardBorder: Color,
    val streakHighlight: Color,
    val shimmerBase: Color,
    val shimmerHighlight: Color
)

private val DarkExtendedColors = HabitFuelExtendedColors(
    nutrition = Color(0xFFF97316),
    hydration = Color(0xFF06B6D4),
    success = Color(0xFF10B981),
    cardElevated = Color(0xFF161C2E),
    cardBorder = Color(0xFF26304A),
    streakHighlight = Color(0xFFA78BFA),
    shimmerBase = Color(0xFF1A2236),
    shimmerHighlight = Color(0xFF26324E)
)

private val LightExtendedColors = HabitFuelExtendedColors(
    nutrition = Color(0xFFEA580C),
    hydration = Color(0xFF0891B2),
    success = Color(0xFF059669),
    cardElevated = Color(0xFFFFFFFF),
    cardBorder = Color(0xFFE2E8F0),
    streakHighlight = Color(0xFF7C3AED),
    shimmerBase = Color(0xFFE2E8F0),
    shimmerHighlight = Color(0xFFF1F5F9)
)

val LocalHabitFuelColors = staticCompositionLocalOf { DarkExtendedColors }

private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFF8B5CF6),           // Electric purple
    onPrimary = Color.White,
    primaryContainer = Color(0xFF2E1E5C),
    onPrimaryContainer = Color(0xFFEDE9FE),
    secondary = Color(0xFF3B82F6),         // Bright blue
    onSecondary = Color.White,
    secondaryContainer = Color(0xFF1A2E52),
    onSecondaryContainer = Color(0xFFDBEAFE),
    tertiary = Color(0xFF06B6D4),          // Cyan hydration
    onTertiary = Color(0xFF042F2E),
    background = Color(0xFF0B1020),        // Deep charcoal / dark navy
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF111829),
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF1A2238),
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = Color(0xFF26304A),
    error = Color(0xFFF87171)
)

private val LightColorScheme = lightColorScheme(
    primary = Color(0xFF6D28D9),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFEDE9FE),
    onPrimaryContainer = Color(0xFF2E1065),
    secondary = Color(0xFF2563EB),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFDBEAFE),
    onSecondaryContainer = Color(0xFF1E3A8A),
    tertiary = Color(0xFF0891B2),
    onTertiary = Color.White,
    background = Color(0xFFF5F7FB),
    onBackground = Color(0xFF0F172A),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEEF2F8),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFDCE3EE),
    error = Color(0xFFDC2626)
)

private val HabitFuelTypography = Typography(
    displaySmall = TextStyle(fontSize = 32.sp, lineHeight = 38.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.5).sp),
    headlineMedium = TextStyle(fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp),
    titleLarge = TextStyle(fontSize = 20.sp, lineHeight = 26.sp, fontWeight = FontWeight.SemiBold),
    titleMedium = TextStyle(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.Normal),
    labelMedium = TextStyle(fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.SemiBold),
    labelSmall = TextStyle(fontSize = 11.sp, lineHeight = 14.sp, fontWeight = FontWeight.Medium)
)

private val HabitFuelShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

object HabitFuelTheme {
    val extendedColors: HabitFuelExtendedColors
        @Composable get() = LocalHabitFuelColors.current
}

@Composable
fun HabitFuelTheme(
    darkTheme: Boolean = true, // Dark mode is default per design system
    content: @Composable () -> Unit
) {
    val colors = if (darkTheme) DarkColorScheme else LightColorScheme
    val extended = if (darkTheme) DarkExtendedColors else LightExtendedColors

    CompositionLocalProvider(LocalHabitFuelColors provides extended) {
        MaterialTheme(
            colorScheme = colors,
            typography = HabitFuelTypography,
            shapes = HabitFuelShapes,
            content = content
        )
    }
}
