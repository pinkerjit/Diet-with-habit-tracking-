package com.habitfuel.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.billing.EntitlementState
import com.habitfuel.app.billing.SubscriptionConstants
import java.text.DateFormat
import java.util.Date

@Composable
fun SubscriptionManagementSection(
    entitlement: EntitlementState,
    onUpgrade: () -> Unit,
    onRestorePurchases: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val dateFmt = DateFormat.getDateInstance(DateFormat.MEDIUM)

    ElevatedCard(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(22.dp)
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Subscription & Billing",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )

            DetailRow("Current plan", if (entitlement.isPremiumActive) "HabitFuel Premium" else "Free")
            DetailRow("Status", entitlement.status.name.lowercase().replace('_', ' ').replaceFirstChar { it.uppercase() })
            entitlement.purchaseDateMs?.let {
                DetailRow("Start date", dateFmt.format(Date(it)))
            }
            entitlement.nextRenewalTimeMs?.takeIf { entitlement.autoRenewEnabled }?.let {
                DetailRow("Next renewal", dateFmt.format(Date(it)))
            }
            entitlement.expirationTimeMs?.let {
                DetailRow("Expiration date", dateFmt.format(Date(it)))
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = onUpgrade,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Icon(Icons.Rounded.WorkspacePremium, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(if (entitlement.isPremiumActive) "View Plans" else "Upgrade")
                }
                OutlinedButton(
                    onClick = onRestorePurchases,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Icon(Icons.Rounded.Refresh, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text("Restore")
                }
            }

            TextButton(
                onClick = {
                    val url = SubscriptionConstants.playStoreManagementUrl(
                        productId = entitlement.productId ?: SubscriptionConstants.PRODUCT_ID_PREMIUM
                    )
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Rounded.OpenInNew, contentDescription = null)
                Spacer(Modifier.width(6.dp))
                Text("Manage in Google Play")
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
    }
}
