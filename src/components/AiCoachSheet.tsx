import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ChefHat,
  Flame,
  Loader2,
  Plus,
  Send,
  ShoppingBasket,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { HabitFuelState, MealEntry } from '../types/habitfuel';
import { calculateMacroTotals } from '../utils/fitnessMath';
import { MEAL_MEDIA } from '../utils/mealMedia';
import {
  buildInitialMarketList,
  CURATED_RECIPES,
  estimateBurnedCalories,
  type MarketItem,
} from '../utils/mealScannerUtils';

export type AiCoachTab = 'insights' | 'ask' | 'recipes' | 'market';

interface AiCoachSheetProps {
  open: boolean;
  initialTab: AiCoachTab;
  state: HabitFuelState;
  todayIso: string;
  onClose: () => void;
  onAddMeal: (entry: Omit<MealEntry, 'id' | 'dateIso' | 'loggedAt'>) => void;
}

interface SummaryInsightPayload {
  headline: string;
  focusBadge: string;
  summary: string;
  recommendations: string[];
}

const MARKET_STORAGE_KEY = 'habitfuel_market_list_v1';

export function AiCoachSheet({
  open,
  initialTab,
  state,
  todayIso,
  onClose,
  onAddMeal,
}: AiCoachSheetProps) {
  const [tab, setTab] = useState<AiCoachTab>(initialTab);
  const [insightData, setInsightData] = useState<SummaryInsightPayload | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [marketItems, setMarketItems] = useState<MarketItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(MARKET_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as MarketItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fall through
    }
    return buildInitialMarketList(state.mealPlans);
  });
  const [newItemName, setNewItemName] = useState('');
  const [recipeToast, setRecipeToast] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setRecipeToast(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MARKET_STORAGE_KEY, JSON.stringify(marketItems));
    } catch {
      // ignore quota errors
    }
  }, [marketItems]);

  if (!open) return null;

  const todayMeals = state.meals.filter((m) => m.dateIso === todayIso);
  const macros = calculateMacroTotals(todayMeals);
  const burnedKcal = estimateBurnedCalories(
    state.workouts,
    state.completedWorkoutDates,
    todayIso,
    state.user.weightKg,
  );
  const todayWaterMl = state.waterLogs
    .filter((w) => w.dateIso === todayIso)
    .reduce((sum, w) => sum + w.amountMl, 0);
  const completedHabits = (state.habitLogs[todayIso] ?? []).length;

  const generateInsights = async () => {
    setInsightLoading(true);
    setInsightError(null);
    try {
      const resp = await fetch('/api/ai/summary-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userGoal: state.user.fitnessGoal,
          caloriesConsumed: macros.calories,
          caloriesBurned: burnedKcal,
          calorieTarget: state.user.dailyCalorieTarget,
          proteinG: macros.proteinG,
          proteinTargetG: state.user.proteinTargetG,
          carbsG: macros.carbsG,
          carbsTargetG: state.user.carbsTargetG,
          fatsG: macros.fatsG,
          fatsTargetG: state.user.fatsTargetG,
          waterMl: todayWaterMl,
          waterTargetMl: state.user.waterTargetMl,
          completedHabits,
          totalHabits: state.habits.length,
          mealsCount: todayMeals.length,
        }),
      });
      const data = (await resp.json()) as SummaryInsightPayload & { error?: string };
      if (!resp.ok) {
        setInsightError(data.error || 'Could not generate AI insights.');
        return;
      }
      setInsightData(data);
    } catch {
      setInsightError('Network error while generating AI Summary Insights.');
    } finally {
      setInsightLoading(false);
    }
  };

  const handleAskSubmit = async (e?: FormEvent, presetQuestion?: string) => {
    e?.preventDefault();
    const q = (presetQuestion ?? question).trim();
    if (!q) return;
    if (presetQuestion) setQuestion(presetQuestion);
    setAskLoading(true);
    setAskError(null);
    try {
      const resp = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          context: {
            goal: state.user.fitnessGoal,
            dietaryPreference: state.user.dietaryPreference,
            allergies: state.user.allergies,
            caloriesRemaining: Math.max(0, state.user.dailyCalorieTarget - macros.calories),
            proteinRemainingG: Math.max(0, Math.round(state.user.proteinTargetG - macros.proteinG)),
            waterRemainingMl: Math.max(0, state.user.waterTargetMl - todayWaterMl),
          },
        }),
      });
      const data = (await resp.json()) as { answer?: string; error?: string };
      if (!resp.ok) {
        setAskError(data.error || 'Ask AI could not respond.');
        return;
      }
      setAskAnswer(data.answer || '');
    } catch {
      setAskError('Network error while contacting Ask AI.');
    } finally {
      setAskLoading(false);
    }
  };

  const handleAddMarketItem = (e: FormEvent) => {
    e.preventDefault();
    const clean = newItemName.trim();
    if (!clean) return;
    setMarketItems((prev) => [
      {
        id: `mkt_custom_${Date.now()}`,
        name: clean,
        category: 'Produce',
        sourceLabel: 'Custom item',
        checked: false,
      },
      ...prev,
    ]);
    setNewItemName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="HabitFuel AI Coach & Kitchen Hub"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-5 sm:p-6 space-y-5 shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#6F9E3C] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-bold">HabitFuel Smart Hub</h2>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                AI Summary Insights, Ask AI Coach, Recipes, and Market List
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close smart hub"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#262E22]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F6F7F2] dark:bg-[#111410] overflow-x-auto">
          {(
            [
              ['insights', 'AI Insights'],
              ['ask', 'Ask AI'],
              ['recipes', 'Recipes'],
              ['market', 'Market List'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-[#6F9E3C] text-white shadow-sm'
                  : 'text-[#596054] dark:text-[#9CA594] hover:text-[#181A17] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: AI SUMMARY INSIGHTS */}
        {tab === 'insights' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812]">
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Eaten Today</p>
                <p className="text-xl font-bold tabular-nums mt-0.5">{macros.calories} kcal</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812]">
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#E6A23C]" aria-hidden="true" />
                  Burned Today
                </p>
                <p className="text-xl font-bold tabular-nums mt-0.5">{burnedKcal} kcal</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812]">
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Net Remaining</p>
                <p className="text-xl font-bold tabular-nums mt-0.5 text-[#6F9E3C] dark:text-[#93C552]">
                  {Math.max(0, state.user.dailyCalorieTarget + burnedKcal - macros.calories)} kcal
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void generateInsights()}
              disabled={insightLoading}
              className="w-full min-h-[46px] rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(111,158,60,0.3)]"
            >
              {insightLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              {insightLoading ? 'Analyzing today’s progress…' : 'Generate AI Summary Insights'}
            </button>

            {insightError && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-[#FEF2F2] dark:bg-[#3A1E24] text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                {insightError}
              </div>
            )}

            {insightData && (
              <div className="p-5 rounded-3xl bg-[#F8F9F5] dark:bg-[#141812] border border-[#DDE7D2] dark:border-[#2B3227] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold">{insightData.headline}</h3>
                  <span className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552]">
                    {insightData.focusBadge}
                  </span>
                </div>
                <p className="text-sm text-[#4A5045] dark:text-[#CBD5C2] leading-relaxed">
                  {insightData.summary}
                </p>
                <ul className="space-y-2 pt-1">
                  {insightData.recommendations.map((rec, idx) => (
                    <li
                      key={`${rec}-${idx}`}
                      className="text-xs text-[#181A17] dark:text-[#F3F6EE] flex items-start gap-2"
                    >
                      <Check className="w-4 h-4 text-[#6F9E3C] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ASK AI COACH */}
        {tab === 'ask' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                'High-protein dinner under 550 kcal?',
                'Suggest a quick post-workout meal',
                'How should I balance carbs & hydration tonight?',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleAskSubmit(undefined, prompt)}
                  className="px-3 py-1.5 rounded-full bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-medium hover:opacity-90"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void handleAskSubmit(e)} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about meal swaps, recipes, or macro gaps…"
                aria-label="Ask AI nutrition coach"
                className="flex-1 h-11 px-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#111410] border border-[#E8ECE3] dark:border-[#2B3227] text-sm"
              />
              <button
                type="submit"
                disabled={askLoading || !question.trim()}
                className="min-h-[44px] px-4 rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                {askLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                Ask
              </button>
            </form>

            {askError && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-[#FEF2F2] dark:bg-[#3A1E24] text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                {askError}
              </div>
            )}

            {askAnswer && (
              <div className="p-5 rounded-3xl bg-[#F8F9F5] dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] text-sm text-[#181A17] dark:text-[#F3F6EE] whitespace-pre-line leading-relaxed">
                {askAnswer}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RECIPES */}
        {tab === 'recipes' && (
          <div className="space-y-4">
            {recipeToast && (
              <div
                role="status"
                className="p-3 rounded-2xl bg-[#EDF5E3] dark:bg-[#233018] text-xs font-semibold text-[#4E7725] dark:text-[#B7E187]"
              >
                {recipeToast}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              {CURATED_RECIPES.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-3xl overflow-hidden bg-[#F8F9F5] dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] flex flex-col"
                >
                  <img
                    src={MEAL_MEDIA[rec.imageKey]}
                    alt={rec.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                    loading="lazy"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">
                        {rec.mealType} · {rec.prepMinutes} min
                      </p>
                      <h3 className="text-sm font-bold flex items-center gap-1.5">
                        <ChefHat className="w-4 h-4 text-[#6F9E3C] shrink-0" aria-hidden="true" />
                        {rec.title}
                      </h3>
                      <p className="text-xs text-[#4A5045] dark:text-[#CBD5C2] tabular-nums">
                        {rec.calories} kcal · {rec.proteinG}g P · {rec.carbsG}g C · {rec.fatsG}g F
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onAddMeal({
                            name: rec.title,
                            mealType: rec.mealType,
                            servingLabel: rec.servingLabel,
                            calories: rec.calories,
                            proteinG: rec.proteinG,
                            carbsG: rec.carbsG,
                            fatsG: rec.fatsG,
                            fiberG: rec.fiberG,
                            dataSource: 'verified',
                          });
                          setRecipeToast(`Logged "${rec.title}" to today's ${rec.mealType}.`);
                        }}
                        className="min-h-[38px] rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold"
                      >
                        Log meal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMarketItems((prev) => {
                            const existing = new Set(prev.map((i) => i.name.toLowerCase()));
                            const additions: MarketItem[] = rec.ingredients
                              .filter((ing) => !existing.has(ing.toLowerCase()))
                              .map((ing) => ({
                                id: `mkt_rec_${rec.id}_${ing.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                                name: ing,
                                category: 'Produce',
                                sourceLabel: rec.title,
                                checked: false,
                              }));
                            return [...additions, ...prev];
                          });
                          setRecipeToast(`Added ${rec.title} ingredients to Market List.`);
                        }}
                        className="min-h-[38px] rounded-full border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold hover:bg-white dark:hover:bg-[#232920]"
                      >
                        + Market List
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: MARKET LIST */}
        {tab === 'market' && (
          <div className="space-y-4">
            <form onSubmit={handleAddMarketItem} className="flex gap-2">
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="Add grocery item (e.g., Greek yogurt, Spinach)"
                aria-label="Add grocery item"
                className="flex-1 h-11 px-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#111410] border border-[#E8ECE3] dark:border-[#2B3227] text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-[#787E73] dark:text-[#9CA594]">
              <span className="flex items-center gap-1.5">
                <ShoppingBasket className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
                {marketItems.filter((i) => !i.checked).length} remaining of {marketItems.length} items
              </span>
              <button
                type="button"
                onClick={() => setMarketItems((prev) => prev.filter((i) => !i.checked))}
                className="font-semibold hover:text-[#181A17] dark:hover:text-white"
              >
                Clear checked
              </button>
            </div>

            <div className="divide-y divide-[#ECEFE7] dark:divide-[#2B3227]">
              {marketItems.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setMarketItems((prev) =>
                        prev.map((m) => (m.id === item.id ? { ...m, checked: !m.checked } : m)),
                      )
                    }
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        item.checked
                          ? 'bg-[#6F9E3C] border-[#6F9E3C] text-white'
                          : 'border-[#9CA594]'
                      }`}
                      aria-hidden="true"
                    >
                      {item.checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          item.checked ? 'line-through text-[#787E73]' : ''
                        }`}
                      >
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">
                        {item.category} · {item.sourceLabel}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.name}`}
                    onClick={() =>
                      setMarketItems((prev) => prev.filter((m) => m.id !== item.id))
                    }
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#787E73] hover:text-[#EF6C57]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
