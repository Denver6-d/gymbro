/** Library expansion — quads (migration v12). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const QUADS: SeedExercise[] = [
  // ── Barbell ──
  ex('barbell-reverse-lunge', 'Barbell Reverse Lunge', 'الطعن للخلف بالبار', 'quads', ['glutes', 'hamstrings'], 'barbell', 'compound', 'intermediate',
    'With the bar on your back, step one leg back and lower until both knees are near 90°, then push up through the front foot.',
    'والبار على ظهرك، أرجع ساقاً للخلف وانزل حتى تقترب الركبتان من 90°، ثم ادفع بالقدم الأمامية.'),
  ex('zercher-squat', 'Zercher Squat', 'سكوات زيرشر', 'quads', ['glutes', 'abs', 'back'], 'barbell', 'compound', 'advanced',
    'Holding the bar in the crook of the elbows, squat down with an upright torso and stand back up.',
    'امسك البار في ثنية المرفقين، وانزل في سكوات والجذع مستقيم، ثم قف.'),
  ex('barbell-box-squat', 'Barbell Box Squat', 'السكوات على صندوق بالبار', 'quads', ['glutes', 'hamstrings'], 'barbell', 'compound', 'intermediate',
    'Squat back until you sit briefly on a box, keep the tension, then drive up.',
    'انزل للخلف حتى تجلس لحظة على صندوق مع الحفاظ على الشد، ثم ادفع للأعلى.'),
  ex('barbell-step-up', 'Barbell Step-Up', 'الصعود على صندوق بالبار', 'quads', ['glutes'], 'barbell', 'compound', 'intermediate',
    'With the bar on your back, step onto a box with one foot and stand up fully, then step down with control.',
    'والبار على ظهرك، اصعد على صندوق بقدم واحدة وقف كاملاً، ثم انزل بتحكم.'),

  // ── Dumbbell ──
  ex('dumbbell-step-up', 'Dumbbell Step-Up', 'الصعود على صندوق بالدمبل', 'quads', ['glutes'], 'dumbbell', 'compound', 'beginner',
    'Holding dumbbells at your sides, step onto a box, drive up through the front leg and step down slowly.',
    'ممسكاً دمبلين بجانبيك، اصعد على صندوق بالدفع من الساق الأمامية ثم انزل ببطء.'),
  ex('dumbbell-reverse-lunge', 'Dumbbell Reverse Lunge', 'الطعن للخلف بالدمبل', 'quads', ['glutes', 'hamstrings'], 'dumbbell', 'compound', 'beginner',
    'Holding dumbbells, step back into a lunge and return to standing through the front foot.',
    'ممسكاً دمبلين، أرجع ساقاً للخلف في وضع الطعن ثم عد واقفاً بالدفع من القدم الأمامية.'),
  ex('dumbbell-squat', 'Dumbbell Squat', 'السكوات بالدمبل', 'quads', ['glutes'], 'dumbbell', 'compound', 'beginner',
    'Holding dumbbells at your sides, squat until the thighs are about parallel and stand up.',
    'ممسكاً دمبلين بجانبيك، انزل حتى يوازي الفخذان الأرض تقريباً ثم قف.'),
  ex('dumbbell-split-squat', 'Dumbbell Split Squat', 'سكوات الطعن الثابت بالدمبل', 'quads', ['glutes'], 'dumbbell', 'compound', 'beginner',
    'In a fixed staggered stance with dumbbells, lower the back knee toward the floor and rise.',
    'بوقفة ثابتة وقدم أمام الأخرى مع دمبلين، أنزل الركبة الخلفية نحو الأرض ثم اصعد.'),

  // ── Cable ──
  ex('cable-squat', 'Cable Squat', 'السكوات بالكابل', 'quads', ['glutes'], 'cable', 'compound', 'beginner',
    'Holding a low cable handle at the chest, squat down leaning slightly back against the pull and stand up.',
    'ممسكاً مقبض كابل منخفض عند الصدر، انزل في سكوات مائلاً قليلاً للخلف ضد الشد ثم قف.'),
  ex('cable-reverse-lunge', 'Cable Reverse Lunge', 'الطعن للخلف بالكابل', 'quads', ['glutes'], 'cable', 'compound', 'beginner',
    'Holding a low cable handle, step back into a lunge and return to standing.',
    'ممسكاً مقبض كابل منخفض، أرجع ساقاً للخلف في وضع الطعن ثم عد واقفاً.'),

  // ── Machine ──
  ex('pendulum-squat', 'Pendulum Squat Machine', 'جهاز البندول سكوات', 'quads', ['glutes'], 'machine', 'compound', 'intermediate',
    'Shoulders under the pads, squat down along the machine’s arc as deep as you control, then drive up.',
    'الكتفان تحت الوسادتين، انزل على قوس الجهاز إلى أعمق نقطة تتحكم بها، ثم ادفع للأعلى.'),
  ex('single-leg-leg-press', 'Single-Leg Leg Press', 'دفع الأرجل بساق واحدة', 'quads', ['glutes'], 'machine', 'compound', 'intermediate',
    'On the leg press with one foot in the middle of the platform, lower under control and press up.',
    'على جهاز دفع الأرجل بقدم واحدة في منتصف المنصة، انزل بتحكم ثم ادفع.'),
  ex('single-leg-extension', 'Single-Leg Extension', 'تمديد الساق الواحدة', 'quads', [], 'machine', 'isolation', 'beginner',
    'On the leg extension machine, straighten one leg fully, pause, and lower slowly.',
    'على جهاز تمديد الأرجل، مدّ ساقاً واحدة كاملاً، توقف لحظة، ثم أنزلها ببطء.'),
  ex('belt-squat', 'Belt Squat Machine', 'جهاز سكوات الحزام', 'quads', ['glutes'], 'machine', 'compound', 'beginner',
    'With the load attached to a hip belt, squat down with an upright torso and stand up, sparing the spine.',
    'والثقل مثبت بحزام على الورك، انزل في سكوات والجذع مستقيم ثم قف، دون حمل على العمود الفقري.'),

  // ── Smith machine ──
  ex('smith-split-squat', 'Smith Machine Split Squat', 'سكوات الطعن الثابت بجهاز سميث', 'quads', ['glutes'], 'smith', 'compound', 'beginner',
    'Under the Smith bar in a staggered stance, lower the back knee toward the floor and drive up.',
    'تحت بار سميث بوقفة قدم أمام الأخرى، أنزل الركبة الخلفية نحو الأرض ثم ادفع.'),
  ex('smith-front-squat', 'Smith Machine Front Squat', 'السكوات الأمامي بجهاز سميث', 'quads', ['glutes'], 'smith', 'compound', 'beginner',
    'With the Smith bar across the front of the shoulders, squat down upright and stand up.',
    'وبار سميث على مقدمة الكتفين، انزل في سكوات والجذع مستقيم ثم قف.'),

  // ── Bodyweight ──
  ex('bodyweight-squat', 'Bodyweight Squat', 'السكوات بوزن الجسم', 'quads', ['glutes'], 'bodyweight', 'compound', 'beginner',
    'Feet shoulder-width apart, sit the hips back and down until the thighs are about parallel, then stand.',
    'القدمان بعرض الكتفين، أرجع الورك للخلف والأسفل حتى يوازي الفخذان الأرض تقريباً، ثم قف.'),
  ex('sissy-squat', 'Sissy Squat', 'سيسي سكوات', 'quads', [], 'bodyweight', 'isolation', 'advanced',
    'Holding a support, rise on the toes and lean back as the knees travel forward and down, then return.',
    'ممسكاً بداعم، ارتفع على أطراف القدمين ومِل للخلف بينما تتقدم الركبتان للأمام والأسفل، ثم عد.'),
  ex('pistol-squat', 'Pistol Squat', 'سكوات الساق الواحدة (بيستول)', 'quads', ['glutes', 'abs'], 'bodyweight', 'compound', 'advanced',
    'On one leg with the other held straight in front, squat all the way down and stand back up.',
    'على ساق واحدة والأخرى ممدودة أمامك، انزل حتى الأسفل ثم قف من جديد.'),
  ex('jump-squat', 'Jump Squat', 'السكوات بالقفز', 'quads', ['glutes', 'calves'], 'bodyweight', 'compound', 'intermediate',
    'Squat down, then jump up explosively and land softly back into the next squat.',
    'انزل في سكوات ثم اقفز للأعلى بقوة، وانزل بنعومة مباشرة في التكرار التالي.'),

  // ── Resistance bands ──
  ex('band-squat', 'Resistance Band Squat', 'السكوات بالمطاط', 'quads', ['glutes'], 'bands', 'compound', 'beginner',
    'Standing on the band with the handles at the shoulders, squat down and stand up against the tension.',
    'واقفاً على المطاط والمقبضان عند الكتفين، انزل في سكوات ثم قف ضد الشد.'),
  ex('band-terminal-knee-extension', 'Band Terminal Knee Extension', 'مدّ الركبة الأخير بالمطاط (TKE)', 'quads', [], 'bands', 'isolation', 'beginner',
    'With a band anchored behind the knee, straighten the slightly bent knee fully against the band.',
    'مع مطاط مثبت خلف الركبة، مدّ الركبة المثنية قليلاً حتى تستقيم تماماً ضد الشد.'),
];
