import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Camera,
  Crown,
  Download,
  ExternalLink,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActivityLevel,
  DietaryPreference,
  FitnessGoal,
  HabitFuelState,
  ReminderItem,
  ThemeMode,
  UserPreferences,
  UserProfile,
  WaterUnit,
  WeightUnit,
} from '../types/habitfuel';
import {
  COMMON_ALLERGENS,
  DIETARY_PREFERENCE_OPTIONS,
  FITNESS_GOAL_OPTIONS,
} from '../utils/nutritionMath';
import { calculateBodyComposition } from '../utils/fitnessMath';


import {
  DASHBOARD_CARD_META,
  DEFAULT_HABIT_CATEGORIES,
  formatWeightWithUnit,
  getInitials,
  resolvePreferences,
  validateBackupPayload,
  validateCustomCategory,
  type BackupValidationResult,
} from '../utils/settingsUtils';
import {
  formatWeightInputValue,
  parseWeightInputToKg,
} from '../utils/weightInput';
import {
  buildPlayStoreManageUrl,
  formatSubscriptionStatusLabel,
  isEntitlementActive,
  maskPurchaseTokenRef,
  type SubscriptionRecord,
} from '../utils/subscriptionLogic';
import { GoogleSignInButton } from './GoogleSignInButton';
import { RemindersManager } from './RemindersManager';

interface RemindersProfileViewProps {
  state: HabitFuelState;
  todayIso: string;
  googleAccount?: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  subscription?: SubscriptionRecord | null;
  onOpenPremium?: () => void;
  onRestorePurchases?: () => Promise<void>;
  authLoading?: boolean;
  authError?: string | null;
  onGoogleSignIn?: () => Promise<unknown>;
  onGoogleSignOut?: () => Promise<void>;
  onAddReminder: (input: Omit<ReminderItem, 'id'>) => void;
  onUpdateReminder: (id: string, updates: Partial<Omit<ReminderItem, 'id'>>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onSnoozeReminder: (id: string, minutes?: number) => void;
  onDismissReminder: (id: string, triggerDateIso?: string) => void;
  onLoadExampleReminders: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>, recalc?: boolean) => void;
  onSetTheme: (theme: ThemeMode) => void;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => void;
  onImportBackup: (imported: HabitFuelState) => void;
  onResetDemo: () => void;
  onSignOut: () => void;
}

const AVATAR_ACCENTS = ['#6F9E3C', '#2D9CDB', '#93C552', '#E6A23C', '#EF6C57', '#4E7725'];

function SwitchRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="py-3 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-[#6F9E3C]' : 'bg-[#DCE2D4] dark:bg-[#2B3227]'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function RemindersProfileView({
  state,
  todayIso,
  googleAccount = null,
  subscription = null,
  onOpenPremium,
  onRestorePurchases,
  authLoading = false,
  authError = null,
  onGoogleSignIn,
  onGoogleSignOut,
  onAddReminder,
  onUpdateReminder,
  onToggleReminder,
  onDeleteReminder,
  onSnoozeReminder,
  onDismissReminder,
  onLoadExampleReminders,
  onUpdateProfile,
  onSetTheme,
  onUpdatePreferences,
  onImportBackup,
  onResetDemo,
  onSignOut,
}: RemindersProfileViewProps) {
  const [tab, setTab] = useState<'profile' | 'settings' | 'personalize' | 'reminders'>('profile');
  const prefs = resolvePreferences(state.preferences);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Profile form state (string drafts prevent snap-back while typing/clearing)
  const [displayName, setDisplayName] = useState(state.user.displayName);
  const [weightKg, setWeightKg] = useState(state.user.weightKg);
  const [weightInput, setWeightInput] = useState(() =>
    formatWeightInputValue(state.user.weightKg, prefs.weightUnit),
  );
  const [heightInput, setHeightInput] = useState(String(state.user.heightCm));
  const [ageInput, setAgeInput] = useState(String(state.user.age));
  const [goal, setGoal] = useState<FitnessGoal>(state.user.fitnessGoal);
  const [activity, setActivity] = useState<ActivityLevel>(state.user.activityLevel);
  const [dietPref, setDietPref] = useState<DietaryPreference>(
    state.user.dietaryPreference ?? 'balanced',
  );
  const [allergies, setAllergies] = useState<string[]>(state.user.allergies ?? []);

  // Re-format weight draft cleanly when the user switches kg <-> lb
  useEffect(() => {
    setWeightInput(formatWeightInputValue(weightKg, prefs.weightUnit));
  }, [prefs.weightUnit]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync profile form when user profile updates externally (e.g., Google Sign-In or backup restore)
  useEffect(() => {
    setDisplayName(state.user.displayName);
    setWeightKg(state.user.weightKg);
    setWeightInput(formatWeightInputValue(state.user.weightKg, prefs.weightUnit));
    setHeightInput(String(state.user.heightCm));
    setAgeInput(String(state.user.age));
    setGoal(state.user.fitnessGoal);
  }, [state.user.displayName, state.user.weightKg, state.user.heightCm, state.user.age, state.user.fitnessGoal]); // eslint-disable-line react-hooks/exhaustive-deps

  const parsedAge = Number(ageInput);
  const age = Number.isFinite(parsedAge) && parsedAge >= 13 && parsedAge <= 110 ? Math.round(parsedAge) : state.user.age;
  const parsedHeight = Number(heightInput);
  const heightCm = Number.isFinite(parsedHeight) && parsedHeight >= 110 && parsedHeight <= 240 ? Math.round(parsedHeight) : state.user.heightCm;

  const compResult = calculateBodyComposition(weightKg, heightCm, age, state.user.sex ?? 'male', goal);


  // Personalize form state
  const [newCategory, setNewCategory] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [dailyHabitGoal, setDailyHabitGoal] = useState(prefs.dailyHabitGoalTarget);
  const [waterGoal, setWaterGoal] = useState(state.user.waterTargetMl);
  const [calorieGoal, setCalorieGoal] = useState(state.user.dailyCalorieTarget);
  const [proteinGoal, setProteinGoal] = useState(state.user.proteinTargetG);
  const [carbsGoal, setCarbsGoal] = useState(state.user.carbsTargetG);
  const [fatsGoal, setFatsGoal] = useState(state.user.fatsTargetG);
  const [fiberGoal, setFiberGoal] = useState(state.user.fiberTargetG);

  // Feedback + confirmation dialogs
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupValidationResult | null>(null);
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState<string | null>(null);

  const showNotice = (text: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNotice('Please select an image file (PNG, JPG, or WebP).', 'error');
      return;
    }
    if (file.size > 1_500_000) {
      showNotice('Choose an image under 1.5 MB for local device storage.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProfile({ avatarDataUrl: reader.result }, false);
        showNotice('Profile picture updated.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const parsedWeightKg = parseWeightInputToKg(weightInput, prefs.weightUnit, {
      minKg: 30,
      maxKg: 300,
    });
    if (parsedWeightKg === null) {
      showNotice(`Please enter a valid weight in ${prefs.weightUnit}.`, 'error');
      return;
    }
    const safeAge = Math.max(13, Math.min(110, Number(ageInput) || state.user.age));
    const safeHeight = Math.max(110, Math.min(240, Number(heightInput) || state.user.heightCm));
    setWeightKg(parsedWeightKg);
    setWeightInput(formatWeightInputValue(parsedWeightKg, prefs.weightUnit));
    setAgeInput(String(safeAge));
    setHeightInput(String(safeHeight));
    onUpdateProfile(
      {
        displayName: displayName.trim() || state.user.displayName,
        weightKg: parsedWeightKg,
        heightCm: safeHeight,
        age: safeAge,
        fitnessGoal: goal,
        activityLevel: activity,
        dietaryPreference: dietPref,
        allergies,
      },
      true,
    );
    showNotice('Profile saved and daily macro targets recalculated.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habitfuel-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Backup exported as JSON.');
  };

  const handleBackupFileSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = validateBackupPayload(content);
      if (!result.valid) {
        showNotice(result.error ?? 'Could not validate backup file.', 'error');
      } else {
        setPendingImport(result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddCategory = (e: FormEvent) => {
    e.preventDefault();
    const allExisting = [...DEFAULT_HABIT_CATEGORIES, ...prefs.customHabitCategories];
    const check = validateCustomCategory(newCategory, allExisting);
    if (!check.valid || !check.cleaned) {
      setCategoryError(check.error ?? 'Invalid category.');
      return;
    }
    onUpdatePreferences({
      customHabitCategories: [...prefs.customHabitCategories, check.cleaned],
    });
    setNewCategory('');
    setCategoryError(null);
    showNotice(`Added habit category "${check.cleaned}".`);
  };

  const handleSaveGoals = (e: FormEvent) => {
    e.preventDefault();
    const safeCals = Math.max(1200, Math.round(calorieGoal));
    const safeWater = Math.max(1000, Math.min(8000, Math.round(waterGoal)));
    onUpdateProfile(
      {
        waterTargetMl: safeWater,
        dailyCalorieTarget: safeCals,
        proteinTargetG: Math.max(40, Math.round(proteinGoal)),
        carbsTargetG: Math.max(30, Math.round(carbsGoal)),
        fatsTargetG: Math.max(25, Math.round(fatsGoal)),
        fiberTargetG: Math.max(15, Math.round(fiberGoal)),
      },
      false,
    );
    onUpdatePreferences({
      dailyHabitGoalTarget: Math.max(1, Math.min(25, Math.round(dailyHabitGoal))),
    });
    showNotice('Daily, water, and nutrition goals saved.');
  };

  return (
    <div className="space-y-6">
      {/* Header + 4-Tab Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Profile &amp; Settings</h1>
          <p className="text-sm text-[#596054] dark:text-[#9CA594] mt-1">
            Manage your athlete profile, appearance, privacy, backups, and daily personalization.
          </p>
        </div>

        <div
          className="inline-flex p-1 rounded-xl bg-[#EDF2E7] dark:bg-[#141812] overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Profile and settings tabs"
        >
          {(
            [
              ['profile', 'Profile'],
              ['settings', 'Settings'],
              ['personalize', 'Personalize'],
              ['reminders', 'Reminders'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'bg-white dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] shadow-sm'
                  : 'text-[#596054] dark:text-[#9CA594]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Toast / Status Notice */}
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 ${
            notice.tone === 'error'
              ? 'bg-[#FEE8E5] dark:bg-[#3A201E] text-[#B93927] dark:text-[#F49A8B]'
              : 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] border border-[#6F9E3C]/30'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="p-1"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-6 max-w-3xl"
        >
          {/* Profile Picture & Avatar Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[#E8ECE3] dark:border-[#2B3227]">
            <div className="relative shrink-0">
              {state.user.avatarDataUrl ? (
                <img
                  src={state.user.avatarDataUrl}
                  alt={state.user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-full object-cover border-2 border-[#6F9E3C]"
                />
              ) : (
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-bold shadow-md"
                  style={{ backgroundColor: state.user.avatarAccent ?? '#6F9E3C' }}
                  aria-label="Profile avatar initials"
                >
                  {getInitials(displayName || state.user.displayName)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload profile picture"
                className="w-8 h-8 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white flex items-center justify-center border-2 border-white dark:border-[#1C2119] absolute -bottom-1 -right-1 shadow-sm transition-colors"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div className="space-y-2.5 flex-1">
              <div>
                <h2 className="text-lg font-bold">{displayName || state.user.displayName}</h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                  {prefs.privacyHideBiometrics
                    ? 'Biometrics hidden by privacy settings'
                    : `${age} yrs · ${heightCm} cm · ${formatWeightWithUnit(weightKg, prefs.weightUnit)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold"
                >
                  Upload photo
                </button>
                {state.user.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProfile({ avatarDataUrl: null }, false);
                      showNotice('Profile photo removed.');
                    }}
                    className="min-h-[36px] px-3 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
                  >
                    Remove photo
                  </button>
                )}
                <div className="flex items-center gap-1.5 pl-1" role="group" aria-label="Avatar accent color">
                  {AVATAR_ACCENTS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateProfile({ avatarAccent: hex }, false)}
                      aria-label={`Select avatar color ${hex}`}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        (state.user.avatarAccent ?? '#6F9E3C') === hex
                          ? 'ring-2 ring-offset-2 ring-[#6F9E3C] dark:ring-offset-[#1C2119] scale-110'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Google Account Sync Card */}
          <div className="p-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#787E73] dark:text-[#9CA594]">
                Google Account
              </p>
              {googleAccount ? (
                <p className="text-sm font-semibold truncate">
                  Connected as {googleAccount.email ?? googleAccount.displayName ?? 'Google User'}
                </p>
              ) : (
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                  Sign in with Google to save your profile targets to your private account.
                </p>
              )}
              {authError && (
                <p role="alert" className="text-xs font-medium text-[#D6503B] dark:text-[#F49A8B] pt-1">
                  {authError}
                </p>
              )}
            </div>
            <div className="shrink-0 sm:w-56">
              {googleAccount ? (
                <button
                  type="button"
                  onClick={() => void onGoogleSignOut?.()}
                  className="w-full min-h-[42px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] bg-white dark:bg-[#1C2119] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#EDF2E7] dark:hover:bg-[#232920] transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Sign out of Google
                </button>
              ) : (
                onGoogleSignIn && (
                  <GoogleSignInButton
                    onClick={() => void onGoogleSignIn()}
                    loading={authLoading}
                    label="Sign in with Google"
                    className="min-h-[42px] text-xs"
                  />
                )
              )}
            </div>
          </div>

          {/* Subscription & Billing Management Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#1B2418] via-[#151D13] to-[#11160F] border border-[#2B3227] text-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#93C552]" aria-hidden="true" />
                <p className="text-xs font-bold uppercase tracking-wider text-[#B7E187]">
                  Subscription &amp; Billing
                </p>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                  isEntitlementActive(subscription)
                    ? 'bg-[#6F9E3C]/25 text-[#B7E187]'
                    : 'bg-[#232920] text-[#C5CDBB]'
                }`}
              >
                {isEntitlementActive(subscription) ? 'HabitFuel Premium' : 'Free Plan'}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA594]">Status</span>
                <span className="font-semibold text-white">
                  {formatSubscriptionStatusLabel(subscription?.status ?? 'none')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA594]">Start date</span>
                <span className="font-semibold text-white">
                  {subscription?.purchaseDateMs
                    ? new Date(subscription.purchaseDateMs).toLocaleDateString()
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA594]">Next renewal</span>
                <span className="font-semibold text-white">
                  {subscription?.autoRenewEnabled && subscription.nextRenewalTimeMs
                    ? new Date(subscription.nextRenewalTimeMs).toLocaleDateString()
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA594]">Expiration</span>
                <span className="font-semibold text-white">
                  {subscription?.expirationTimeMs
                    ? new Date(subscription.expirationTimeMs).toLocaleDateString()
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2 sm:col-span-2">
                <span className="text-[#9CA594]">Token reference</span>
                <span className="font-mono text-[#C5CDBB]">
                  {maskPurchaseTokenRef(subscription?.purchaseTokenRef ?? '')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onOpenPremium && (
                <button
                  type="button"
                  onClick={onOpenPremium}
                  className="min-h-[38px] px-4 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEntitlementActive(subscription) ? 'View plans' : 'Upgrade to Premium'}
                </button>
              )}
              {onRestorePurchases && (
                <button
                  type="button"
                  onClick={() => {
                    void onRestorePurchases().then(() =>
                      showNotice('Subscription entitlement checked with backend.'),
                    );
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl border border-white/20 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restore purchases
                </button>
              )}
              <a
                href={buildPlayStoreManageUrl(subscription?.productId)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3 text-xs font-semibold text-[#7AD3FA] hover:underline inline-flex items-center gap-1"
              >
                Manage in Google Play
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold mb-1">Display name</label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold mb-1">Email</label>
              <input
                id="prof-email"
                type="email"
                value={state.user.email}
                readOnly
                className="w-full h-11 px-3.5 rounded-xl bg-[#EDF2E7] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm text-[#787E73] dark:text-[#9CA594]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="prof-age" className="block text-xs font-semibold mb-1">Age</label>
              <input
                id="prof-age"
                type="text"
                inputMode="numeric"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
                onBlur={() => setAgeInput(String(age))}
                className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prof-height" className="block text-xs font-semibold mb-1">Height (cm)</label>
              <input
                id="prof-height"
                type="text"
                inputMode="numeric"
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                onBlur={() => setHeightInput(String(heightCm))}
                className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prof-weight" className="block text-xs font-semibold mb-1">
                Weight ({prefs.weightUnit})
              </label>
              <input
                id="prof-weight"
                type="text"
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setWeightInput(raw);
                  const parsed = parseWeightInputToKg(raw, prefs.weightUnit);
                  if (parsed !== null) {
                    setWeightKg(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = parseWeightInputToKg(weightInput, prefs.weightUnit, {
                    minKg: 30,
                    maxKg: 300,
                  });
                  if (parsed !== null) {
                    setWeightKg(parsed);
                    setWeightInput(formatWeightInputValue(parsed, prefs.weightUnit));
                  }
                }}
                className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-goal" className="block text-xs font-semibold mb-1">Fitness goal</label>
              <select
                id="prof-goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value as FitnessGoal)}
                className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              >
                {FITNESS_GOAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-activity" className="block text-xs font-semibold mb-1">Activity level</label>
              <select
                id="prof-activity"
                value={activity}
                onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              >
                <option value="light">Light (1–2 workouts/wk)</option>
                <option value="moderate">Moderate (3–4 workouts/wk)</option>
                <option value="active">Active (5–6 workouts/wk)</option>
                <option value="athlete">Athlete (Daily training)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="prof-diet" className="block text-xs font-semibold mb-1">Dietary preference</label>
              <select
                id="prof-diet"
                value={dietPref}
                onChange={(e) => setDietPref(e.target.value as DietaryPreference)}
                className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              >
                {DIETARY_PREFERENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs font-semibold mb-1.5">Food allergies &amp; exclusions</p>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_ALLERGENS.map((allergen) => {
                  const selected = allergies.includes(allergen);
                  return (
                    <button
                      key={allergen}
                      type="button"
                      onClick={() =>
                        setAllergies((prev) =>
                          prev.includes(allergen)
                            ? prev.filter((a) => a !== allergen)
                            : [...prev, allergen],
                        )
                      }
                      className={`px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[#E6A23C]/15 border-[#E6A23C] text-[#9A5B0A] dark:text-[#F0BA65]'
                          : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]'
                      }`}
                    >
                      {allergen}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Body Composition & AI Workout Plan Analysis Card */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-[#23381D] via-[#182414] to-[#111410] text-white border border-[#2B3227] space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#7AD3FA]">
                <Sparkles className="w-4 h-4 text-[#93C552]" />
                Body Composition &amp; Workout Plan Analysis
              </span>
              <span className="text-xs font-bold text-[#B7E187] tabular-nums">BMI {compResult.bmi}</span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-[#1B2418]/90 border border-[#2B3227]">
                <p className="text-xs text-[#9CA594]">Body Fat Ratio</p>
                <p className="text-2xl font-bold tabular-nums mt-0.5 text-[#EF6C57]">{compResult.bodyFatPct}%</p>
                <p className="text-[10px] text-[#9CA594] mt-0.5">Estimated via Deurenberg formula</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#1B2418]/90 border border-[#2B3227]">
                <p className="text-xs text-[#9CA594]">Estimated Muscle Mass</p>
                <p className="text-2xl font-bold tabular-nums mt-0.5 text-[#93C552]">{compResult.estimatedMuscleMassKg} kg</p>
                <p className="text-[10px] text-[#9CA594] mt-0.5">Lean skeletal mass proportion</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#1B2418]/80 border border-[#2B3227] space-y-1.5">
              <p className="text-xs font-bold text-[#B7E187]">Suggested Workout Plan</p>
              <p className="text-sm font-semibold">{compResult.workoutPlanTitle}</p>
              <p className="text-xs text-[#C5CDBB]">{compResult.workoutPlanDescription}</p>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-[#9CA594]">Suggested Reminders</p>
              <div className="space-y-1.5">
                {compResult.suggestedReminders.map((rem) => (
                  <div key={rem.label} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#1B2418]/70 border border-[#2B3227]">
                    <span className="font-medium text-white">{rem.label}</span>
                    <span className="text-[#7AD3FA] font-mono tabular-nums">{rem.time} ({rem.category})</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  compResult.suggestedReminders.forEach((r) => {
                    onAddReminder({
                      label: r.label,
                      category: r.category as any,
                      time: r.time,
                      enabled: true,
                      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                      sound: 'chime',
                      priority: 'normal',
                    });
                  });
                  showNotice('Suggested reminders added to your schedule.');
                }}
                className="w-full min-h-[42px] rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold mt-2 transition-colors"
              >
                Add Suggested Reminders
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8ECE3] dark:border-[#2B3227]">
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[42px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Return to onboarding
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              Save &amp; recalculate targets
            </button>
          </div>
        </form>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Appearance & Measurement Units */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-5">
            <h2 className="text-lg font-bold">Appearance &amp; Units</h2>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">Theme mode</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['dark', 'Dark', Moon],
                    ['light', 'Light', Sun],
                    ['system', 'System', Monitor],
                  ] as const
                ).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      onSetTheme(mode);
                      showNotice(`Theme set to ${label} mode.`);
                    }}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      state.theme === mode
                        ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                        : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">Water measurement unit</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['ml', 'Milliliters (ml)'],
                    ['l', 'Litres (L)'],
                    ['fl_oz', 'Fluid oz (fl oz)'],
                  ] as Array<[WaterUnit, string]>
                ).map(([unit, label]) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => {
                      onUpdatePreferences({ waterUnit: unit });
                      showNotice(`Water unit set to ${label}.`);
                    }}
                    className={`min-h-[42px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                      prefs.waterUnit === unit
                        ? 'bg-[#2D9CDB]/15 border-[#2D9CDB] text-[#1D75B8] dark:text-[#7AD3FA]'
                        : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">Weight unit</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['kg', 'Kilograms (kg)'],
                    ['lb', 'Pounds (lb)'],
                  ] as Array<[WeightUnit, string]>
                ).map(([unit, label]) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => {
                      onUpdatePreferences({ weightUnit: unit });
                      showNotice(`Weight unit set to ${label}.`);
                    }}
                    className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-colors ${
                      prefs.weightUnit === unit
                        ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                        : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Notification Settings */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#6F9E3C]" aria-hidden="true" />
                Notifications
              </h2>
              <button
                type="button"
                onClick={() => setTab('reminders')}
                className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline"
              >
                Manage reminders →
              </button>
            </div>

            <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
              <SwitchRow
                label="Allow app notifications"
                description="Master toggle for habit, water, meal, and workout alerts."
                checked={prefs.notificationsEnabled}
                onToggle={() => onUpdatePreferences({ notificationsEnabled: !prefs.notificationsEnabled })}
              />
              <SwitchRow
                label="Quiet hours"
                description="Pause non-urgent alerts while sleeping."
                checked={prefs.quietHoursEnabled}
                onToggle={() => onUpdatePreferences({ quietHoursEnabled: !prefs.quietHoursEnabled })}
              />
            </div>

            {prefs.quietHoursEnabled && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="qh-start" className="block text-xs font-semibold mb-1">Quiet start</label>
                  <input
                    id="qh-start"
                    type="time"
                    value={prefs.quietHoursStart}
                    onChange={(e) => onUpdatePreferences({ quietHoursStart: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="qh-end" className="block text-xs font-semibold mb-1">Quiet end</label>
                  <input
                    id="qh-end"
                    type="time"
                    value={prefs.quietHoursEnd}
                    onChange={(e) => onUpdatePreferences({ quietHoursEnd: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Privacy Settings */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#6F9E3C]" aria-hidden="true" />
              Privacy &amp; Security
            </h2>
            <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
              <SwitchRow
                label="Local-only storage"
                description="Keep Room records and DataStore preferences strictly on device."
                checked={prefs.privacyLocalOnly}
                onToggle={() => onUpdatePreferences({ privacyLocalOnly: !prefs.privacyLocalOnly })}
              />
              <SwitchRow
                label="Hide sensitive biometrics"
                description="Mask age, height, and weight on the profile summary header."
                checked={prefs.privacyHideBiometrics}
                onToggle={() => onUpdatePreferences({ privacyHideBiometrics: !prefs.privacyHideBiometrics })}
              />
              <SwitchRow
                label="App lock on resume"
                description="Require device biometric/PIN unlock when returning to HabitFuel."
                checked={prefs.privacyAppLockEnabled}
                onToggle={() => onUpdatePreferences({ privacyAppLockEnabled: !prefs.privacyAppLockEnabled })}
              />
              <SwitchRow
                label="Anonymous diagnostics"
                description="Share crash metrics to improve reliability (off by default)."
                checked={prefs.privacyShareAnalytics}
                onToggle={() => onUpdatePreferences({ privacyShareAnalytics: !prefs.privacyShareAnalytics })}
              />
            </div>
          </section>

          {/* Export / Import Backup & Destructive Reset */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#2D9CDB]" aria-hidden="true" />
              Backup &amp; Data Management
            </h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] leading-relaxed">
              Export your complete Room/offline snapshot as JSON, restore a previous backup file,
              or reset application data back to defaults.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[44px] px-4 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Export data (JSON)
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold flex items-center justify-center gap-2 hover:border-[#6F9E3C]/50"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Import backup
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleBackupFileSelected}
                className="hidden"
              />
            </div>

            <div className="pt-3 border-t border-[#E8ECE3] dark:border-[#2B3227]">
              <button
                type="button"
                onClick={() => setResetDialogOpen(true)}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#FEE8E5] dark:bg-[#3A201E] text-[#B93927] dark:text-[#F49A8B] text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reset application data
              </button>
            </div>
          </section>
        </div>
      )}

      {/* PERSONALIZE TAB */}
      {tab === 'personalize' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Dashboard Cards */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#6F9E3C]" aria-hidden="true" />
              Dashboard Cards
            </h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
              Choose which cards appear on your Home dashboard. Changes apply immediately.
            </p>
            <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
              {DASHBOARD_CARD_META.map((card) => (
                <SwitchRow
                  key={card.key}
                  label={card.label}
                  description={card.description}
                  checked={prefs.dashboardCards[card.key]}
                  onToggle={() =>
                    onUpdatePreferences({
                      dashboardCards: {
                        ...prefs.dashboardCards,
                        [card.key]: !prefs.dashboardCards[card.key],
                      },
                    })
                  }
                />
              ))}
            </div>
          </section>

          {/* Daily, Water & Nutrition Goals */}
          <form
            onSubmit={handleSaveGoals}
            className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4"
          >
            <h2 className="text-lg font-bold">Daily, Water &amp; Nutrition Goals</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="goal-habits" className="block text-xs font-semibold mb-1">Daily habit goal</label>
                <input
                  id="goal-habits"
                  type="number"
                  min={1}
                  max={25}
                  value={dailyHabitGoal}
                  onChange={(e) => setDailyHabitGoal(Number(e.target.value) || 1)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-water" className="block text-xs font-semibold mb-1">Water goal (ml)</label>
                <input
                  id="goal-water"
                  type="number"
                  min={1000}
                  max={8000}
                  step={50}
                  value={waterGoal}
                  onChange={(e) => setWaterGoal(Number(e.target.value) || 2000)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-calories" className="block text-xs font-semibold mb-1">Calories (kcal)</label>
                <input
                  id="goal-calories"
                  type="number"
                  min={1200}
                  max={6000}
                  step={20}
                  value={calorieGoal}
                  onChange={(e) => setCalorieGoal(Number(e.target.value) || 2000)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-protein" className="block text-xs font-semibold mb-1">Protein (g)</label>
                <input
                  id="goal-protein"
                  type="number"
                  min={40}
                  max={400}
                  value={proteinGoal}
                  onChange={(e) => setProteinGoal(Number(e.target.value) || 100)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-carbs" className="block text-xs font-semibold mb-1">Carbs (g)</label>
                <input
                  id="goal-carbs"
                  type="number"
                  min={30}
                  max={700}
                  value={carbsGoal}
                  onChange={(e) => setCarbsGoal(Number(e.target.value) || 200)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-fats" className="block text-xs font-semibold mb-1">Fats (g)</label>
                <input
                  id="goal-fats"
                  type="number"
                  min={25}
                  max={250}
                  value={fatsGoal}
                  onChange={(e) => setFatsGoal(Number(e.target.value) || 60)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label htmlFor="goal-fiber" className="block text-xs font-semibold mb-1">Fiber (g)</label>
              <input
                id="goal-fiber"
                type="number"
                min={15}
                max={80}
                value={fiberGoal}
                onChange={(e) => setFiberGoal(Number(e.target.value) || 30)}
                className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              Save custom goals
            </button>
          </form>

          {/* Habit Categories */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <h2 className="text-lg font-bold">Habit Categories</h2>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Add category (e.g., Cardio)"
                aria-label="New habit category name"
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            </form>
            {categoryError && (
              <p role="alert" className="text-xs font-semibold text-[#D6503B] dark:text-[#F49A8B]">
                {categoryError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {DEFAULT_HABIT_CATEGORIES.map((cat) => (
                <span
                  key={cat}
                  className="px-3 py-1.5 rounded-xl bg-[#EDF2E7] dark:bg-[#141812] text-xs font-semibold text-[#596054] dark:text-[#C5CDBB]"
                >
                  {cat}
                </span>
              ))}
              {prefs.customHabitCategories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-xs font-semibold text-[#4E7725] dark:text-[#B7E187]"
                >
                  {cat}
                  <button
                    type="button"
                    onClick={() => setPendingDeleteCategory(cat)}
                    aria-label={`Remove category ${cat}`}
                    className="hover:text-[#D6503B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          </section>

          {/* Weekly Start Day & Reminder Schedule */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-5">
            <div className="space-y-2">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#2D9CDB]" aria-hidden="true" />
                Weekly Start Day
              </h2>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                Align calendars and weekly streak rings to your preferred week start.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {(['monday', 'sunday'] as const).map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      onUpdatePreferences({ weekStartDay: day });
                      showNotice(`Week starts on ${day === 'monday' ? 'Monday' : 'Sunday'}.`);
                    }}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold capitalize transition-colors ${
                      prefs.weekStartDay === day
                        ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                        : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594]'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E8ECE3] dark:border-[#2B3227] space-y-2">
              <p className="text-sm font-bold">Reminder Schedules</p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                Customize wake-up, meal, water, workout, and sleep notifications with snooze and exact timing.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTab('reminders')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold"
                >
                  Open reminder schedule
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLoadExampleReminders();
                    showNotice('Example 9-step reminder schedule loaded.');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
                >
                  Load example schedule
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* REMINDERS TAB */}
      {tab === 'reminders' && (
        <RemindersManager
          reminders={state.reminders}
          todayIso={todayIso}
          onAddReminder={onAddReminder}
          onUpdateReminder={onUpdateReminder}
          onToggleReminder={onToggleReminder}
          onDeleteReminder={onDeleteReminder}
          onSnoozeReminder={onSnoozeReminder}
          onDismissReminder={onDismissReminder}
          onLoadExampleSchedule={onLoadExampleReminders}
        />
      )}

      {/* Confirmation Dialog: Reset Application Data */}
      {resetDialogOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          onClick={() => setResetDialogOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEE8E5] dark:bg-[#3A201E] text-[#D6503B] dark:text-[#F49A8B] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="reset-dialog-title" className="text-lg font-bold">
                  Reset all application data?
                </h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-1 leading-relaxed">
                  This clears your custom habits, food diary, water logs, workouts, reminders,
                  and preferences on this device and restores sample defaults.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Export first
              </button>
              <button
                type="button"
                onClick={() => setResetDialogOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  setResetDialogOpen(false);
                  showNotice('Application data reset to sample defaults.');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#D6503B] hover:bg-[#B93927] text-white text-xs font-bold"
              >
                Confirm reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Import Backup */}
      {pendingImport && pendingImport.state && pendingImport.summary && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="import-dialog-title"
          onClick={() => setPendingImport(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-4"
          >
            <h2 id="import-dialog-title" className="text-lg font-bold">
              Restore backup?
            </h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] leading-relaxed">
              Importing replaces your current local data with the backup for{' '}
              <strong>{pendingImport.summary.displayName}</strong>:
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs bg-[#F6F7F2] dark:bg-[#141812] rounded-2xl p-3.5 tabular-nums">
              <span>{pendingImport.summary.habits} habits</span>
              <span>{pendingImport.summary.meals} meals</span>
              <span>{pendingImport.summary.waterLogs} water logs</span>
              <span>{pendingImport.summary.reminders} reminders</span>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportBackup(pendingImport.state!);
                  setPendingImport(null);
                  showNotice('Backup restored successfully.');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-bold transition-colors"
              >
                Restore backup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Remove Custom Habit Category */}
      {pendingDeleteCategory && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="del-cat-title"
          onClick={() => setPendingDeleteCategory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-4"
          >
            <h2 id="del-cat-title" className="text-lg font-bold">
              Remove category?
            </h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
              Delete custom category <strong>{pendingDeleteCategory}</strong>? Existing habits are kept.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteCategory(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdatePreferences({
                    customHabitCategories: prefs.customHabitCategories.filter(
                      (c) => c !== pendingDeleteCategory,
                    ),
                  });
                  showNotice(`Removed "${pendingDeleteCategory}".`);
                  setPendingDeleteCategory(null);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#D6503B] text-white text-xs font-bold"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
