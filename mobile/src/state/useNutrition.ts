import { useMemo } from 'react';
import { nutritionTargets, type NutritionInput, type NutritionResult } from '@/domain/nutrition';
import { ageFrom } from '@/domain/profile';
import { useSettings } from './SettingsContext';

/**
 * Nutrition estimate from the stored profile (kg / cm / birth year — never the display unit)
 * and the saved activity level and goal. Shared by the nutrition screen and the home card.
 */
export function useNutrition(): { input: NutritionInput; result: NutritionResult } {
  const { profile, nutrition } = useSettings().settings;
  // Part of the memo key, so the age moves on at New Year even if nothing else changed
  // (the screens re-render on focus and when the app returns to the foreground).
  const year = new Date().getFullYear();
  return useMemo(() => {
    const age = profile.birthYear === null ? null : ageFrom(profile.birthYear, new Date(year, 6, 1).getTime());
    const input: NutritionInput = {
      weightKg: profile.bodyWeightKg,
      heightCm: profile.heightCm,
      age,
      // Only the birth year is known: before this year's birthday the person is one year
      // younger, so the adults-only check must not rely on the rounded-up age.
      youngestAge: age === null ? null : age - 1,
      sex: profile.sex,
      activity: nutrition.activity,
      goal: nutrition.goal,
    };
    return { input, result: nutritionTargets(input) };
  }, [profile, nutrition, year]);
}
