/** Library expansion — chest (migration v5). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const CHEST: SeedExercise[] = [
  // ── Barbell ──
  ex('decline-barbell-bench-press', 'Decline Barbell Bench Press', 'ضغط البنش المنحدر بالبار', 'chest', ['triceps', 'shoulders'], 'barbell', 'compound', 'intermediate',
    'On a decline bench, lower the bar to the lower chest with control and press it back up.',
    'على مقعد منحدر، أنزل البار إلى أسفل الصدر بتحكم ثم ادفعه للأعلى.'),
  ex('barbell-floor-press', 'Barbell Floor Press', 'الضغط الأرضي بالبار', 'chest', ['triceps', 'shoulders'], 'barbell', 'compound', 'intermediate',
    'Lying on the floor, lower the bar until your upper arms touch the floor, pause, then press up.',
    'استلقِ على الأرض وأنزل البار حتى يلمس أعلى الذراعين الأرض، توقف لحظة، ثم ادفع للأعلى.'),
  ex('wide-grip-bench-press', 'Wide-Grip Bench Press', 'ضغط البنش بقبضة عريضة', 'chest', ['shoulders', 'triceps'], 'barbell', 'compound', 'intermediate',
    'Bench press with hands wider than usual to put more work on the chest; keep the shoulders pinned back.',
    'ضغط البنش بقبضة أعرض من المعتاد لتركيز أكبر على الصدر، مع إبقاء الكتفين مشدودين للخلف.'),

  // ── Dumbbell ──
  ex('decline-dumbbell-press', 'Decline Dumbbell Press', 'الضغط المنحدر بالدمبل', 'chest', ['triceps', 'shoulders'], 'dumbbell', 'compound', 'intermediate',
    'On a decline bench, press two dumbbells from the lower chest to straight arms.',
    'على مقعد منحدر، ادفع دمبلين من أسفل الصدر حتى تستقيم الذراعان.'),
  ex('incline-dumbbell-fly', 'Incline Dumbbell Fly', 'التفتيح المائل بالدمبل', 'chest', ['shoulders'], 'dumbbell', 'isolation', 'beginner',
    'On an incline bench, open the arms in a wide arc with a slight elbow bend, then squeeze back up.',
    'على مقعد مائل، افتح الذراعين في قوس واسع مع ثني خفيف للمرفقين، ثم اضمّهما للأعلى.'),
  ex('dumbbell-pullover', 'Dumbbell Pullover', 'السحب فوق الرأس بالدمبل (بول أوفر)', 'chest', ['back', 'triceps'], 'dumbbell', 'isolation', 'intermediate',
    'Lying across a bench, lower one dumbbell behind your head with slightly bent arms, then pull it back over the chest.',
    'مستلقياً على مقعد، أنزل دمبلاً واحداً خلف الرأس بذراعين منثنيتين قليلاً، ثم أعده فوق الصدر.'),
  ex('dumbbell-squeeze-press', 'Dumbbell Squeeze Press', 'ضغط الدمبل المتلاصق', 'chest', ['triceps'], 'dumbbell', 'compound', 'beginner',
    'Press two dumbbells pushed firmly together over the chest; keep squeezing them throughout.',
    'ادفع دمبلين متلاصقين بقوة فوق الصدر، واستمر في ضغطهما على بعضهما طوال الحركة.'),

  // ── Cable ──
  ex('low-to-high-cable-fly', 'Low-to-High Cable Fly', 'التفتيح بالكابل من الأسفل للأعلى', 'chest', ['shoulders'], 'cable', 'isolation', 'beginner',
    'With pulleys set low, bring the handles up and together in front of the upper chest.',
    'مع بكرات منخفضة، اسحب المقبضين للأعلى حتى يلتقيا أمام أعلى الصدر.'),
  ex('standing-cable-chest-press', 'Standing Cable Chest Press', 'ضغط الصدر بالكابل واقفاً', 'chest', ['triceps', 'shoulders'], 'cable', 'compound', 'beginner',
    'Facing away from the stack in a staggered stance, press both handles forward to straight arms.',
    'بظهرك للجهاز وقدم أمام الأخرى، ادفع المقبضين للأمام حتى تستقيم الذراعان.'),
  ex('single-arm-cable-chest-press', 'Single-Arm Cable Chest Press', 'ضغط الصدر بالكابل بذراع واحدة', 'chest', ['triceps', 'shoulders', 'abs'], 'cable', 'compound', 'intermediate',
    'Press one handle forward while bracing the core so the torso does not twist.',
    'ادفع مقبضاً واحداً للأمام مع شدّ البطن حتى لا يلتف الجذع.'),

  // ── Machine ──
  ex('incline-machine-chest-press', 'Incline Machine Chest Press', 'ضغط الصدر المائل بالجهاز', 'chest', ['triceps', 'shoulders'], 'machine', 'compound', 'beginner',
    'On the incline press machine, push the handles up and forward, then return slowly.',
    'على جهاز الضغط المائل، ادفع المقبضين للأعلى والأمام ثم أعدهما ببطء.'),
  ex('decline-machine-chest-press', 'Decline Machine Chest Press', 'ضغط الصدر المنحدر بالجهاز', 'chest', ['triceps'], 'machine', 'compound', 'beginner',
    'On the decline press machine, press the handles down and forward to straight arms.',
    'على جهاز الضغط المنحدر، ادفع المقبضين للأمام والأسفل حتى تستقيم الذراعان.'),

  // ── Smith machine ──
  ex('smith-bench-press', 'Smith Machine Bench Press', 'ضغط البنش بجهاز سميث', 'chest', ['triceps', 'shoulders'], 'smith', 'compound', 'beginner',
    'Set a flat bench under the Smith bar, lower it to mid-chest and press up along the fixed path.',
    'ضع مقعداً مستوياً تحت بار سميث، وأنزله إلى منتصف الصدر ثم ادفعه على مساره الثابت.'),
  ex('smith-incline-press', 'Smith Machine Incline Press', 'الضغط المائل بجهاز سميث', 'chest', ['triceps', 'shoulders'], 'smith', 'compound', 'beginner',
    'On an incline bench under the Smith bar, lower to the upper chest and press up.',
    'على مقعد مائل تحت بار سميث، أنزل إلى أعلى الصدر ثم ادفع للأعلى.'),

  // ── Bodyweight ──
  ex('incline-push-up', 'Incline Push-Up', 'الضغط بيدين على مرتفع', 'chest', ['triceps', 'shoulders'], 'bodyweight', 'compound', 'beginner',
    'Hands on a bench or box, body straight, lower the chest to the edge and push back up. Easier than a floor push-up.',
    'اليدان على مقعد أو صندوق والجسم مستقيم، أنزل الصدر نحو الحافة ثم ادفع. أسهل من الضغط على الأرض.'),
  ex('decline-push-up', 'Decline Push-Up', 'الضغط بقدمين مرتفعتين', 'chest', ['shoulders', 'triceps'], 'bodyweight', 'compound', 'intermediate',
    'Feet on a bench, hands on the floor, lower the chest and push up; works the upper chest more.',
    'القدمان على مقعد واليدان على الأرض، أنزل الصدر ثم ادفع. يركّز أكثر على أعلى الصدر.'),
  ex('wide-push-up', 'Wide Push-Up', 'الضغط بقبضة عريضة', 'chest', ['shoulders', 'triceps'], 'bodyweight', 'compound', 'beginner',
    'A push-up with hands wider than the shoulders, elbows travelling out to the sides.',
    'ضغط باليدين أعرض من الكتفين، مع اتجاه المرفقين إلى الجانبين.'),

  // ── Resistance bands ──
  ex('band-chest-press', 'Resistance Band Chest Press', 'ضغط الصدر بالمطاط', 'chest', ['triceps', 'shoulders'], 'bands', 'compound', 'beginner',
    'With the band anchored behind you at chest height, press both handles forward to straight arms.',
    'مع تثبيت المطاط خلفك بمستوى الصدر، ادفع المقبضين للأمام حتى تستقيم الذراعان.'),
  ex('band-chest-fly', 'Resistance Band Chest Fly', 'التفتيح بالمطاط', 'chest', ['shoulders'], 'bands', 'isolation', 'beginner',
    'With the band anchored behind you, bring the arms together in front of the chest in a wide arc.',
    'مع تثبيت المطاط خلفك، اضمم الذراعين أمام الصدر في قوس واسع.'),
  ex('band-push-up', 'Band-Resisted Push-Up', 'الضغط بمقاومة المطاط', 'chest', ['triceps', 'shoulders'], 'bands', 'compound', 'intermediate',
    'A push-up with a band across the upper back, held under each hand, so the top of the movement is harder.',
    'ضغط مع مطاط يمر على أعلى الظهر وطرفاه تحت اليدين، فيصبح أعلى الحركة أصعب.'),
];
