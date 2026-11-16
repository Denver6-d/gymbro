/**
 * Daily nutrition estimate (an addition beyond SPEC.md). Pure functions only.
 *
 * Everything is computed in kg / cm / years — never in the display unit — and nothing here
 * changes stored values. Results are ESTIMATES for healthy adults, not medical advice:
 * screens must say so.
 *
 *  - BMR: Mifflin-St Jeor  10·kg + 6.25·cm − 5·age  (+5 male, −161 female)
 *  - TDEE: BMR × activity factor (1.2 / 1.375 / 1.55 / 1.725 / 1.9)
 *  - Goal: maintain = TDEE, fat loss = −20 %, muscle gain = +10 %
 *  - Safe floor: never below max(BMR, 1500 kcal male / 1200 kcal female)
 *  - Protein 1.6–2.2 g/kg body weight; fat ≈ 25 % of calories; carbs = the rest (never < 0)
 *  - Fibre 14 g per 1000 kcal (min 25 g); water 35 ml/kg
 */
export const SEXES = ['male', 'female'] as const;
export type Sex = (typeof SEXES)[number];

export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'veryActive'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  veryActive: 1.9,
};

export const NUTRITION_GOALS = ['maintain', 'cut', 'bulk'] as const;
export type NutritionGoal = (typeof NUTRITION_GOALS)[number];
export const GOAL_FACTORS: Record<NutritionGoal, number> = { maintain: 1, cut: 0.8, bulk: 1.1 };

export const PROTEIN_RANGE_G_PER_KG = [1.6, 2.2] as const;
export const PROTEIN_TARGET_G_PER_KG: Record<NutritionGoal, number> = { maintain: 1.6, bulk: 1.8, cut: 2.0 };
export const FAT_SHARE = 0.25;
export const MIN_CALORIES: Record<Sex, number> = { male: 1500, female: 1200 };
export const FIBER_PER_1000_KCAL = 14;
export const MIN_FIBER_G = 25;
export const WATER_ML_PER_KG = 35;
export const ADULT_AGE = 18;

const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

export type NutritionPrefs = { activity: ActivityLevel | null; goal: NutritionGoal | null };
export const DEFAULT_NUTRITION_PREFS: NutritionPrefs = { activity: null, goal: null };

/** Tolerant reader for stored JSON. */
export function sanitizeNutritionPrefs(raw: unknown): NutritionPrefs {
  if (!raw || typeof raw !== 'object') return DEFAULT_NUTRITION_PREFS;
  const r = raw as Record<string, unknown>;
  return {
    activity: ACTIVITY_LEVELS.includes(r.activity as ActivityLevel) ? (r.activity as ActivityLevel) : null,
    goal: NUTRITION_GOALS.includes(r.goal as NutritionGoal) ? (r.goal as NutritionGoal) : null,
  };
}

export const isSex = (v: unknown): v is Sex => SEXES.includes(v as Sex);

/** Mifflin-St Jeor basal metabolic rate (kcal/day). */
export function bmrMifflin(weightKg: number, heightCm: number, age: number, sex: Sex): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export type NutritionInput = {
  weightKg: number | null;
  heightCm: number | null;
  /** Age used in the formula. */
  age: number | null;
  /**
   * The youngest the person can be. Only the birth YEAR is stored, so "this year − birth year"
   * may be one too many before the birthday; the adults-only check uses this to be safe.
   * Defaults to `age`.
   */
  youngestAge?: number | null;
  sex: Sex | null;
  activity: ActivityLevel | null;
  goal: NutritionGoal | null;
};

export type MissingField = 'weight' | 'height' | 'age' | 'sex' | 'activity' | 'goal';

export type NutritionTargets = {
  bmr: number;
  tdee: number;
  /** Daily calories for the goal, after the safety floor. */
  calories: number;
  /** The goal asked for fewer calories than the safe minimum, so the minimum is used. */
  clampedToMinimum: boolean;
  minimumCalories: number;
  /** Protein + fat alone would exceed the calories, so fat (then protein) was lowered; carbs = 0. */
  macrosAdjusted: boolean;
  protein: { min: number; max: number; target: number };
  fat: number;
  carbs: number;
  fiber: number;
  waterMl: number;
};

export type NutritionResult =
  | { ok: true; value: NutritionTargets }
  | { ok: false; missing: MissingField[] }
  | { ok: false; reason: 'under18' };

export function nutritionTargets(input: NutritionInput): NutritionResult {
  const missing: MissingField[] = [];
  if (input.weightKg === null) missing.push('weight');
  if (input.heightCm === null) missing.push('height');
  if (input.age === null) missing.push('age');
  if (input.sex === null) missing.push('sex');
  if (input.activity === null) missing.push('activity');
  if (input.goal === null) missing.push('goal');
  if (missing.length) return { ok: false, missing };

  const { weightKg: kg, heightCm: cm, age, sex, activity, goal } = input as {
    [K in keyof NutritionInput]: NonNullable<NutritionInput[K]>;
  };
  // Mifflin-St Jeor and these targets are for adults — certainly adults, not "maybe 17".
  if (age < ADULT_AGE || (input.youngestAge ?? age) < ADULT_AGE) return { ok: false, reason: 'under18' };

  const bmr = bmrMifflin(kg, cm, age, sex);
  const tdee = bmr * ACTIVITY_FACTORS[activity];
  const wanted = tdee * GOAL_FACTORS[goal];
  const minimumCalories = Math.max(bmr, MIN_CALORIES[sex]);
  const calories = Math.max(wanted, minimumCalories);

  // Energy must add up: protein first, fat 25 %, carbs the rest. In extreme bodies where
  // protein + fat would exceed the calories, fat (then protein) is reduced instead of
  // showing macros worth more energy than the day's total.
  let protein = PROTEIN_TARGET_G_PER_KG[goal] * kg;
  let fat = (calories * FAT_SHARE) / KCAL_PER_G.fat;
  let carbs = (calories - protein * KCAL_PER_G.protein - fat * KCAL_PER_G.fat) / KCAL_PER_G.carbs;
  const macrosAdjusted = carbs < 0;
  if (macrosAdjusted) {
    carbs = 0;
    protein = Math.min(protein, calories / KCAL_PER_G.protein);
    fat = Math.max(0, (calories - protein * KCAL_PER_G.protein) / KCAL_PER_G.fat);
  }

  return {
    ok: true,
    value: {
      bmr,
      tdee,
      calories,
      clampedToMinimum: wanted < minimumCalories,
      minimumCalories,
      macrosAdjusted,
      protein: { min: PROTEIN_RANGE_G_PER_KG[0] * kg, max: PROTEIN_RANGE_G_PER_KG[1] * kg, target: protein },
      fat,
      carbs,
      fiber: Math.max(MIN_FIBER_G, (calories / 1000) * FIBER_PER_1000_KCAL),
      waterMl: WATER_ML_PER_KG * kg,
    },
  };
}

/** Display rounding (calculations stay exact): calories to 10 kcal, grams to 1 g, water to 0.1 L. */
export const roundCalories = (kcal: number) => Math.round(kcal / 10) * 10;
export const roundGrams = (g: number) => Math.round(g);
export const waterLiters = (ml: number) => Math.round(ml / 100) / 10;

/**
 * Share of the day's energy from each macro (4 / 4 / 9 kcal per gram), for the bars on Home.
 * Fractions add up to 1; all 0 when there is nothing to show (never NaN).
 */
export function macroShares(m: { protein: number; carbs: number; fat: number }): { protein: number; carbs: number; fat: number } {
  const kcal = {
    protein: Math.max(0, m.protein) * KCAL_PER_G.protein,
    carbs: Math.max(0, m.carbs) * KCAL_PER_G.carbs,
    fat: Math.max(0, m.fat) * KCAL_PER_G.fat,
  };
  const total = kcal.protein + kcal.carbs + kcal.fat;
  if (!(total > 0)) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: kcal.protein / total, carbs: kcal.carbs / total, fat: kcal.fat / total };
}

/**
 * Rounded numbers for display that still add up: carbs are taken from the SHOWN calories
 * minus the shown protein and fat, so 4·P + 4·C + 9·F matches the shown total within 2 kcal
 * (the rounding of one gram of carbs).
 */
export function displayMacros(v: NutritionTargets): { calories: number; protein: number; fat: number; carbs: number } {
  const calories = roundCalories(v.calories);
  const protein = roundGrams(v.protein.target);
  const fat = roundGrams(v.fat);
  const carbs = Math.max(0, Math.round((calories - protein * KCAL_PER_G.protein - fat * KCAL_PER_G.fat) / KCAL_PER_G.carbs));
  return { calories, protein, fat, carbs };
}
