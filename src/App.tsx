import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Crown,
  Droplets,
  Dumbbell,
  Home,
  Leaf,
  Moon,
  Plus,
  ScanLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { AdminSubscriptionView } from './components/AdminSubscriptionView';
import { AiCoachSheet, type AiCoachTab } from './components/AiCoachSheet';
import { ConfettiBurst, type ConfettiEvent } from './components/ConfettiBurst';
import { HabitsView } from './components/HabitsView';
import { HomeDashboard } from './components/HomeDashboard';
import { HydrationView } from './components/HydrationView';
import { InsightsView } from './components/InsightsView';
import type { PendingCameraCapture } from './components/NutritionScannerPanel';
import { NutritionView, type NutritionSubTab } from './components/NutritionView';
import { OnboardingAuthView } from './components/OnboardingAuthView';
import { PremiumPaywallView } from './components/PremiumPaywallView';
import { RemindersProfileView } from './components/RemindersProfileView';
import { WorkoutsView } from './components/WorkoutsView';
import { useAuth } from './contexts/AuthContext';
import { useHabitFuelStore } from './hooks/useHabitFuelStore';
import type { AppSection, UserProfile } from './types/habitfuel';
import { evaluateHabitCelebration, triggerHapticFeedback } from './utils/celebration';
import { toggleHabitCheckInNoDuplicates } from './utils/habitTracker';
import { estimateBurnedCalories } from './utils/mealScannerUtils';
import { resolvePreferences } from './utils/settingsUtils';
import type { SubscriptionRecord } from './utils/subscriptionLogic';

interface NavItem {
  id: AppSection;
  label: string;
  icon: (className: string) => ReactNode;
}

const DESKTOP_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Home', icon: (cls) => <Home className={cls} aria-hidden="true" /> },
  { id: 'habits', label: 'Habits', icon: (cls) => <CheckCircle2 className={cls} aria-hidden="true" /> },
  { id: 'nutrition', label: 'Nutrition', icon: (cls) => <Utensils className={cls} aria-hidden="true" /> },
  { id: 'hydration', label: 'Water', icon: (cls) => <Droplets className={cls} aria-hidden="true" /> },
  { id: 'workouts', label: 'Workouts', icon: (cls) => <Dumbbell className={cls} aria-hidden="true" /> },
  { id: 'insights', label: 'Insights', icon: (cls) => <BarChart3 className={cls} aria-hidden="true" /> },
  { id: 'settings', label: 'Profile', icon: (cls) => <User className={cls} aria-hidden="true" /> },
  { id: 'premium', label: 'Premium', icon: (cls) => <Crown className={cls} aria-hidden="true" /> },
  { id: 'admin', label: 'Admin', icon: (cls) => <ShieldCheck className={cls} aria-hidden="true" /> },
];

export default function App() {
  const store = useHabitFuelStore();
  const auth = useAuth();
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [nutritionSubTab, setNutritionSubTab] = useState<NutritionSubTab>('overview');
  const [pendingCameraCapture, setPendingCameraCapture] = useState<PendingCameraCapture | null>(null);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);
  const [aiCoachTab, setAiCoachTab] = useState<AiCoachTab>('insights');
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [confettiEvent, setConfettiEvent] = useState<ConfettiEvent | null>(null);
  const { state, todayIso } = store;
  const prefs = resolvePreferences(state.preferences);
  const syncedUidRef = useRef<string | null>(null);
  const directCameraInputRef = useRef<HTMLInputElement | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);

  const openAiCoach = useCallback((tab: AiCoachTab) => {
    setAiCoachTab(tab);
    setAiCoachOpen(true);
  }, []);

  const openNutritionSubTab = useCallback((subTab: NutritionSubTab) => {
    setNutritionSubTab(subTab);
    setActiveSection('nutrition');
  }, []);

  // Press Scan Meal Photo -> directly open camera (within user gesture) + switch to Scanner view
  const handleDirectMealCameraScan = useCallback(() => {
    setNutritionSubTab('scanner');
    setActiveSection('nutrition');
    directCameraInputRef.current?.click();
  }, []);

  const handleDirectCameraFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setPendingCameraCapture({
        id: Date.now(),
        dataUrl,
        base64,
        mimeType: file.type || 'image/jpeg',
      });
      setNutritionSubTab('scanner');
      setActiveSection('nutrition');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const dismissConfetti = useCallback(() => setConfettiEvent(null), []);

  const handleToggleHabitWithCelebration = useCallback(
    (habitId: string, dateIso: string = todayIso) => {
      const nextLogs = toggleHabitCheckInNoDuplicates(state.habitLogs, habitId, dateIso);
      const evaluation = evaluateHabitCelebration({
        habits: state.habits,
        prevLogs: state.habitLogs,
        nextLogs,
        toggledHabitId: habitId,
        dateIso,
        todayIso,
      });

      store.toggleHabit(habitId, dateIso);

      if (evaluation.shouldCelebrate && evaluation.kind && evaluation.title && evaluation.subtitle) {
        triggerHapticFeedback(
          evaluation.kind === 'daily_complete' ? 'daily_complete' : 'milestone',
        );
        setConfettiEvent({
          id: Date.now(),
          kind: evaluation.kind,
          title: evaluation.title,
          subtitle: evaluation.subtitle,
        });
      } else {
        const wasDone = (state.habitLogs[dateIso] ?? []).includes(habitId);
        if (!wasDone) {
          triggerHapticFeedback('habit');
        }
      }
    },
    [state.habitLogs, state.habits, store, todayIso],
  );

  const handleAddWaterWithHaptics = useCallback(
    (amountMl: number, label: string) => {
      store.addWater(amountMl, label);
      triggerHapticFeedback('water');
    },
    [store],
  );

  const refreshSubscriptionState = async (uid: string) => {
    try {
      const [sub, adminFlag] = await Promise.all([
        auth.loadSubscription(uid),
        auth.checkIsAdmin(uid),
      ]);
      setSubscription(sub);
      setIsVerifiedAdmin(adminFlag);
    } catch {
      setSubscription(null);
      setIsVerifiedAdmin(false);
    }
  };

  // Hydrate display name, email, photo, and saved targets once when a Google user signs in
  useEffect(() => {
    const gUser = auth.googleUser;
    if (!auth.authReady || !gUser) {
      syncedUidRef.current = null;
      setSubscription(null);
      setIsVerifiedAdmin(false);
      return;
    }
    if (syncedUidRef.current === gUser.uid) return;
    syncedUidRef.current = gUser.uid;

    let cancelled = false;
    void (async () => {
      try {
        const [remote, sub, adminFlag] = await Promise.all([
          auth.loadUserAccount(gUser.uid),
          auth.loadSubscription(gUser.uid).catch(() => null),
          auth.checkIsAdmin(gUser.uid),
        ]);
        if (cancelled) return;
        setSubscription(sub);
        setIsVerifiedAdmin(adminFlag);
        const patch: Partial<UserProfile> = {
          displayName: remote?.displayName || gUser.displayName || state.user.displayName,
          email: remote?.email || gUser.email || state.user.email,
          avatarDataUrl: remote?.photoURL || gUser.photoURL || state.user.avatarDataUrl,
        };
        if (remote) {
          patch.fitnessGoal = remote.fitnessGoal;
          patch.weightKg = remote.weightKg;
          patch.heightCm = remote.heightCm;
          patch.age = remote.age;
          patch.waterTargetMl = remote.waterTargetMl;
          patch.dailyCalorieTarget = remote.dailyCalorieTarget;
        }
        store.updateUserProfile(patch, false);
        if (!remote) {
          await auth.syncUserProfile({ ...state.user, ...patch });
        }
      } catch (err) {
        console.error('Failed to sync Google profile:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [auth.authReady, auth.googleUser?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleProfileSaveWithSync = (updates: Partial<UserProfile>, recalc = true) => {
    store.updateUserProfile(updates, recalc);
    if (auth.googleUser) {
      void auth.syncUserProfile({ ...state.user, ...updates }).catch((err) => {
        console.error('Profile sync failed:', err);
      });
    }
  };

  if (!state.onboardingCompleted) {
    return (
      <OnboardingAuthView
        initialUser={state.user}
        authLoading={auth.authLoading}
        authError={auth.authError}
        onGoogleSignIn={auth.signInWithGoogle}
        onComplete={(updates) => {
          store.completeOnboarding(updates);
          if (auth.googleUser) {
            void auth.syncUserProfile({ ...state.user, ...updates }).catch((err) => {
              console.error('Onboarding profile sync failed:', err);
            });
          }
        }}
      />
    );
  }

  const toggleTheme = () => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isCurrentlyDark = state.theme === 'dark' || (state.theme === 'system' && prefersDark);
    store.setTheme(isCurrentlyDark ? 'light' : 'dark');
  };

  const sectionTitle =
    DESKTOP_NAV.find((item) => item.id === activeSection)?.label ?? 'HabitFuel';

  return (
    <div className="min-h-screen bg-[#F6F7F2] dark:bg-[#111410] text-[#181A17] dark:text-[#F3F6EE] flex">
      <ConfettiBurst event={confettiEvent} onDismiss={dismissConfetti} />

      {/* Hidden direct-capture file input so any "Scan Meal Photo" tap triggers camera synchronously */}
      <input
        ref={directCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleDirectCameraFileChange}
        aria-label="Direct camera meal photo capture"
        className="hidden"
      />

      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white dark:bg-[#171B15] border-r border-[#E8ECE3] dark:border-[#2B3227] p-5 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 px-2 pb-6">
          <span className="w-9 h-9 rounded-2xl bg-[#6F9E3C] text-white flex items-center justify-center shrink-0 shadow-[0_8px_18px_rgba(111,158,60,0.32)]">
            <Leaf className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#181A17] dark:text-[#F3F6EE]">
            HabitFuel
          </span>
        </div>

        <nav className="flex-1 space-y-1" aria-label="Primary navigation">
          {DESKTOP_NAV.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] font-semibold'
                    : 'text-[#596054] dark:text-[#9CA594] hover:bg-[#F6F7F2] dark:hover:bg-[#1F251C]'
                }`}
              >
                {item.icon('w-[18px] h-[18px] shrink-0')}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-[#E8ECE3] dark:border-[#2B3227] space-y-2">
          <button
            type="button"
            onClick={() => setQuickSheetOpen(true)}
            aria-label="Open quick log menu"
            className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white flex items-center justify-center gap-2 text-xs font-bold shadow-[0_8px_18px_rgba(111,158,60,0.28)] transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Quick Log</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full min-h-[42px] px-3.5 rounded-2xl flex items-center gap-3 text-xs font-semibold text-[#596054] dark:text-[#9CA594] hover:bg-[#F6F7F2] dark:hover:bg-[#1F251C] transition-colors"
          >
            {state.theme === 'dark' ? (
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{state.theme === 'dark' ? 'Switch to light' : 'Switch to dark'}</span>
          </button>
          {auth.googleUser ? (
            <div className="px-2 pt-1 flex items-center gap-2.5">
              {auth.googleUser.photoURL ? (
                <img
                  src={auth.googleUser.photoURL}
                  alt={auth.googleUser.displayName ?? 'Google user'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#DCE2D4] dark:border-[#2B3227]"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-[#6F9E3C] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {(auth.googleUser.displayName ?? auth.googleUser.email ?? 'G')[0].toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">
                  {auth.googleUser.displayName ?? state.user.displayName}
                </p>
                <p className="text-[10px] text-[#787E73] dark:text-[#9CA594] truncate">
                  {auth.googleUser.email}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void auth.signInWithGoogle()}
              disabled={auth.authLoading}
              className="w-full min-h-[40px] px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-xs font-semibold text-[#181A17] dark:text-[#F3F6EE] hover:bg-[#EDF5E3] dark:hover:bg-[#233018] flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>{auth.authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top App Bar (56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#F6F7F2]/92 dark:bg-[#111410]/92 backdrop-blur-md border-b border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#6F9E3C] text-white flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold truncate">{sectionTitle}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setQuickSheetOpen(true)}
              aria-label="Open quick log menu"
              className="w-9 h-9 rounded-full bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] flex items-center justify-center"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#596054] dark:text-[#9CA594] hover:bg-[#E8ECE3] dark:hover:bg-[#1F251C]"
            >
              {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('insights')}
              aria-label="Open insights and analytics"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#596054] dark:text-[#9CA594] hover:bg-[#E8ECE3] dark:hover:bg-[#1F251C]"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-12">
          {store.errorBanner && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-xl bg-[#FEE2E2] dark:bg-[#3A1E24] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-medium flex items-center justify-between gap-3"
            >
              <span>{store.errorBanner}</span>
              <button
                type="button"
                onClick={store.dismissError}
                aria-label="Dismiss error message"
                className="p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {store.isHydrating ? (
            <div className="space-y-4">
              <div className="h-40 rounded-3xl hf-skeleton" />
              <div className="h-64 rounded-3xl hf-skeleton" />
            </div>
          ) : activeSection === 'dashboard' ? (
            <HomeDashboard
              state={state}
              todayIso={todayIso}
              onNavigate={setActiveSection}
              onOpenNutritionTab={openNutritionSubTab}
              onDirectScan={handleDirectMealCameraScan}
              onOpenAiCoach={openAiCoach}
              onToggleHabit={(id) => handleToggleHabitWithCelebration(id, todayIso)}
              onDeleteHabit={store.deleteHabit}
              onAddWater={handleAddWaterWithHaptics}
            />
          ) : activeSection === 'habits' ? (
            <HabitsView
              habits={state.habits}
              habitLogs={state.habitLogs}
              todayIso={todayIso}
              onToggleHabit={handleToggleHabitWithCelebration}
              onAddHabit={store.addHabit}
              onUpdateHabit={store.updateHabit}
              onDeleteHabit={store.deleteHabit}
            />
          ) : activeSection === 'nutrition' ? (
            <NutritionView
              user={state.user}
              todayIso={todayIso}
              meals={state.meals}
              favoriteFoods={state.favoriteFoods ?? []}
              mealPlans={state.mealPlans}
              burnedCalories={estimateBurnedCalories(
                state.workouts,
                state.completedWorkoutDates,
                todayIso,
                state.user.weightKg,
              )}
              initialSubTab={nutritionSubTab}
              pendingCameraCapture={pendingCameraCapture}
              onAddMeal={store.addMeal}
              onUpdateMeal={store.updateMeal}
              onDeleteMeal={store.deleteMeal}
              onAddFavoriteFood={store.addFavoriteFood}
              onDeleteFavoriteFood={store.deleteFavoriteFood}
              onAddMealPlan={store.addMealPlan}
              onDeleteMealPlan={store.deleteMealPlan}
              onUpdateUserProfile={store.updateUserProfile}
              onOpenAiCoach={openAiCoach}
            />
          ) : activeSection === 'hydration' ? (
            <HydrationView
              todayIso={todayIso}
              targetMl={state.user.waterTargetMl}
              waterLogs={state.waterLogs}
              reminders={state.reminders}
              onAddWater={handleAddWaterWithHaptics}
              onDeleteWaterLog={store.deleteWaterLog}
              onUpdateTargetMl={(waterTargetMl) => store.updateUserProfile({ waterTargetMl }, false)}
              onAddReminder={store.addReminder}
              onToggleReminder={store.toggleReminder}
              onDeleteReminder={store.deleteReminder}
            />
          ) : activeSection === 'workouts' ? (
            <WorkoutsView
              workouts={state.workouts}
              units={state.units}
              weightUnit={prefs.weightUnit}
              onUpdateExercise={store.updateExerciseProgress}
              onCompleteWorkout={store.completeWorkout}
              onResetWorkout={store.resetWorkoutSets}
            />
          ) : activeSection === 'insights' ? (
            <InsightsView state={state} todayIso={todayIso} />
          ) : activeSection === 'premium' ? (
            <PremiumPaywallView
              subscription={subscription}
              isGoogleSignedIn={Boolean(auth.googleUser)}
              onRestorePurchases={async () => {
                if (auth.googleUser) {
                  await refreshSubscriptionState(auth.googleUser.uid);
                }
              }}
              onOpenGoogleSignIn={auth.signInWithGoogle}
              onClose={() => setActiveSection('dashboard')}
            />
          ) : activeSection === 'admin' ? (
            <AdminSubscriptionView
              isVerifiedAdmin={isVerifiedAdmin}
              totalUsers={auth.googleUser ? 1 : 0}
              subscriptionRecords={subscription ? [subscription] : []}
            />
          ) : (
            <RemindersProfileView
              state={state}
              todayIso={todayIso}
              googleAccount={
                auth.googleUser
                  ? {
                      displayName: auth.googleUser.displayName,
                      email: auth.googleUser.email,
                      photoURL: auth.googleUser.photoURL,
                    }
                  : null
              }
              subscription={subscription}
              onOpenPremium={() => setActiveSection('premium')}
              onRestorePurchases={async () => {
                if (auth.googleUser) {
                  await refreshSubscriptionState(auth.googleUser.uid);
                }
              }}
              authLoading={auth.authLoading}
              authError={auth.authError}
              onGoogleSignIn={auth.signInWithGoogle}
              onGoogleSignOut={auth.signOutGoogle}
              onAddReminder={store.addReminder}
              onUpdateReminder={store.updateReminder}
              onToggleReminder={store.toggleReminder}
              onDeleteReminder={store.deleteReminder}
              onSnoozeReminder={store.snoozeReminder}
              onDismissReminder={store.dismissReminder}
              onLoadExampleReminders={store.loadExampleReminders}
              onUpdateProfile={handleProfileSaveWithSync}
              onSetTheme={store.setTheme}
              onUpdatePreferences={store.updatePreferences}
              onImportBackup={store.importBackupState}
              onResetDemo={store.resetDemoData}
              onSignOut={() => {
                if (auth.googleUser) void auth.signOutGoogle();
                store.signOut();
              }}
            />
          )}
        </main>
      </div>

      {/* Quick Log Modal / Bottom Sheet */}
      {quickSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick log action sheet"
          onClick={() => setQuickSheetOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-[#DCE2D4] dark:bg-[#2B3227] mx-auto mb-2 sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Quick Log</h2>
              <button
                type="button"
                onClick={() => setQuickSheetOpen(false)}
                aria-label="Close quick log"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#262E22]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                handleAddWaterWithHaptics(250, 'Quick glass');
                setQuickSheetOpen(false);
              }}
              className="w-full min-h-[48px] px-4 rounded-full bg-[#2D9CDB] hover:bg-[#1D75B8] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Droplets className="w-4 h-4" aria-hidden="true" />
              +250 ml Water
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('nutrition');
                setQuickSheetOpen(false);
              }}
              className="w-full min-h-[48px] px-4 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Utensils className="w-4 h-4" aria-hidden="true" />
              Log Meal
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickSheetOpen(false);
                handleDirectMealCameraScan();
              }}
              className="w-full min-h-[48px] px-4 rounded-full bg-[#181A17] hover:bg-[#2A2E28] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <ScanLine className="w-4 h-4" aria-hidden="true" />
              Scan Meal Photo
            </button>
            <button
              type="button"
              onClick={() => {
                openAiCoach('ask');
                setQuickSheetOpen(false);
              }}
              className="w-full min-h-[48px] px-4 rounded-full bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2D3D20] text-[#4E7725] dark:text-[#B7E187] text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Ask AI Coach
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('workouts');
                setQuickSheetOpen(false);
              }}
              className="w-full min-h-[48px] px-4 rounded-full bg-[#F6F7F2] hover:bg-[#E8ECE3] dark:bg-[#232920] dark:hover:bg-[#2D3429] text-[#181A17] dark:text-[#F3F6EE] text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Dumbbell className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
              Workouts &amp; Rest Timer
            </button>
          </div>
        </div>
      )}

      <AiCoachSheet
        open={aiCoachOpen}
        initialTab={aiCoachTab}
        state={state}
        todayIso={todayIso}
        onClose={() => setAiCoachOpen(false)}
        onAddMeal={(entry) => {
          store.addMeal(entry);
          triggerHapticFeedback('habit');
        }}
      />

      {/* Floating Capsule Mobile Bottom Navigation Bar matching IMG_6499: Home, Schedule, Dark Center Scan, Habits, Profile */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 h-16 px-2 rounded-full bg-white/95 dark:bg-[#1C2119]/95 backdrop-blur-lg border border-[#E8ECE3] dark:border-[#2B3227] shadow-[0_14px_34px_rgba(24,28,20,0.14)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.55)] grid grid-cols-5 items-center pb-safe"
      >
        <button
          type="button"
          onClick={() => setActiveSection('dashboard')}
          aria-label="Home"
          className={`h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeSection === 'dashboard'
              ? 'text-[#6F9E3C] dark:text-[#93C552] font-semibold'
              : 'text-[#8B9186] dark:text-[#9CA594]'
          }`}
        >
          <Home className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] tracking-tight leading-none">Home</span>
        </button>

        <button
          type="button"
          onClick={() => openNutritionSubTab('schedule')}
          aria-label="Meal Schedule"
          className={`h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeSection === 'nutrition' && nutritionSubTab !== 'scanner'
              ? 'text-[#6F9E3C] dark:text-[#93C552] font-semibold'
              : 'text-[#8B9186] dark:text-[#9CA594]'
          }`}
        >
          <CalendarDays className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] tracking-tight leading-none">Schedule</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleDirectMealCameraScan}
            aria-label="Scan Meal Photo"
            className="w-12 h-12 rounded-full bg-[#181A17] dark:bg-[#6F9E3C] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(24,28,20,0.28)] active:scale-95 transition-transform"
          >
            <ScanLine className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('habits')}
          aria-label="Habits"
          className={`h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeSection === 'habits'
              ? 'text-[#6F9E3C] dark:text-[#93C552] font-semibold'
              : 'text-[#8B9186] dark:text-[#9CA594]'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] tracking-tight leading-none">Habits</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('settings')}
          aria-label="Profile"
          className={`h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeSection === 'settings'
              ? 'text-[#6F9E3C] dark:text-[#93C552] font-semibold'
              : 'text-[#8B9186] dark:text-[#9CA594]'
          }`}
        >
          <Settings className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] tracking-tight leading-none">Profile</span>
        </button>
      </nav>
    </div>
  );
}
