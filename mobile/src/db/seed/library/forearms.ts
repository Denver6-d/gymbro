/** Library expansion — forearms & grip (migration v10). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const FOREARMS: SeedExercise[] = [
  // ── Barbell ──
  ex('barbell-wrist-curl', 'Barbell Wrist Curl', 'ثني الرسغ بالبار', 'forearms', [], 'barbell', 'isolation', 'beginner',
    'Forearms resting on the thighs or a bench, palms up, curl the bar up using only the wrists.',
    'الساعدان على الفخذين أو مقعد وراحتا اليدين للأعلى، ارفع البار بثني الرسغين فقط.'),
  ex('reverse-barbell-curl', 'Reverse-Grip Barbell Curl', 'الثني بقبضة معكوسة بالبار', 'forearms', ['biceps'], 'barbell', 'isolation', 'beginner',
    'With palms facing down, curl the bar to the shoulders keeping the wrists straight, then lower slowly.',
    'وراحتا اليدين للأسفل، اثنِ البار حتى الكتفين مع إبقاء الرسغين مستقيمين، ثم أنزله ببطء.'),
  ex('behind-the-back-wrist-curl', 'Behind-the-Back Barbell Wrist Curl', 'ثني الرسغ خلف الظهر بالبار', 'forearms', [], 'barbell', 'isolation', 'beginner',
    'Standing with the bar behind you and palms facing back, let it roll to the fingers, then curl it up with the wrists.',
    'واقفاً والبار خلفك وراحتا اليدين للخلف، دعه ينزل إلى الأصابع ثم ارفعه بثني الرسغين.'),

  // ── Dumbbell ──
  ex('dumbbell-reverse-wrist-curl', 'Dumbbell Reverse Wrist Curl', 'ثني الرسغ العكسي بالدمبل', 'forearms', [], 'dumbbell', 'isolation', 'beginner',
    'Forearm on a bench with the palm facing down, raise the back of the hand using only the wrist.',
    'الساعد على مقعد وراحة اليد للأسفل، ارفع ظهر اليد بتحريك الرسغ فقط.'),

  // ── Cable ──
  ex('cable-wrist-curl', 'Cable Wrist Curl', 'ثني الرسغ بالكابل', 'forearms', [], 'cable', 'isolation', 'beginner',
    'Kneeling at a low pulley with forearms on the bench, curl the bar up using only the wrists.',
    'جاثياً عند بكرة منخفضة والساعدان على المقعد، ارفع البار بثني الرسغين فقط.'),
  ex('cable-reverse-curl', 'Cable Reverse Curl', 'الثني بقبضة معكوسة بالكابل', 'forearms', ['biceps'], 'cable', 'isolation', 'beginner',
    'With palms facing down on a straight bar at a low pulley, curl up to the shoulders and lower slowly.',
    'وراحتا اليدين للأسفل على بار مستقيم في بكرة منخفضة، اثنِ حتى الكتفين ثم أنزل ببطء.'),

  // ── Bodyweight ──

  // ── Resistance bands ──
  ex('band-wrist-extension', 'Resistance Band Wrist Extension', 'بسط الرسغ بالمطاط', 'forearms', [], 'bands', 'isolation', 'beginner',
    'Standing on a light band, palm down, raise the back of the hand against the band and lower slowly.',
    'واقفاً على مطاط خفيف وراحة اليد للأسفل، ارفع ظهر اليد ضد المطاط ثم أنزلها ببطء.'),

  // ── Other (grip tools) ──
  ex('hand-gripper', 'Hand Gripper Squeeze', 'قبضة الضغط (هاند غريبر)', 'forearms', [], 'other', 'isolation', 'beginner',
    'Squeeze the gripper until the handles touch, hold briefly and open slowly.',
    'اضغط قبضة التمرين حتى يتلامس المقبضان، اثبت لحظة ثم افتحها ببطء.'),
  ex('wrist-roller', 'Wrist Roller', 'أسطوانة لف الرسغ', 'forearms', ['shoulders'], 'other', 'isolation', 'intermediate',
    'Arms held out in front, roll the weight up on the cord by turning the handle with the wrists, then unroll slowly.',
    'والذراعان ممدودتان أمامك، لُفّ الحبل لرفع الثقل بتدوير المقبض بالرسغين، ثم أنزله ببطء.'),
];
