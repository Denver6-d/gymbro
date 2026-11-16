/** Library expansion — calves (migration v15). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const CALVES: SeedExercise[] = [
  // ── Machine ──
  ex('leg-press-calf-raise', 'Leg Press Calf Raise', 'رفع السمانة على جهاز دفع الأرجل', 'calves', [], 'machine', 'isolation', 'beginner',
    'On the leg press with only the balls of the feet on the platform edge, push through the toes and lower the heels slowly.',
    'على جهاز دفع الأرجل ومقدمة القدمين فقط على حافة المنصة، ادفع بأطراف القدمين ثم أنزل الكعبين ببطء.'),
  ex('donkey-calf-raise', 'Donkey Calf Raise Machine', 'جهاز رفع السمانة بالانحناء (دونكي)', 'calves', [], 'machine', 'isolation', 'intermediate',
    'Bent forward at the hips with the pad on the lower back, rise onto the toes and lower into a deep stretch.',
    'منحنياً من الورك والوسادة على أسفل الظهر، ارتفع على أطراف القدمين ثم انزل إلى إطالة عميقة.'),

  // ── Smith machine ──
  ex('smith-calf-raise', 'Smith Machine Calf Raise', 'رفع السمانة بجهاز سميث', 'calves', [], 'smith', 'isolation', 'beginner',
    'Bar on the upper back and the balls of the feet on a step, rise as high as possible and lower the heels below the step.',
    'والبار على أعلى الظهر ومقدمة القدمين على درجة، ارتفع لأعلى نقطة ثم أنزل الكعبين تحت مستوى الدرجة.'),
  ex('smith-seated-calf-raise', 'Smith Machine Seated Calf Raise', 'رفع السمانة جالساً بجهاز سميث', 'calves', [], 'smith', 'isolation', 'beginner',
    'Seated with the padded Smith bar on the knees and toes on a step, raise the heels and lower slowly.',
    'جالساً وبار سميث المبطّن على الركبتين وأطراف القدمين على درجة، ارفع الكعبين ثم أنزلهما ببطء.'),

  // ── Barbell ──
  ex('standing-barbell-calf-raise', 'Standing Barbell Calf Raise', 'رفع السمانة واقفاً بالبار', 'calves', [], 'barbell', 'isolation', 'intermediate',
    'With the bar on your back, rise onto the toes, pause at the top and lower slowly.',
    'والبار على ظهرك، ارتفع على أطراف القدمين، توقف لحظة في الأعلى، ثم انزل ببطء.'),

  // ── Dumbbell ──
  ex('single-leg-dumbbell-calf-raise', 'Single-Leg Dumbbell Calf Raise', 'رفع السمانة بساق واحدة بالدمبل', 'calves', [], 'dumbbell', 'isolation', 'beginner',
    'Holding a dumbbell and a support, stand on one foot on a step and raise and lower the heel through the full range.',
    'ممسكاً دمبلاً بيد ومستنداً إلى داعم باليد الأخرى، قف بقدم واحدة على درجة وارفع الكعب وأنزله بكامل المدى.'),
  ex('seated-dumbbell-calf-raise', 'Seated Dumbbell Calf Raise', 'رفع السمانة جالساً بالدمبل', 'calves', [], 'dumbbell', 'isolation', 'beginner',
    'Seated with dumbbells resting on the knees and toes on a plate, raise the heels high and lower slowly.',
    'جالساً والدمبلان على الركبتين وأطراف القدمين على قرص، ارفع الكعبين عالياً ثم أنزلهما ببطء.'),

  // ── Bodyweight ──
  ex('bodyweight-calf-raise', 'Bodyweight Calf Raise', 'رفع السمانة بوزن الجسم', 'calves', [], 'bodyweight', 'isolation', 'beginner',
    'Standing on the edge of a step, rise onto the toes and lower the heels below the step under control.',
    'واقفاً على حافة درجة، ارتفع على أطراف القدمين ثم أنزل الكعبين تحت مستوى الدرجة بتحكم.'),
  ex('single-leg-bodyweight-calf-raise', 'Single-Leg Bodyweight Calf Raise', 'رفع السمانة بساق واحدة بوزن الجسم', 'calves', [], 'bodyweight', 'isolation', 'intermediate',
    'On one foot on a step, holding a support for balance, raise the heel as high as possible and lower slowly.',
    'على قدم واحدة فوق درجة مع داعم للتوازن، ارفع الكعب لأعلى نقطة ثم أنزله ببطء.'),
  ex('pogo-hops', 'Pogo Hops', 'القفز على أطراف القدمين', 'calves', ['quads'], 'bodyweight', 'isolation', 'intermediate',
    'Bounce quickly on the balls of the feet with nearly straight knees, keeping ground contact short.',
    'اقفز بسرعة على مقدمة القدمين والركبتان شبه مستقيمتين، مع ملامسة قصيرة للأرض.'),

  // ── Resistance bands ──
  ex('band-calf-press', 'Resistance Band Calf Press', 'دفع السمانة بالمطاط', 'calves', [], 'bands', 'isolation', 'beginner',
    'Seated with legs straight and a band around the balls of the feet, point the toes away against the band and return slowly.',
    'جالساً والساقان ممدودتان والمطاط حول مقدمة القدمين، ادفع أطراف القدمين بعيداً ضد الشد ثم عد ببطء.'),
];
