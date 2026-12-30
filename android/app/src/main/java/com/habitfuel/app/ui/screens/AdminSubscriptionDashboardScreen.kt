package com.habitfuel.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.billing.AdminSubscriptionMetrics
import com.habitfuel.app.billing.SubscriptionConstants

/**
 * Admin-only subscription analytics & configuration dashboard.
 * Caller MUST verify admin role from trusted backend/Firestore `/admins/{uid}` before rendering.
 * Never allows ordinary users to grant themselves premium access.
 */
@Composable
fun AdminSubscriptionDashboardScreen(
    isVerifiedAdmin: Boolean,
    metrics: AdminSubscriptionMetrics,
    productId: String = SubscriptionConstants.PRODUCT_ID_PREMIUM,
    monthlyBasePlanId: String = SubscriptionConstants.BASE_PLAN_MONTHLY,
    yearlyBasePlanId: String = SubscriptionConstants.BASE_PLAN_YEARLY
) {
    if (!isVerifiedAdmin) {
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            shape = RoundedCornerShape(24.dp)
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Admin access required", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(
                    "Only verified administrators listed in secure backend configuration can view subscription revenue " +
                        "metrics or manage product IDs.",
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        }
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Subscription Admin Dashboard", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            AdminStatCard("Total users", metrics.totalUsers.toString(), Modifier.weight(1f))
            AdminStatCard("Free users", metrics.freeUsers.toString(), Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            AdminStatCard("Premium subs", metrics.premiumSubscribers.toString(), Modifier.weight(1f))
            AdminStatCard("Active", metrics.activeSubscriptions.toString(), Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            AdminStatCard("Expired", metrics.expiredSubscriptions.toString(), Modifier.weight(1f))
            AdminStatCard("Conversion", "${metrics.conversionRatePct}%", Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            AdminStatCard("MRR (USD)", "$${"%.2f".format(metrics.mrrUsd)}", Modifier.weight(1f))
            AdminStatCard("Yearly Rev", "$${"%.2f".format(metrics.yearlyRevenueUsd)}", Modifier.weight(1f))
        }

        ElevatedCard(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp)
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Play Console Product Mapping", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text("Product ID: $productId", style = MaterialTheme.typography.bodySmall)
                Text("Monthly base plan: $monthlyBasePlanId", style = MaterialTheme.typography.bodySmall)
                Text("Yearly base plan: $yearlyBasePlanId", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

@Composable
private fun AdminStatCard(label: String, value: String, modifier: Modifier = Modifier) {
    ElevatedCard(modifier = modifier, shape = RoundedCornerShape(18.dp)) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(value, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        }
    }
}
