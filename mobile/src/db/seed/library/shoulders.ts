/** Library expansion — shoulders (migration v7). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const SHOULDERS: SeedExercise[] = [
  // ── Barbell ──
  ex('push-press', 'Push Press', 'الضغط بالدفع (بوش برس)', 'shoulders', ['triceps', 'quads'], 'barbell', 'compound', 'advanced',
    'Dip slightly at the knees, then drive with the legs to help press the bar overhead to straight arms.',
    'اثنِ الركبتين قليلاً، ثم ادفع بالساقين لمساعدة الذراعين على ضغط البار فوق الرأس حتى تستقيما.'),
  ex('seated-barbell-shoulder-press', 'Seated Barbell Shoulder Press', 'ضغط الأكتاف بالبار جالساً', 'shoulders', ['triceps'], 'barbell', 'compound', 'intermediate',
    'Seated with back support, press the bar from the upper chest to overhead and lower with control.',
    'جالساً مع سند للظهر، ادفع البار من أعلى الصدر إلى فوق الرأس ثم أنزله بتحكم.'),
  ex('barbell-upright-row', 'Barbell Upright Row', 'السحب العمودي بالبار', 'shoulders', ['back', 'biceps'], 'barbell', 'compound', 'intermediate',
    'Pull the bar up along the body to chest height, elbows leading and higher than the wrists.',
    'اسحب البار للأعلى بمحاذاة الجسم حتى مستوى الصدر، والمرفقان يقودان الحركة وأعلى من الرسغين.'),
  ex('barbell-front-raise', 'Barbell Front Raise', 'الرفرفة الأمامية بالبار', 'shoulders', [], 'barbell', 'isolation', 'beginner',
    'With straight arms, raise the bar in front of you to shoulder height and lower slowly.',
    'بذراعين مستقيمتين، ارفع البار أمامك حتى مستوى الكتفين ثم أنزله ببطء.'),

  // ── Dumbbell ──
  ex('arnold-press', 'Arnold Press', 'ضغط أرنولد', 'shoulders', ['triceps'], 'dumbbell', 'compound', 'intermediate',
    'Start with palms facing you at chin height and rotate them outward as you press the dumbbells overhead.',
    'ابدأ وراحتا اليدين نحوك بمستوى الذقن، ولفّهما للخارج أثناء ضغط الدمبلين فوق الرأس.'),
  ex('standing-dumbbell-shoulder-press', 'Standing Dumbbell Shoulder Press', 'ضغط الأكتاف بالدمبل واقفاً', 'shoulders', ['triceps', 'abs'], 'dumbbell', 'compound', 'beginner',
    'Standing with a braced core, press two dumbbells from shoulder height to overhead.',
    'واقفاً مع شدّ البطن، ادفع دمبلين من مستوى الكتفين إلى فوق الرأس.'),
  ex('dumbbell-front-raise', 'Dumbbell Front Raise', 'الرفرفة الأمامية بالدمبل', 'shoulders', [], 'dumbbell', 'isolation', 'beginner',
    'Raise the dumbbells in front of you to shoulder height with nearly straight arms, then lower slowly.',
    'ارفع الدمبلين أمامك حتى مستوى الكتفين بذراعين شبه مستقيمتين، ثم أنزلهما ببطء.'),
  ex('lean-away-lateral-raise', 'Lean-Away Dumbbell Lateral Raise', 'الرفرفة الجانبية بالميل', 'shoulders', [], 'dumbbell', 'isolation', 'intermediate',
    'Holding a post with one hand and leaning away, raise one dumbbell out to the side to shoulder height.',
    'امسك عموداً بيد ومِل بعيداً عنه، ثم ارفع دمبلاً واحداً إلى الجانب حتى مستوى الكتف.'),
  ex('dumbbell-upright-row', 'Dumbbell Upright Row', 'السحب العمودي بالدمبل', 'shoulders', ['back'], 'dumbbell', 'compound', 'beginner',
    'Pull two dumbbells up along the body to chest height, elbows leading.',
    'اسحب دمبلين للأعلى بمحاذاة الجسم حتى مستوى الصدر، والمرفقان يقودان الحركة.'),

  // ── Cable ──
  ex('cable-front-raise', 'Cable Front Raise', 'الرفرفة الأمامية بالكابل', 'shoulders', [], 'cable', 'isolation', 'beginner',
    'Facing away from a low pulley, raise the handle in front of you to shoulder height and lower slowly.',
    'بظهرك لبكرة منخفضة، ارفع المقبض أمامك حتى مستوى الكتف ثم أنزله ببطء.'),
  ex('cable-rear-delt-fly', 'Cable Rear Delt Fly', 'الرفرفة الخلفية بالكابل', 'shoulders', ['back'], 'cable', 'isolation', 'beginner',
    'With crossed cables at shoulder height, pull the handles apart and back with straight arms.',
    'مع كابلين متقاطعين بمستوى الكتفين، افتح المقبضين للخلف بذراعين مستقيمتين.'),
  ex('cable-upright-row', 'Cable Upright Row', 'السحب العمودي بالكابل', 'shoulders', ['back'], 'cable', 'compound', 'beginner',
    'From a low pulley with a straight bar, pull up along the body to chest height, elbows high.',
    'من بكرة منخفضة ببار مستقيم، اسحب للأعلى بمحاذاة الجسم حتى مستوى الصدر والمرفقان مرتفعان.'),

  // ── Machine ──
  ex('machine-lateral-raise', 'Machine Lateral Raise', 'الرفرفة الجانبية بالجهاز', 'shoulders', [], 'machine', 'isolation', 'beginner',
    'Seated with the pads against the outside of the arms, raise the arms to shoulder height and lower slowly.',
    'جالساً والوسائد على جانبي الذراعين، ارفع الذراعين حتى مستوى الكتفين ثم أنزلهما ببطء.'),
  ex('reverse-pec-deck', 'Reverse Pec Deck', 'جهاز الفراشة العكسي', 'shoulders', ['back'], 'machine', 'isolation', 'beginner',
    'Facing the pec deck, open the arms back to the sides with a slight bend and squeeze the rear shoulders.',
    'بوجهك لجهاز الفراشة، افتح الذراعين للخلف إلى الجانبين مع ثني خفيف، واشدد خلف الكتفين.'),

  // ── Smith machine ──
  ex('smith-shoulder-press', 'Smith Machine Shoulder Press', 'ضغط الأكتاف بجهاز سميث', 'shoulders', ['triceps'], 'smith', 'compound', 'beginner',
    'Seated under the Smith bar, press it from the upper chest to overhead along the fixed path.',
    'جالساً تحت بار سميث، ادفعه من أعلى الصدر إلى فوق الرأس على مساره الثابت.'),
  ex('smith-upright-row', 'Smith Machine Upright Row', 'السحب العمودي بجهاز سميث', 'shoulders', ['back'], 'smith', 'compound', 'beginner',
    'Pull the Smith bar up along the body to chest height, elbows leading, then lower slowly.',
    'اسحب بار سميث للأعلى بمحاذاة الجسم حتى مستوى الصدر بقيادة المرفقين، ثم أنزله ببطء.'),

  // ── Bodyweight ──
  ex('pike-push-up', 'Pike Push-Up', 'الضغط بوضعية الهرم (بايك)', 'shoulders', ['triceps'], 'bodyweight', 'compound', 'intermediate',
    'With hips high in an inverted V, bend the elbows to bring the head toward the floor, then press back up.',
    'والورك مرتفع على شكل V مقلوب، اثنِ المرفقين ليقترب الرأس من الأرض، ثم ادفع للأعلى.'),
  ex('handstand-push-up', 'Handstand Push-Up', 'الضغط بالوقوف على اليدين', 'shoulders', ['triceps', 'abs'], 'bodyweight', 'compound', 'advanced',
    'In a handstand against a wall, lower the head toward the floor and press back to straight arms.',
    'في وضع الوقوف على اليدين مستنداً إلى الحائط، أنزل الرأس نحو الأرض ثم ادفع حتى تستقيم الذراعان.'),
  ex('prone-ytw-raise', 'Prone Y-T-W Raise', 'رفع Y-T-W منبطحاً', 'shoulders', ['back'], 'bodyweight', 'isolation', 'beginner',
    'Lying face down, raise the arms in a Y, then a T, then a W shape, squeezing the shoulder blades each time.',
    'منبطحاً على بطنك، ارفع الذراعين على شكل Y ثم T ثم W، مع ضم لوحي الكتف في كل مرة.'),

  // ── Resistance bands ──
  ex('band-shoulder-press', 'Resistance Band Shoulder Press', 'ضغط الأكتاف بالمطاط', 'shoulders', ['triceps'], 'bands', 'compound', 'beginner',
    'Standing on the band, press the handles from shoulder height to overhead.',
    'واقفاً على المطاط، ادفع المقبضين من مستوى الكتفين إلى فوق الرأس.'),
  ex('band-lateral-raise', 'Resistance Band Lateral Raise', 'الرفرفة الجانبية بالمطاط', 'shoulders', [], 'bands', 'isolation', 'beginner',
    'Standing on the band, raise the handles out to the sides to shoulder height and lower slowly.',
    'واقفاً على المطاط، ارفع المقبضين إلى الجانبين حتى مستوى الكتفين ثم أنزلهما ببطء.'),
  ex('band-face-pull', 'Resistance Band Face Pull', 'السحب للوجه بالمطاط', 'shoulders', ['back'], 'bands', 'isolation', 'beginner',
    'With the band anchored at face height, pull it toward your face, hands ending beside the ears.',
    'مع تثبيت المطاط بمستوى الوجه، اسحبه نحو وجهك حتى تصبح اليدان بجانب الأذنين.'),
];
