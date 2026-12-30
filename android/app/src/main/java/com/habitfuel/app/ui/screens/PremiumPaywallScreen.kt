package com.habitfuel.app.ui.screens

import android.app.Activity
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.habitfuel.app.billing.PremiumFeature
import com.habitfuel.app.billing.SubscriptionConstants
import com.habitfuel.app.billing.SubscriptionPlanUi
import com.habitfuel.app.ui.billing.SubscriptionUiState

private val DeepNavy = Color(0xFF0B1020)
private val CardSurface = Color(0xFF161C2E)
private val ElectricPurple = Color(0xFF8B5CF6)
private val BrightBlue = Color(0xFF3B82F6)
private val FreshGreen = Color(0xFF10B981)
private val TextMuted = Color(0xFF94A3B8)

@Composable
fun PremiumPaywallScreen(
    uiState: SubscriptionUiState,
    onSelectPlan: (String) -> Unit,
    onSubscribe: (Activity) -> Unit,
    onRestorePurchases: () -> Unit,
    onOpenTerms: () -> Unit,
    onOpenPrivacy: () -> Unit,
    onClose: () -> Unit
) {
    val activity = LocalContext.current as? Activity
    val scroll = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFF1D1342), DeepNavy, DeepNavy)
                )
            )
            .verticalScroll(scroll)
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Brush.linearGradient(listOf(ElectricPurple, BrightBlue))),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.WorkspacePremium,
                        contentDescription = "HabitFuel Premium",
                        tint = Color.White
                    )
                }
                Column {
                    Text(
                        text = "HabitFuel Premium",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Text(
                        text = "Unlock your full coaching & analytics suite",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextMuted
                    )
                }
            }
            IconButton(onClick = onClose) {
                Icon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White)
            }
        }

        uiState.errorMessage?.let { msg ->
            Surface(
                color = Color(0xFF3A1E24),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = msg,
                    color = Color(0xFFFCA5A5),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }

        uiState.statusMessage?.let { msg ->
            Surface(
                color = Color(0xFF0E2F26),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = msg,
                    color = FreshGreen,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }

        // Plan Selection Cards (prices ALWAYS come from Google Play Billing ProductDetails)
        if (uiState.plans.isEmpty()) {
            Surface(
                color = CardSurface,
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Loading localized plans from Google Play…",
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White
                    )
                    Text(
                        text = "Prices are fetched dynamically from Google Play Console base plans " +
                            "(${SubscriptionConstants.BASE_PLAN_MONTHLY} / ${SubscriptionConstants.BASE_PLAN_YEARLY}).",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextMuted
                    )
                }
            }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                uiState.plans.forEach { plan ->
                    PlanOptionCard(
                        plan = plan,
                        selected = uiState.selectedBasePlanId == plan.basePlanId,
                        onClick = { onSelectPlan(plan.basePlanId) }
                    )
                }
            }
        }

        // Subscribe CTA
        Button(
            onClick = { if (activity != null) onSubscribe(activity) },
            enabled = !uiState.isLoading && activity != null && uiState.plans.isNotEmpty(),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.buttonColors(containerColor = ElectricPurple),
            modifier = Modifier
                .fillMaxWidth()
                .height(54.dp)
        ) {
            if (uiState.isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    color = Color.White,
                    strokeWidth = 2.dp
                )
            } else {
                Text(
                    text = "Subscribe with Google Play",
                    fontWeight = FontWeight.Bold,
                    style = MaterialTheme.typography.titleSmall
                )
            }
        }

        TextButton(
            onClick = onRestorePurchases,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        ) {
            Text("Restore purchases", color = Color(0xFF93C5FD), fontWeight = FontWeight.SemiBold)
        }

        // Free vs Premium Comparison
        Surface(
            color = CardSurface,
            shape = RoundedCornerShape(22.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Free vs Premium",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                ComparisonLine("Custom habits", "Limited", "Unlimited")
                ComparisonLine("Nutrition & AI", "Basic diary", "AI gym planner")
                ComparisonLine("Habit coaching", "Standard", "AI coach")
                ComparisonLine("Hydration & reminders", "Basic", "Advanced & unlimited")
                ComparisonLine("Analytics & streaks", "Weekly", "Monthly & yearly")
                ComparisonLine("Cloud sync & exports", "—", "Included")
                ComparisonLine("Themes, workouts & badges", "Core", "Exclusive + No ads")
            }
        }

        // Highlighted Premium Benefits
        Surface(
            color = CardSurface,
            shape = RoundedCornerShape(22.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Everything in Premium",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                PremiumFeature.entries.forEach { feature ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(20.dp)
                                .clip(CircleShape)
                                .background(FreshGreen.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Rounded.Check,
                                contentDescription = null,
                                tint = FreshGreen,
                                modifier = Modifier.size(13.dp)
                            )
                        }
                        Text(
                            text = feature.title,
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFFE2E8F0)
                        )
                    }
                }
            }
        }

        // Cancellation & Legal Disclosure
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = "Subscriptions renew automatically unless canceled in Google Play at least 24 hours " +
                    "before the end of the current period. Canceling keeps Premium active until your paid period ends.",
                style = MaterialTheme.typography.labelSmall,
                color = TextMuted,
                textAlign = TextAlign.Center
            )
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                TextButton(onClick = onOpenTerms) {
                    Text("Terms & Conditions", style = MaterialTheme.typography.labelSmall, color = Color(0xFF93C5FD))
                }
                TextButton(onClick = onOpenPrivacy) {
                    Text("Privacy Policy", style = MaterialTheme.typography.labelSmall, color = Color(0xFF93C5FD))
                }
            }
        }
    }
}

@Composable
private fun PlanOptionCard(
    plan: SubscriptionPlanUi,
    selected: Boolean,
    onClick: () -> Unit
) {
    Surface(
        color = if (selected) Color(0xFF2E1E5C) else CardSurface,
        shape = RoundedCornerShape(20.dp),
        border = BorderStroke(
            width = if (selected) 2.dp else 1.dp,
            color = if (selected) ElectricPurple else Color(0xFF26304A)
        ),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = plan.title,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    if (plan.recommended) {
                        Text(
                            text = "Recommended",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = FreshGreen
                        )
                    }
                }
                Text(
                    text = if (plan.recommended) "Best value annual billing" else "Flexible monthly billing",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = plan.formattedPrice,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                Text(
                    text = plan.billingPeriodLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = TextMuted
                )
            }
        }
    }
}

@Composable
private fun ComparisonLine(label: String, freeVal: String, premiumVal: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = Color(0xFFE2E8F0), style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1.3f))
        Text(freeVal, color = TextMuted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(0.9f), textAlign = TextAlign.Center)
        Text(premiumVal, color = Color(0xFFA78BFA), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f), textAlign = TextAlign.End)
    }
}
