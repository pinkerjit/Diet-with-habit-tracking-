import mealBerryOats from '../assets/images/meal_berry_oats_1798589863906.jpg';
import mealGreenSalad from '../assets/images/meal_green_salad_1798589864137.jpg';
import mealSalmonPoke from '../assets/images/meal_salmon_poke_1798589863315.jpg';
import mealTeriyakiBowl from '../assets/images/meal_teriyaki_bowl_1798589864692.jpg';
import type { MealType } from '../types/habitfuel';

export const MEAL_MEDIA = {
  teriyaki: mealTeriyakiBowl,
  salmon: mealSalmonPoke,
  oats: mealBerryOats,
  salad: mealGreenSalad,
} as const;

export function getMealPhoto(name: string, mealType?: MealType): string {
  const lower = name.toLowerCase();
  if (lower.includes('salmon') || lower.includes('poke') || lower.includes('fish') || lower.includes('tuna') || lower.includes('sushi')) {
    return MEAL_MEDIA.salmon;
  }
  if (lower.includes('apple') || lower.includes('almond') || lower.includes('salad') || lower.includes('avocado') || lower.includes('green') || lower.includes('chickpea') || lower.includes('wrap')) {
    return MEAL_MEDIA.salad;
  }
  if (lower.includes('chicken') || lower.includes('teriyaki') || lower.includes('rice') || lower.includes('tofu') || lower.includes('bowl') || lower.includes('beef') || lower.includes('turkey')) {
    return MEAL_MEDIA.teriyaki;
  }
  if (lower.includes('oat') || lower.includes('banana') || lower.includes('berry') || lower.includes('yogurt') || lower.includes('breakfast') || lower.includes('pancake') || lower.includes('toast') || lower.includes('egg')) {
    return MEAL_MEDIA.oats;
  }
  switch (mealType) {
    case 'Breakfast':
      return MEAL_MEDIA.oats;
    case 'Morning snack':
    case 'Evening snack':
      return MEAL_MEDIA.salad;
    case 'Pre-workout':
    case 'Post-workout':
    case 'Lunch':
      return MEAL_MEDIA.salmon;
    case 'Dinner':
    default:
      return MEAL_MEDIA.teriyaki;
  }
}
