import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Leaf, ShieldCheck } from 'lucide-react';
import type {
  ActivityLevel,
  BiologicalSex,
  DietaryPreference,
  FitnessGoal,
  UserProfile,
} from '../types/habitfuel';
import { calculateDailyTargets } from '../utils/fitnessMath';
import { MEAL_MEDIA } from '../utils/mealMedia';
import {
  COMMON_ALLERGENS,
  DIETARY_PREFERENCE_OPTIONS,
  FITNESS_GOAL_OPTIONS,
  parseCustomAllergyList,
} from '../utils/nutritionMath';
import { formatWeightInputValue, parseWeightInputToKg } from '../utils/weightInput';
import { GoogleSignInButton } from './GoogleSignInButton';

interface OnboardingAuthViewProps {
  initialUser: UserProfile;
  authLoading?: boolean;
  authError?: string | null;
  onGoogleSignIn: () => Promise<{ displayName?: string | null; email?: string | null; photoURL?: string | null } | null>;
  onComplete: (profileUpdates: Partial<UserProfile>) => void;
}

export function OnboardingAuthView({
  initialUser,
  authLoading = false,
  authError = null,
  onGoogleSignIn,
  onComplete,
}: OnboardingAuthViewProps) {
  const [step, setStep] = useState<'auth' | 'goals'>('auth');
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [displayName, setDisplayName] = useState(initialUser.displayName);
  const [email, setEmail] = useState(initialUser.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [goal, setGoal] = useState<FitnessGoal>(initialUser.fitnessGoal);
  const [sex, setSex] = useState<BiologicalSex>(initialUser.sex);
  const [ageInput, setAgeInput] = useState(String(initialUser.age));
  const [heightInput, setHeightInput] = useState(String(initialUser.heightCm));
  const [weightInput, setWeightInput] = useState(formatWeightInputValue(initialUser.weightKg, 'kg'));
  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>(initialUser.avatarDataUrl);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(initialUser.activityLevel);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(
    initialUser.dietaryPreference ?? 'balanced',
  );
  const [allergies, setAllergies] = useState<string[]>(initialUser.allergies ?? []);
  const [customAllergies, setCustomAllergies] = useState('');

  const parsedAge = Number(ageInput);
  const age = Number.isFinite(parsedAge) && parsedAge >= 13 && parsedAge <= 110 ? Math.round(parsedAge) : initialUser.age;
  const parsedHeight = Number(heightInput);
  const heightCm = Number.isFinite(parsedHeight) && parsedHeight >= 110 && parsedHeight <= 240 ? Math.round(parsedHeight) : initialUser.heightCm;
  const weightKg = parseWeightInputToKg(weightInput, 'kg', { minKg: 30, maxKg: 300 }) ?? initialUser.weightKg;

  const previewTargets = calculateDailyTargets({
    weightKg,
    heightCm,
    age,
    sex,
    activityLevel,
    goal,
  });

  const handleGoogleContinue = async () => {
    setError(null);
    const user = await onGoogleSignIn();
    if (!user) return;
    if (user.displayName) setDisplayName(user.displayName);
    if (user.email) setEmail(user.email);
    if (user.photoURL) setAvatarUrl(user.photoURL);
    setStep('goals');
  };

  const handleAuthSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (authMode === 'signup' && !displayName.trim()) {
      setError('Please enter your name to personalize your routine.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError(null);
    setStep('goals');
  };

  const handleFinish = () => {
    const mergedAllergies = Array.from(
      new Set([...allergies, ...parseCustomAllergyList(customAllergies)]),
    );
    onComplete({
      displayName: displayName.trim() || 'Alex Carter',
      email: email.trim() || 'alex@habitfuel.app',
      avatarDataUrl: avatarUrl,
      fitnessGoal: goal,
      sex,
      age,
      heightCm,
      weightKg,
      activityLevel,
      dietaryPreference,
      allergies: mergedAllergies,
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F2] dark:bg-[#111410] text-[#181A17] dark:text-[#F3F6EE] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-2 rounded-[32px] overflow-hidden bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] shadow-[0_24px_64px_rgba(24,26,23,0.10)]">
        {/* Left Deep Forest Botanical Column */}
        <div className="relative min-h-[340px] lg:min-h-[620px] flex flex-col justify-between p-7 sm:p-9 bg-gradient-to-br from-[#23381D] via-[#182414] to-[#111410] text-white overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#6F9E3C]/20"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-[#93C552]/15"
          />

          <div className="relative z-10 flex items-center gap-2.5 text-white">
            <span className="w-10 h-10 rounded-2xl bg-[#6F9E3C] text-white flex items-center justify-center shadow-lg">
              <Leaf className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">HabitFuel</span>
          </div>

          {/* Overlapping Editorial Meal Photo Showcase */}
          <div className="relative z-10 my-8 flex items-center justify-center gap-0">
            <div className="w-28 h-40 sm:w-32 sm:h-48 rounded-full overflow-hidden border-4 border-white/25 shadow-lg -mr-6 -rotate-3 shrink-0 bg-[#1B2418]">
              <img
                src={MEAL_MEDIA.oats}
                alt="Protein berry oatmeal bowl"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-36 h-48 sm:w-44 sm:h-60 rounded-full overflow-hidden border-4 border-[#93C552]/75 shadow-2xl z-10 shrink-0 bg-[#1B2418]">
              <img
                src={MEAL_MEDIA.salad}
                alt="Fresh grilled chicken and avocado salad"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-28 h-40 sm:w-32 sm:h-48 rounded-full overflow-hidden border-4 border-white/25 shadow-lg -ml-6 rotate-3 shrink-0 bg-[#1B2418]">
              <img
                src={MEAL_MEDIA.teriyaki}
                alt="Chicken teriyaki rice meal prep bowl"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="relative z-10 space-y-3 text-white">
            <h1 className="text-3xl sm:text-[38px] font-bold leading-[1.12] tracking-tight">
              Healthy Habits Start With Planning
            </h1>
            <p className="text-sm sm:text-base text-[#C5CDBB] max-w-md leading-relaxed">
              Plan your meals, track daily hydration, log strength workouts, and keep consistent
              streaks every single day.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#B7E187]">
              <span>Daily habits</span>
              <span aria-hidden="true">·</span>
              <span>Nutrition &amp; gym fuel</span>
              <span aria-hidden="true">·</span>
              <span>Hydration tracking</span>
            </div>
          </div>
        </div>

        {/* Right Interactive Form Column */}
        <div className="p-6 sm:p-10 flex flex-col justify-center">
          {step === 'auth' ? (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight">
                  {authMode === 'signup' ? 'Get started with HabitFuel' : 'Welcome back'}
                </h2>
                <p className="text-sm text-[#787E73] dark:text-[#9CA594]">
                  Sign in with Google to sync your profile, or explore offline on this device.
                </p>
              </div>

              <div className="space-y-2.5">
                <GoogleSignInButton
                  onClick={() => void handleGoogleContinue()}
                  loading={authLoading}
                  label="Continue with Google"
                />
                {authError && (
                  <p role="alert" className="text-xs font-medium text-[#D6503B]">
                    {authError}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#787E73] dark:text-[#9CA594]">
                <span className="h-px flex-1 bg-[#E8ECE3] dark:bg-[#2B3227]" />
                <span>or use local profile</span>
                <span className="h-px flex-1 bg-[#E8ECE3] dark:bg-[#2B3227]" />
              </div>

              <div className="inline-flex p-1 rounded-full bg-[#EDF2E7] dark:bg-[#141812]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setError(null);
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
                    authMode === 'signup'
                      ? 'bg-[#6F9E3C] text-white shadow-sm'
                      : 'text-[#787E73] dark:text-[#9CA594]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setError(null);
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
                    authMode === 'signin'
                      ? 'bg-[#6F9E3C] text-white shadow-sm'
                      : 'text-[#787E73] dark:text-[#9CA594]'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="onboard-name" className="block text-xs font-semibold mb-1.5">
                      Full name
                    </label>
                    <input
                      id="onboard-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Carter"
                      className="w-full h-12 px-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="onboard-email" className="block text-xs font-semibold mb-1.5">
                    Email address
                  </label>
                  <input
                    id="onboard-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-12 px-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
                  />
                </div>

                <div>
                  <label htmlFor="onboard-pass" className="block text-xs font-semibold mb-1.5">
                    Password
                  </label>
                  <input
                    id="onboard-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-12 px-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-[#D6503B]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full h-12 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-md"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="pt-2 border-t border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-[#787E73] dark:text-[#9CA594]">
                  <ShieldCheck className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
                  <span>Offline demo mode ready</span>
                </div>
                <button
                  type="button"
                  onClick={() => onComplete({})}
                  className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  Skip &amp; explore app
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight">Personalize your targets</h2>
                <p className="text-sm text-[#787E73] dark:text-[#9CA594]">
                  Calculated live using Mifflin-St Jeor and balanced macro guidelines.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                {FITNESS_GOAL_OPTIONS.map((opt) => {
                  const selected = goal === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGoal(opt.value)}
                      className={`text-left p-3.5 rounded-2xl border transition-colors ${
                        selected
                          ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C]'
                          : 'bg-[#F6F7F2] dark:bg-[#141812] border-[#DCE2D4] dark:border-[#2B3227] hover:bg-[#EDF2E7] dark:hover:bg-[#232920]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{opt.title}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#6F9E3C] dark:text-[#93C552]" aria-hidden="true" />}
                      </div>
                      <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] mt-0.5">{opt.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="goal-age" className="block text-xs font-medium mb-1">Age</label>
                  <input
                    id="goal-age"
                    type="text"
                    inputMode="numeric"
                    value={ageInput}
                    onChange={(e) => setAgeInput(e.target.value)}
                    onBlur={() => setAgeInput(String(age))}
                    className="w-full h-11 px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="goal-height" className="block text-xs font-medium mb-1">Height (cm)</label>
                  <input
                    id="goal-height"
                    type="text"
                    inputMode="numeric"
                    value={heightInput}
                    onChange={(e) => setHeightInput(e.target.value)}
                    onBlur={() => setHeightInput(String(heightCm))}
                    className="w-full h-11 px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="goal-weight" className="block text-xs font-medium mb-1">Weight (kg)</label>
                  <input
                    id="goal-weight"
                    type="text"
                    inputMode="decimal"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    onBlur={() => {
                      const parsed = parseWeightInputToKg(weightInput, 'kg', { minKg: 30, maxKg: 300 });
                      if (parsed !== null) setWeightInput(formatWeightInputValue(parsed, 'kg'));
                    }}
                    className="w-full h-11 px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="goal-sex" className="block text-xs font-medium mb-1">Sex</label>
                  <select
                    id="goal-sex"
                    value={sex}
                    onChange={(e) => setSex(e.target.value as BiologicalSex)}
                    className="w-full h-11 px-2.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-activity" className="block text-xs font-medium mb-1">
                    Weekly activity level
                  </label>
                  <select
                    id="goal-activity"
                    value={activityLevel}
                    onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                    className="w-full h-11 px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                  >
                    <option value="light">Light — 1–2 workouts/week</option>
                    <option value="moderate">Moderate — 3–4 workouts/week</option>
                    <option value="active">Active — 5–6 workouts/week</option>
                    <option value="athlete">Athlete — daily intense training</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="goal-diet" className="block text-xs font-medium mb-1">
                    Dietary preference
                  </label>
                  <select
                    id="goal-diet"
                    value={dietaryPreference}
                    onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                    className="w-full h-11 px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                  >
                    {DIETARY_PREFERENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium">Food allergies &amp; exclusions (optional)</p>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_ALLERGENS.map((allergen) => {
                    const active = allergies.includes(allergen);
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
                        className={`px-3 py-1 rounded-full border text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-[#E6A23C]/15 border-[#E6A23C] text-[#9A5B0A] dark:text-[#F0BA65]'
                            : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]'
                        }`}
                      >
                        {allergen}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={customAllergies}
                  onChange={(e) => setCustomAllergies(e.target.value)}
                  placeholder="Other exclusions (comma separated)"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs"
                />
              </div>

              <div className="p-4 rounded-2xl bg-[#EDF5E3] dark:bg-[#1B2418] border border-[#CDE4A8] dark:border-[#2B3227] grid grid-cols-4 gap-2 text-center">
                <div>
                  <p className="text-[11px] text-[#4E7725] dark:text-[#B7E187]">Calories</p>
                  <p className="text-sm font-bold tabular-nums">{previewTargets.dailyCalorieTarget}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#4E7725] dark:text-[#B7E187]">Protein</p>
                  <p className="text-sm font-bold tabular-nums">{previewTargets.proteinTargetG} g</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#4E7725] dark:text-[#B7E187]">Fiber</p>
                  <p className="text-sm font-bold tabular-nums">{previewTargets.fiberTargetG} g</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#4E7725] dark:text-[#B7E187]">Water</p>
                  <p className="text-sm font-bold tabular-nums">{previewTargets.waterTargetMl} ml</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('auth')}
                  className="h-12 px-5 rounded-full border border-[#DCE2D4] dark:border-[#2B3227] text-sm font-semibold hover:bg-[#F6F7F2] dark:hover:bg-[#232920] transition-colors"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="flex-1 h-12 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-md"
                >
                  Launch HabitFuel
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
