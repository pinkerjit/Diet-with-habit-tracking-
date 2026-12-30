import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { MealEntry, MealType } from '../types/habitfuel';
import { MEAL_MEDIA } from '../utils/mealMedia';
import { ALL_MEAL_CATEGORIES, detectAllergensInText } from '../utils/nutritionMath';
import {
  normalizeScannedMealResult,
  SCANNER_SAMPLE_DISHES,
  type ScannedMealResult,
} from '../utils/mealScannerUtils';

export interface PendingCameraCapture {
  id: number;
  dataUrl: string;
  base64: string;
  mimeType: string;
}

interface NutritionScannerPanelProps {
  dietaryPreference: string;
  allergies: string[];
  pendingCapture?: PendingCameraCapture | null;
  onBack?: () => void;
  onLogScannedMeal: (entry: Omit<MealEntry, 'id' | 'dateIso' | 'loggedAt'>) => void;
}

const PIN_DOT_COLORS = ['#6F9E3C', '#E6A23C', '#EAB308', '#EF6C57'];

async function urlToBase64(imageUrl: string): Promise<{ base64: string; mimeType: string }> {
  const resp = await fetch(imageUrl);
  const blob = await resp.blob();
  const mimeType = blob.type || 'image/jpeg';
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read dish image.'));
    reader.readAsDataURL(blob);
  });
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return { base64, mimeType };
}

export function NutritionScannerPanel({
  dietaryPreference,
  allergies,
  pendingCapture = null,
  onBack,
  onLogScannedMeal,
}: NutritionScannerPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const defaultSample = SCANNER_SAMPLE_DISHES[0];

  const [selectedSampleId, setSelectedSampleId] = useState<string>(defaultSample.id);
  const [previewUrl, setPreviewUrl] = useState<string>(MEAL_MEDIA[defaultSample.imageKey]);
  const [uploadedPayload, setUploadedPayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [scanResult, setScanResult] = useState<ScannedMealResult>(defaultSample.presetResult);
  const [mealType, setMealType] = useState<MealType>('Breakfast');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [loggedConfirm, setLoggedConfirm] = useState<string | null>(null);
  const lastProcessedCaptureId = useRef<number | null>(null);

  const runAiScan = async (payload: { base64: string; mimeType: string }) => {
    setIsScanning(true);
    setScanError(null);
    setLoggedConfirm(null);
    try {
      const response = await fetch('/api/ai/nutrition-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: payload.base64,
          mimeType: payload.mimeType,
          dietaryPreference,
          allergies,
        }),
      });
      const data = (await response.json()) as Partial<ScannedMealResult> & { error?: string };
      if (!response.ok) {
        setScanError(data.error || 'Unable to analyze meal photo right now.');
        return;
      }
      setScanResult(normalizeScannedMealResult(data));
    } catch {
      setScanError('Network error reaching AI Nutrition Scanner.');
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    if (!pendingCapture || pendingCapture.id === lastProcessedCaptureId.current) return;
    lastProcessedCaptureId.current = pendingCapture.id;
    setSelectedSampleId('custom');
    setPreviewUrl(pendingCapture.dataUrl);
    const payload = { base64: pendingCapture.base64, mimeType: pendingCapture.mimeType };
    setUploadedPayload(payload);
    void runAiScan(payload);
  }, [pendingCapture]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    setLoggedConfirm(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const payload = { base64, mimeType: file.type || 'image/jpeg' };
      setSelectedSampleId('custom');
      setPreviewUrl(dataUrl);
      setUploadedPayload(payload);
      void runAiScan(payload);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelectSample = (sampleId: string) => {
    const found = SCANNER_SAMPLE_DISHES.find((d) => d.id === sampleId);
    if (!found) return;
    setSelectedSampleId(found.id);
    setPreviewUrl(MEAL_MEDIA[found.imageKey]);
    setUploadedPayload(null);
    setScanError(null);
    setLoggedConfirm(null);
    setScanResult(found.presetResult);
  };

  const handleAnalyzeCurrentPhoto = async () => {
    if (uploadedPayload) {
      await runAiScan(uploadedPayload);
      return;
    }
    try {
      setIsScanning(true);
      setScanError(null);
      const payload = await urlToBase64(previewUrl);
      await runAiScan(payload);
    } catch {
      setIsScanning(false);
      setScanError('Could not load dish image for AI scan.');
    }
  };

  const handleOpenCamera = () => {
    fileInputRef.current?.click();
  };

  const combinedAllergens = Array.from(
    new Set([
      ...scanResult.allergenWarnings,
      ...detectAllergensInText(
        `${scanResult.mealName} ${scanResult.ingredients.map((i) => i.name).join(' ')}`,
        allergies,
      ),
    ]),
  );

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: IMG_6499 Reference Full-Bleed Food Photo Frame + Floating Callouts + Bottom Overlay Card */}
      <section className="lg:col-span-7 space-y-4">
        <div
          data-testid="nutrition-scanner-frame"
          className="relative overflow-hidden rounded-[32px] bg-[#181A17] border border-[#E8ECE3] dark:border-[#2B3227] h-[540px] sm:h-[610px] shadow-[0_18px_48px_rgba(24,28,20,0.12)]"
        >
          <img
            src={previewUrl}
            alt={scanResult.mealName}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              isScanning ? 'opacity-50' : 'opacity-100'
            }`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/25 pointer-events-none"
          />

          {/* Floating Top Header Bar matching IMG_6499 Screen 2 */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2 z-10">
            <button
              type="button"
              onClick={onBack ?? handleOpenCamera}
              aria-label={onBack ? 'Back to overview' : 'Open camera'}
              className="w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#181A17] flex items-center justify-center shadow-md transition-colors"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <span className="px-5 py-2 rounded-full bg-white/95 text-[#181A17] text-xs font-bold shadow-md whitespace-nowrap">
              Nutrition Scanner
            </span>

            <button
              type="button"
              onClick={handleOpenCamera}
              aria-label="Open camera to scan meal photo"
              className="w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#181A17] flex items-center justify-center shadow-md transition-colors"
            >
              <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Floating Ingredient Callout Pills on Photo matching IMG_6499 */}
          {!isScanning &&
            scanResult.ingredients.map((ing, idx) => (
              <div
                key={`${ing.name}-${ing.xPct}-${ing.yPct}`}
                data-testid="scanner-ingredient-pin"
                className="absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-full bg-white/95 text-[#181A17] shadow-[0_8px_20px_rgba(0,0,0,0.22)] flex items-center gap-2 text-xs font-semibold whitespace-nowrap backdrop-blur-sm z-10"
                style={{ left: `${ing.xPct}%`, top: `${Math.min(54, Math.max(20, ing.yPct))}%` }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: PIN_DOT_COLORS[idx % PIN_DOT_COLORS.length] }}
                  aria-hidden="true"
                />
                <span>{ing.name}</span>
              </div>
            ))}

          {/* Scanning Overlay */}
          {isScanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white z-20">
              <Loader2 className="w-8 h-8 animate-spin text-[#93C552]" aria-hidden="true" />
              <p className="text-sm font-semibold">Detecting ingredients &amp; macros…</p>
            </div>
          )}

          {/* Floating Bottom Total Nutrition Card & Leaf-Green Retake/Camera CTA matching IMG_6499 */}
          <div className="absolute bottom-4 inset-x-4 space-y-2.5 z-10">
            <div className="rounded-[24px] bg-white/95 dark:bg-[#1C2119]/95 backdrop-blur-md p-4 sm:p-5 shadow-[0_14px_34px_rgba(0,0,0,0.2)] border border-white/70 dark:border-[#2B3227]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-bold text-[#181A17] dark:text-[#F3F6EE]">
                  Total Nutrition
                </p>
                <span className="text-[11px] font-medium text-[#787E73] dark:text-[#9CA594]">
                  {scanResult.mealName}
                </span>
              </div>

              <div className="text-center pb-3">
                <p className="text-[11px] font-medium text-[#787E73] dark:text-[#9CA594]">
                  Total Kcal
                </p>
                <p
                  data-testid="scanner-total-kcal"
                  className="text-3xl font-bold tabular-nums tracking-tight text-[#181A17] dark:text-white mt-0.5"
                >
                  {scanResult.totalKcal} kcal
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#ECEFE7] dark:border-[#2B3227] text-center">
                <div>
                  <p className="text-[11px] font-medium text-[#787E73] dark:text-[#9CA594]">
                    Protein
                  </p>
                  <p className="text-base font-bold tabular-nums text-[#E6A23C] mt-0.5">
                    {scanResult.proteinG} g
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#787E73] dark:text-[#9CA594]">
                    Fats
                  </p>
                  <p className="text-base font-bold tabular-nums text-[#EF6C57] mt-0.5">
                    {scanResult.fatsG} g
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#787E73] dark:text-[#9CA594]">
                    Carbs
                  </p>
                  <p className="text-base font-bold tabular-nums text-[#6F9E3C] dark:text-[#82B84A] mt-0.5">
                    {scanResult.carbsG} g
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenCamera}
              className="w-full min-h-[48px] rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(111,158,60,0.38)] transition-colors"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              Retake Photo / Open Camera
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            aria-label="Upload meal photo to scan"
            className="hidden"
          />
        </div>
      </section>

      {/* Right: Dish Presets, AI Analysis Trigger, Ingredients & Save to Diary */}
      <section className="lg:col-span-5 hf-card-surface rounded-[28px] p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#6F9E3C] dark:text-[#82B84A]">
              AI Macro Breakdown
            </p>
            <h3 className="text-xl font-bold mt-0.5">{scanResult.mealName}</h3>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5">
              {scanResult.servingLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleAnalyzeCurrentPhoto()}
            disabled={isScanning}
            className="min-h-[38px] px-3.5 rounded-full bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2D3D20] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {isScanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {isScanning ? 'Scanning…' : 'Scan with AI'}
          </button>
        </div>

        {/* Sample Dishes Switcher */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">
            Quick sample meals
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SCANNER_SAMPLE_DISHES.map((dish) => (
              <button
                key={dish.id}
                type="button"
                onClick={() => handleSelectSample(dish.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedSampleId === dish.id
                    ? 'bg-[#6F9E3C] text-white'
                    : 'bg-[#F6F7F2] dark:bg-[#141812] text-[#4A5045] dark:text-[#9CA594] hover:bg-[#EDF5E3] dark:hover:bg-[#233018]'
                }`}
              >
                {dish.label}
              </button>
            ))}
          </div>
        </div>

        {scanError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-[#FEF2F2] dark:bg-[#3A1E24] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            {scanError}
          </div>
        )}

        {combinedAllergens.length > 0 && (
          <div className="p-3 rounded-2xl bg-[#FFF7ED] dark:bg-[#332211] border border-[#FDBA74]/50 text-xs text-[#C2410C] dark:text-[#FB923C] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Allergy check: {combinedAllergens.join(', ')}</span>
          </div>
        )}

        {/* Detected Ingredients List */}
        {scanResult.ingredients.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">
              Detected Ingredients
            </p>
            <div className="divide-y divide-[#ECEFE7] dark:divide-[#2B3227]">
              {scanResult.ingredients.map((ing) => (
                <div key={ing.name} className="py-2 flex items-center justify-between text-xs gap-2">
                  <div>
                    <span className="font-semibold">{ing.name}</span>
                    <span className="text-[#787E73] dark:text-[#9CA594]"> · {ing.portion}</span>
                  </div>
                  <span className="font-bold tabular-nums">{ing.calories} kcal</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Meal Slot Picker + Log & Camera Buttons */}
        <div className="space-y-3 pt-1">
          <div>
            <label htmlFor="scanner-meal-slot" className="block text-xs font-semibold mb-1.5">
              Save to meal slot
            </label>
            <select
              id="scanner-meal-slot"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#111410] border border-[#E8ECE3] dark:border-[#2B3227] text-sm"
            >
              {ALL_MEAL_CATEGORIES.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          {loggedConfirm && (
            <div
              role="status"
              className="p-3 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {loggedConfirm}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleOpenCamera}
              className="min-h-[46px] px-4 rounded-full border border-[#E8ECE3] dark:border-[#2B3227] hover:bg-[#F6F7F2] dark:hover:bg-[#262E22] text-sm font-semibold flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Open Camera
            </button>
            <button
              type="button"
              onClick={() => {
                onLogScannedMeal({
                  name: scanResult.mealName,
                  mealType,
                  servingLabel: scanResult.servingLabel,
                  calories: scanResult.totalKcal,
                  proteinG: scanResult.proteinG,
                  carbsG: scanResult.carbsG,
                  fatsG: scanResult.fatsG,
                  fiberG: scanResult.fiberG,
                  dataSource: 'estimated',
                });
                setLoggedConfirm(`Logged "${scanResult.mealName}" (${scanResult.totalKcal} kcal).`);
              }}
              className="min-h-[46px] px-4 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(111,158,60,0.3)]"
            >
              Log to Today
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
