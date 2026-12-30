package com.habitfuel.app.ui.billing

import android.app.Activity
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.habitfuel.app.billing.*
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SubscriptionUiState(
    val entitlement: EntitlementState = EntitlementState(),
    val plans: List<SubscriptionPlanUi> = emptyList(),
    val selectedBasePlanId: String = SubscriptionConstants.BASE_PLAN_YEARLY,
    val isLoading: Boolean = false,
    val statusMessage: String? = null,
    val errorMessage: String? = null
)

@HiltViewModel
class SubscriptionViewModel @Inject constructor(
    private val repository: SubscriptionRepository
) : ViewModel() {

    private val _selectedBasePlanId = MutableStateFlow(SubscriptionConstants.BASE_PLAN_YEARLY)
    private val _isLoading = MutableStateFlow(false)
    private val _statusMessage = MutableStateFlow<String?>(null)
    private val _localError = MutableStateFlow<String?>(null)

    val uiState: StateFlow<SubscriptionUiState> = combine(
        repository.entitlement,
        repository.plans,
        _selectedBasePlanId,
        _isLoading,
        combine(_statusMessage, _localError, repository.billingError) { msg, localErr, billErr ->
            Triple(msg, localErr, billErr)
        }
    ) { entitlement, plans, selectedPlan, loading, feedback ->
        SubscriptionUiState(
            entitlement = entitlement,
            plans = plans,
            selectedBasePlanId = selectedPlan,
            isLoading = loading,
            statusMessage = feedback.first,
            errorMessage = feedback.second ?: feedback.third
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = SubscriptionUiState()
    )

    init {
        viewModelScope.launch {
            repository.billingEvents.collect { event ->
                _isLoading.value = false
                when (event) {
                    is BillingEvent.PurchaseVerified ->
                        _statusMessage.value = "HabitFuel Premium is now active."
                    is BillingEvent.PurchasePending ->
                        _statusMessage.value = event.message
                    BillingEvent.PurchaseCanceled ->
                        _statusMessage.value = "Purchase canceled. No charge was made."
                    is BillingEvent.BillingError ->
                        _localError.value = event.message
                }
            }
        }
    }

    fun selectPlan(basePlanId: String) {
        _selectedBasePlanId.value = basePlanId
    }

    fun subscribeSelected(activity: Activity) {
        val chosen = uiState.value.plans.firstOrNull {
            it.basePlanId == _selectedBasePlanId.value
        } ?: run {
            _localError.value = "Plans are still loading from Google Play. Please retry."
            repository.refreshPlans()
            return
        }
        _localError.value = null
        _statusMessage.value = null
        _isLoading.value = true
        repository.purchase(activity, chosen)
    }

    fun restorePurchases() {
        _localError.value = null
        _isLoading.value = true
        repository.restorePurchases { result ->
            _isLoading.value = false
            result
                .onSuccess { state ->
                    _statusMessage.value = if (state.isPremiumActive) {
                        "Premium subscription restored."
                    } else {
                        "No active subscription found for this Google account."
                    }
                }
                .onFailure { err ->
                    _localError.value = err.message ?: "Failed to restore purchases."
                }
        }
    }

    fun dismissFeedback() {
        _statusMessage.value = null
        _localError.value = null
        repository.clearError()
    }
}
