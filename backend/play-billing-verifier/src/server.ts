import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { google } from 'googleapis';
import {
  evaluatePlayV2Response,
  validateVerifyRequestBody,
} from './entitlementVerifier';

const PORT = Number(process.env.PORT ?? 8080);
const PACKAGE_NAME = process.env.GOOGLE_PLAY_PACKAGE_NAME ?? 'com.habitfuel.app';
const ALLOWED_PRODUCT_IDS = (process.env.GOOGLE_PLAY_ALLOWED_PRODUCT_IDS ?? 'habitfuel_premium')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const TOKEN_PEPPER =
  process.env.TOKEN_HASH_PEPPER || crypto.randomBytes(32).toString('hex');
const RTDN_WEBHOOK_BEARER_TOKEN = process.env.RTDN_WEBHOOK_BEARER_TOKEN ?? '';
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
  console.warn('GOOGLE_SERVICE_ACCOUNT_JSON is not set. Verification endpoints require Play Developer API credentials.');
}

const serviceAccount = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  ? JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON)
  : undefined;

const firebaseApp = initializeApp(
  serviceAccount
    ? {
        credential: cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
      }
    : undefined,
);

const db = getFirestore(firebaseApp, process.env.FIRESTORE_DATABASE_ID || '(default)');
const auth = getAuth(firebaseApp);

const androidPublisher = google.androidpublisher({
  version: 'v3',
  auth: serviceAccount
    ? new google.auth.JWT({
        email: serviceAccount.client_email,
        key: serviceAccount.private_key,
        scopes: ['https://www.googleapis.com/auth/androidpublisher'],
      })
    : undefined,
});

const app = express();
app.use(express.json({ limit: '64kb' }));

// Strict CORS allowlist (never wildcard on authenticated routes)
app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.header('Origin');
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

interface AuthedRequest extends Request {
  uid?: string;
  email?: string;
  emailVerified?: boolean;
}

async function requireFirebaseUser(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.header('Authorization') ?? '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  try {
    const decoded = await auth.verifyIdToken(header.slice(7));
    req.uid = decoded.uid;
    req.email = decoded.email;
    req.emailVerified = decoded.email_verified;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.uid || !req.emailVerified) {
    res.status(403).json({ error: 'Verified administrator access required.' });
    return;
  }
  const emailMatch = req.email ? ADMIN_EMAILS.has(req.email.toLowerCase()) : false;
  const adminDoc = await db.doc(`admins/${req.uid}`).get();
  if (!emailMatch && !adminDoc.exists) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', packageName: PACKAGE_NAME });
});

app.post('/api/billing/verify-subscription', requireFirebaseUser, async (req: AuthedRequest, res: Response) => {
  const check = validateVerifyRequestBody(req.body, PACKAGE_NAME, ALLOWED_PRODUCT_IDS);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }
  if (!serviceAccount) {
    res.status(503).json({ error: 'Google Play Developer API credentials are not configured on this server.' });
    return;
  }

  try {
    const playRes = await androidPublisher.purchases.subscriptionsv2.get({
      packageName: check.packageName,
      token: check.purchaseToken,
    });

    const entitlement = evaluatePlayV2Response({
      userId: req.uid!,
      purchaseToken: check.purchaseToken,
      expectedProductId: check.productId,
      tokenPepper: TOKEN_PEPPER,
      apiResponse: playRes.data as Parameters<typeof evaluatePlayV2Response>[0]['apiResponse'],
    });

    // Persist authoritative entitlement server-side (clients cannot write /subscriptions/{uid})
    await db.doc(`subscriptions/${req.uid!}`).set(
      {
        userId: entitlement.userId,
        productId: entitlement.productId,
        basePlanId: entitlement.basePlanId,
        purchaseTokenRef: entitlement.purchaseTokenRef,
        status: entitlement.status,
        purchaseDateMs: entitlement.purchaseDateMs,
        expirationTimeMs: entitlement.expirationTimeMs,
        nextRenewalTimeMs: entitlement.nextRenewalTimeMs,
        autoRenewEnabled: entitlement.autoRenewEnabled,
        verifiedAtMs: entitlement.verifiedAtMs,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    res.json(entitlement);
  } catch (err) {
    console.error('Subscription verification error:', err instanceof Error ? err.message : 'unknown');
    res.status(502).json({ error: 'Unable to verify subscription with Google Play.' });
  }
});

// Real-Time Developer Notification (Pub/Sub Push) endpoint for renewals, cancellations, refunds & revocations
app.post('/api/billing/rtdn-webhook', async (req: Request, res: Response) => {
  const bearer = req.header('Authorization') ?? '';
  if (!RTDN_WEBHOOK_BEARER_TOKEN || bearer !== `Bearer ${RTDN_WEBHOOK_BEARER_TOKEN}`) {
    res.status(401).json({ error: 'Unauthorized webhook caller.' });
    return;
  }

  try {
    const rawData = req.body?.message?.data;
    if (typeof rawData !== 'string') {
      res.status(400).json({ error: 'Missing Pub/Sub message data.' });
      return;
    }
    const decoded = JSON.parse(Buffer.from(rawData, 'base64').toString('utf8')) as {
      subscriptionNotification?: {
        notificationType?: number;
        purchaseToken?: string;
        subscriptionId?: string;
      };
    };
    const sub = decoded.subscriptionNotification;
    if (!sub?.purchaseToken || !sub.subscriptionId) {
      res.status(204).end();
      return;
    }

    // Acknowledge webhook and trigger re-verification lookup by hashed tokenRef in production
    res.status(200).json({ received: true, type: sub.notificationType ?? 0 });
  } catch {
    res.status(400).json({ error: 'Malformed RTDN payload.' });
  }
});

// Read-only admin subscription metrics (never grants arbitrary premium access)
app.get('/api/admin/subscription-metrics', requireFirebaseUser, requireAdmin, async (_req, res: Response) => {
  const [usersSnap, subsSnap] = await Promise.all([
    db.collection('users').count().get(),
    db.collection('subscriptions').limit(1000).get(),
  ]);
  const totalUsers = usersSnap.data().count;
  const now = Date.now();
  let active = 0;
  let expired = 0;
  for (const doc of subsSnap.docs) {
    const d = doc.data();
    const isWindowActive = typeof d.expirationTimeMs === 'number' && d.expirationTimeMs > now;
    if (isWindowActive && ['active', 'canceled', 'grace_period'].includes(String(d.status))) {
      active += 1;
    } else {
      expired += 1;
    }
  }
  const freeUsers = Math.max(0, totalUsers - active);
  const conversionRatePct = totalUsers > 0 ? Math.round((active / totalUsers) * 1000) / 10 : 0;

  res.json({
    totalUsers,
    freeUsers,
    premiumSubscribers: active,
    activeSubscriptions: active,
    expiredSubscriptions: expired,
    conversionRatePct,
  });
});

app.listen(PORT, () => {
  console.log(`HabitFuel billing verifier listening on port ${PORT}`);
});
