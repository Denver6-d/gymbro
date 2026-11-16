/** Library expansion — triceps (migration v9). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const TRICEPS: SeedExercise[] = [
  // ── Barbell ──
  ex('jm-press', 'JM Press', 'ضغط JM', 'triceps', ['chest'], 'barbell', 'compound', 'advanced',
    'A hybrid of close-grip press and skull crusher: lower the bar toward the upper chest by bending the elbows forward, then press up.',
    'مزيج من الضغط الضيق وتمديد الترايسبس: أنزل البار نحو أعلى الصدر بثني المرفقين للأمام، ثم ادفع للأعلى.'),
  ex('ez-bar-overhead-extension', 'EZ-Bar Overhead Triceps Extension', 'تمديد الترايسبس فوق الرأس ببار EZ', 'triceps', [], 'barbell', 'isolation', 'intermediate',
    'Seated, lower an EZ bar behind the head by bending the elbows, then extend the arms overhead.',
    'جالساً، أنزل بار EZ خلف الرأس بثني المرفقين، ثم مدّ الذراعين فوق الرأس.'),

  // ── Dumbbell ──
  ex('dumbbell-kickback', 'Dumbbell Triceps Kickback', 'رفس الترايسبس بالدمبل', 'triceps', [], 'dumbbell', 'isolation', 'beginner',
    'Hinged forward with the upper arm parallel to the floor, straighten the elbow to push the dumbbell back.',
    'منحنياً للأمام وأعلى الذراع موازٍ للأرض، مدّ المرفق لدفع الدمبل للخلف.'),
  ex('dumbbell-skull-crusher', 'Dumbbell Skull Crusher', 'تمديد الترايسبس مستلقياً بالدمبل', 'triceps', [], 'dumbbell', 'isolation', 'beginner',
    'Lying on a bench, lower two dumbbells beside the head by bending the elbows, then extend.',
    'مستلقياً على مقعد، أنزل دمبلين بجانب الرأس بثني المرفقين، ثم مدّ الذراعين.'),
  ex('tate-press', 'Tate Press', 'ضغط تيت', 'triceps', ['chest'], 'dumbbell', 'isolation', 'intermediate',
    'Lying with dumbbells over the chest, bend the elbows out so the dumbbells touch the chest, then extend.',
    'مستلقياً والدمبلان فوق الصدر، اثنِ المرفقين للخارج حتى يلمس الدمبلان الصدر، ثم مدّ الذراعين.'),
  ex('single-arm-overhead-extension', 'Single-Arm Overhead Dumbbell Extension', 'تمديد الترايسبس فوق الرأس بذراع واحدة', 'triceps', [], 'dumbbell', 'isolation', 'beginner',
    'Holding one dumbbell overhead, lower it behind the head and extend the arm straight again.',
    'امسك دمبلاً واحداً فوق الرأس، وأنزله خلف الرأس ثم مدّ الذراع مستقيمة من جديد.'),

  // ── Cable ──
  ex('overhead-cable-triceps-extension', 'Overhead Cable Triceps Extension', 'تمديد الترايسبس فوق الرأس بالكابل', 'triceps', [], 'cable', 'isolation', 'beginner',
    'Facing away from the pulley with the rope behind the head, extend the arms forward and up.',
    'بظهرك للبكرة والحبل خلف الرأس، مدّ الذراعين للأمام والأعلى.'),
  ex('reverse-grip-pushdown', 'Reverse-Grip Triceps Pushdown', 'دفع الترايسبس بقبضة معكوسة', 'triceps', ['forearms'], 'cable', 'isolation', 'beginner',
    'With palms facing up on a straight bar, push it down until the arms are straight.',
    'وراحتا اليدين للأعلى على بار مستقيم، ادفعه للأسفل حتى تستقيم الذراعان.'),
  ex('cable-triceps-kickback', 'Cable Triceps Kickback', 'رفس الترايسبس بالكابل', 'triceps', [], 'cable', 'isolation', 'beginner',
    'Hinged forward holding a low cable, keep the upper arm still and straighten the elbow back.',
    'منحنياً للأمام وممسكاً كابلاً منخفضاً، ثبّت أعلى الذراع ومدّ المرفق للخلف.'),
  ex('single-arm-cable-pushdown', 'Single-Arm Cable Pushdown', 'دفع الترايسبس بذراع واحدة بالكابل', 'triceps', [], 'cable', 'isolation', 'beginner',
    'With a single handle, push down to a straight arm while the elbow stays at your side.',
    'بمقبض واحد، ادفع للأسفل حتى تستقيم الذراع والمرفق ثابت بجانبك.'),

  // ── Machine ──
  ex('seated-dip-machine', 'Seated Dip Machine', 'جهاز الغطس جالساً', 'triceps', ['chest', 'shoulders'], 'machine', 'compound', 'beginner',
    'Seated, push the handles down until the arms are straight, then let them rise slowly.',
    'جالساً، ادفع المقبضين للأسفل حتى تستقيم الذراعان، ثم دعهما يرتفعان ببطء.'),
  ex('machine-triceps-extension', 'Machine Triceps Extension', 'جهاز تمديد الترايسبس', 'triceps', [], 'machine', 'isolation', 'beginner',
    'Arms on the pad with elbows at the pivot, extend the handles down and return slowly.',
    'الذراعان على الوسادة والمرفقان على محور الجهاز، مدّ المقبضين للأسفل ثم عد ببطء.'),

  // ── Smith machine ──
  ex('smith-close-grip-press', 'Smith Machine Close-Grip Press', 'الضغط بقبضة ضيقة بجهاز سميث', 'triceps', ['chest', 'shoulders'], 'smith', 'compound', 'beginner',
    'On a flat bench under the Smith bar, hands shoulder-width, lower to the lower chest with elbows close and press up.',
    'على مقعد مستوٍ تحت بار سميث واليدان بعرض الكتفين، أنزل إلى أسفل الصدر والمرفقان قريبان، ثم ادفع.'),

  // ── Bodyweight ──
  ex('triceps-dip', 'Parallel Bar Triceps Dip', 'المتوازي للترايسبس', 'triceps', ['chest', 'shoulders'], 'bodyweight', 'compound', 'intermediate',
    'On parallel bars with the torso upright, lower until the elbows reach about 90° and push back up.',
    'على المتوازي والجذع مستقيم، انزل حتى تصل زاوية المرفقين إلى نحو 90° ثم ادفع للأعلى.'),
  ex('diamond-push-up', 'Diamond Push-Up', 'الضغط الماسي', 'triceps', ['chest', 'shoulders'], 'bodyweight', 'compound', 'intermediate',
    'A push-up with the hands together under the chest, thumbs and index fingers forming a diamond.',
    'ضغط واليدان متلاصقتان تحت الصدر، والإبهامان والسبابتان تشكّل معاً شكل ماسة.'),

  // ── Resistance bands ──
  ex('band-triceps-pushdown', 'Resistance Band Triceps Pushdown', 'دفع الترايسبس بالمطاط', 'triceps', [], 'bands', 'isolation', 'beginner',
    'With the band anchored high, push it down to straight arms keeping the elbows at your sides.',
    'مع تثبيت المطاط في الأعلى، ادفعه للأسفل حتى تستقيم الذراعان مع بقاء المرفقين بجانبك.'),
  ex('band-overhead-triceps-extension', 'Resistance Band Overhead Extension', 'تمديد الترايسبس فوق الرأس بالمطاط', 'triceps', [], 'bands', 'isolation', 'beginner',
    'Standing on the band with hands behind the head, extend the arms straight overhead.',
    'واقفاً على المطاط واليدان خلف الرأس، مدّ الذراعين مستقيمتين فوق الرأس.'),
];
