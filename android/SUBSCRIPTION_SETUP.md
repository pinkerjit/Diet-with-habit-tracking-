# HabitFuel — Google Play Billing & Monetization Setup Guide

This guide covers end-to-end setup for HabitFuel's native Android subscription system using **Google Play Billing Library v7.1.1** and the trusted verification backend (`backend/play-billing-verifier/`).

---

## 1. Create Subscription Products in Google Play Console

1. Open **Google Play Console** → select **HabitFuel** (`com.habitfuel.app`).
2. Navigate to **Monetize with Play → Products → Subscriptions**.
3. Click **Create subscription**:
   - **Product ID**: `habitfuel_premium`
   - **Name**: `HabitFuel Premium`
4. Add benefits description highlighting unlimited habits, AI gym diet planner, AI fitness habit coach, advanced hydration & yearly analytics, cloud backup, exports, premium themes, exclusive achievements, and ad-free usage.

## 2. Configure Monthly and Yearly Base Plans

Inside `habitfuel_premium`, create two **auto-renewing base plans**:

| Base Plan ID | Billing Period | Recommended Tag |
| --- | --- | --- |
| `monthly` | 1 Month | Standard |
| `yearly` | 1 Year | Recommended (Best Value) |

- Set regional pricing directly in Play Console — **HabitFuel never hardcodes prices**; `BillingManager.kt` fetches localized prices dynamically via `queryProductDetailsAsync`.
- Enable **Grace Period** (e.g., 7 days) and **Account Hold** under Play Console subscription settings.
- Activate both base plans.

## 3. Configure Backend Purchase Verification

1. Deploy `backend/play-billing-verifier/` on HTTPS (Cloud Run, App Engine, or a secured Node.js host).
2. In **Google Cloud Console**, create a Service Account with **no broad Editor role** and download its JSON key.
3. In **Google Play Console → Setup → API access**, link your Cloud project and grant the Service Account **View financial data** and **Manage orders and subscriptions** permissions for `com.habitfuel.app`.
4. (Recommended) Enable **Real-Time Developer Notifications (RTDN)** using Google Cloud Pub/Sub pointing to `POST /api/billing/rtdn-webhook` with your bearer token header so renewals, cancellations, refunds, and revocations update Firestore immediately.
5. Pass your HTTPS backend URL to Android builds via Gradle property or CI env var:
   ```bash
   ./gradlew assembleRelease -PHABITFUEL_BILLING_BACKEND_URL=https://your-verifier.example.com
   ```

## 4. Required Backend Environment Variables

Copy `backend/play-billing-verifier/.env.example` to your secret manager (never commit `.env`):

- `PORT` — HTTP port (default `8080`)
- `GOOGLE_PLAY_PACKAGE_NAME` — `com.habitfuel.app`
- `GOOGLE_PLAY_ALLOWED_PRODUCT_IDS` — `habitfuel_premium`
- `GOOGLE_SERVICE_ACCOUNT_JSON` — Full JSON credentials for Google Play Developer API + Firebase Admin
- `FIREBASE_PROJECT_ID` — Your Firebase project ID
- `FIRESTORE_DATABASE_ID` — Your Firestore database ID
- `TOKEN_HASH_PEPPER` — Strong random secret used for HMAC-SHA256 hashing of purchase tokens
- `RTDN_WEBHOOK_BEARER_TOKEN` — Shared secret validating Pub/Sub push notifications
- `ADMIN_EMAILS` — Comma-separated verified administrator email addresses
- `ALLOWED_CORS_ORIGINS` — Strict allowlist of trusted origins (never `*`)

## 5. Add Test Users & License Testing

1. In **Google Play Console → Setup → License testing**, add your QA Gmail accounts.
2. Set license response to `RESPOND_NORMALLY`.
3. Upload a signed `.aab` to the **Internal testing** track and add those Gmail accounts as testers.
4. Install HabitFuel via the Internal testing opt-in link (Play Billing requires Play-installed builds for live purchase flows).

## 6. Test Subscriptions Checklist

- **Successful purchase**: Buy `monthly` and `yearly` with Google Play test card ("Always approves") → verify backend calls `subscriptionsv2.get`, writes `/subscriptions/{uid}`, acknowledges purchase, and unlocks `PremiumFeatureGate`.
- **Canceled purchase (user dismisses sheet)**: Verify `BillingEvent.PurchaseCanceled` shows no charge and keeps user on Free plan.
- **Canceled active subscription**: Cancel inside Play Store → verify access stays **active** until `expirationTimeMs` passes.
- **Expired subscription**: Wait for test renewal window to end (5 min for monthly test subs) → verify backend marks `expired` and locks premium features.
- **Pending purchase**: Use test card "Slow test card, approves after a few minutes" → verify UI shows pending state and does NOT unlock premium prematurely.
- **Restore purchases**: Clear app data / reinstall → tap **Restore purchases** → verify backend re-verifies token and restores entitlement.
- **Backend rejection / forged claims**: Run automated tests:
  - Android JVM tests: `./gradlew testDebugUnitTest`
  - Backend verifier tests: `cd backend/play-billing-verifier && npm test`
  - Web entitlement tests: `npx tsx --test src/utils/subscriptionLogic.test.ts`

## 7. Publish the Application

1. Verify `firestore.rules` is deployed and prevents client writes to `/subscriptions`, `/admins`, and `/subscriptionConfig`.
2. Ensure Privacy Policy, Terms & Conditions, and Play Store subscription cancellation instructions are linked and reachable in-app.
3. Confirm release build enables R8/ProGuard (`isMinifyEnabled = true`), uses HTTPS `HABITFUEL_BILLING_BACKEND_URL`, and contains no test/mock purchase switches.
4. Promote your tested `.aab` from Internal Testing → Closed Testing → Production.
