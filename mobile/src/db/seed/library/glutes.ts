/** Library expansion — glutes (migration v14). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const GLUTES: SeedExercise[] = [
  // ── Barbell ──
  ex('barbell-glute-bridge', 'Barbell Glute Bridge', 'جسر المؤخرة بالبار', 'glutes', ['hamstrings'], 'barbell', 'isolation', 'intermediate',
    'Lying on the floor with a padded bar over the hips, drive the hips up until the body is straight from knees to shoulders.',
    'مستلقياً على الأرض وبار مبطّن فوق الورك، ادفع الورك للأعلى حتى يستقيم الجسم من الركبتين إلى الكتفين.'),
  ex('sumo-deadlift', 'Sumo Deadlift', 'الرفعة الميتة سومو', 'glutes', ['quads', 'hamstrings', 'back'], 'barbell', 'compound', 'advanced',
    'With a wide stance and hands inside the knees, push the floor away and lock the hips out at the top.',
    'بوقفة عريضة واليدان داخل الركبتين، ادفع الأرض بقدميك وافرد الورك كاملاً في الأعلى.'),
  ex('b-stance-hip-thrust', 'B-Stance Barbell Hip Thrust', 'دفع الورك بوضعية B بالبار', 'glutes', ['hamstrings'], 'barbell', 'compound', 'intermediate',
    'A hip thrust with most of the weight on one leg and the other foot slightly forward for balance.',
    'دفع الورك مع وضع معظم الثقل على ساق واحدة والقدم الأخرى متقدمة قليلاً للتوازن.'),

  // ── Dumbbell ──
  ex('dumbbell-hip-thrust', 'Dumbbell Hip Thrust', 'دفع الورك بالدمبل', 'glutes', ['hamstrings'], 'dumbbell', 'compound', 'beginner',
    'Upper back on a bench and a dumbbell on the hips, drive the hips up and squeeze the glutes at the top.',
    'أعلى الظهر على مقعد والدمبل على الورك، ادفع الورك للأعلى واشدد المؤخرة في القمة.'),
  ex('single-leg-dumbbell-hip-thrust', 'Single-Leg Dumbbell Hip Thrust', 'دفع الورك بساق واحدة بالدمبل', 'glutes', ['hamstrings'], 'dumbbell', 'compound', 'intermediate',
    'A hip thrust on one leg with a dumbbell on the working hip, the other leg held up.',
    'دفع الورك على ساق واحدة والدمبل على جهة الساق العاملة، والساق الأخرى مرفوعة.'),
  ex('dumbbell-curtsy-lunge', 'Dumbbell Curtsy Lunge', 'طعن الانحناءة بالدمبل (كيرتسي)', 'glutes', ['quads'], 'dumbbell', 'compound', 'beginner',
    'Holding dumbbells, step one leg diagonally behind the other and lower, then return to standing.',
    'ممسكاً دمبلين، أرجع ساقاً قُطرياً خلف الأخرى وانزل، ثم عد واقفاً.'),
  ex('dumbbell-sumo-squat', 'Dumbbell Sumo Squat', 'سكوات سومو بالدمبل', 'glutes', ['quads'], 'dumbbell', 'compound', 'beginner',
    'Wide stance with toes out, holding one dumbbell between the legs, squat down and stand up.',
    'بوقفة عريضة وأصابع القدمين للخارج، ممسكاً دمبلاً بين الساقين، انزل في سكوات ثم قف.'),

  // ── Cable ──
  ex('cable-hip-abduction', 'Cable Hip Abduction', 'تبعيد الورك بالكابل', 'glutes', [], 'cable', 'isolation', 'beginner',
    'With an ankle strap on a low pulley, move the outer leg out to the side and return slowly.',
    'مع حزام كاحل على بكرة منخفضة، حرّك الساق البعيدة إلى الجانب ثم أعدها ببطء.'),
  ex('cable-sumo-squat', 'Cable Sumo Squat', 'سكوات سومو بالكابل', 'glutes', ['quads'], 'cable', 'compound', 'beginner',
    'Standing wide over a low pulley holding the handle between the legs, squat down and stand up.',
    'بوقفة عريضة فوق بكرة منخفضة والمقبض بين الساقين، انزل في سكوات ثم قف.'),

  // ── Machine ──
  ex('hip-thrust-machine', 'Hip Thrust Machine', 'جهاز دفع الورك', 'glutes', ['hamstrings'], 'machine', 'compound', 'beginner',
    'Seated in the machine with the belt or pad over the hips, drive the hips up and lower slowly.',
    'جالساً في الجهاز والحزام أو الوسادة على الورك، ادفع الورك للأعلى ثم أنزله ببطء.'),
  ex('glute-kickback-machine', 'Glute Kickback Machine', 'جهاز رفس المؤخرة', 'glutes', ['hamstrings'], 'machine', 'isolation', 'beginner',
    'In the kickback machine, push one leg back against the pad until the hip is extended, then return.',
    'في جهاز الرفس، ادفع ساقاً للخلف ضد الوسادة حتى يمتد الورك، ثم عد.'),
  ex('reverse-hyperextension', 'Reverse Hyperextension', 'التمديد العكسي (ريفرس هايبر)', 'glutes', ['hamstrings', 'back'], 'machine', 'isolation', 'intermediate',
    'Lying face down on the reverse-hyper bench, swing the legs up to body height using the glutes and lower.',
    'منبطحاً على جهاز التمديد العكسي، ارفع الساقين حتى مستوى الجسم بالمؤخرة ثم أنزلهما.'),

  // ── Smith machine ──
  ex('smith-hip-thrust', 'Smith Machine Hip Thrust', 'دفع الورك بجهاز سميث', 'glutes', ['hamstrings'], 'smith', 'compound', 'beginner',
    'Upper back on a bench under the Smith bar resting on the hips, drive the hips up along the track.',
    'أعلى الظهر على مقعد تحت بار سميث المستقر على الورك، ادفع الورك للأعلى على المسار.'),
  ex('smith-reverse-lunge', 'Smith Machine Reverse Lunge', 'الطعن للخلف بجهاز سميث', 'glutes', ['quads', 'hamstrings'], 'smith', 'compound', 'beginner',
    'Under the Smith bar, step one leg back and lower, leaning slightly forward to load the glutes, then rise.',
    'تحت بار سميث، أرجع ساقاً للخلف وانزل مع ميل خفيف للأمام لتحميل المؤخرة، ثم اصعد.'),

  // ── Bodyweight ──
  ex('single-leg-glute-bridge', 'Single-Leg Glute Bridge', 'جسر المؤخرة بساق واحدة', 'glutes', ['hamstrings'], 'bodyweight', 'isolation', 'beginner',
    'Lying on your back with one foot on the floor and the other leg up, drive the hips up and lower slowly.',
    'مستلقياً على ظهرك وقدم على الأرض والساق الأخرى مرفوعة، ادفع الورك للأعلى ثم أنزله ببطء.'),
  ex('donkey-kick', 'Donkey Kick', 'الرفسة الخلفية (دونكي كيك)', 'glutes', ['hamstrings'], 'bodyweight', 'isolation', 'beginner',
    'On hands and knees, push one bent leg up toward the ceiling without arching the lower back.',
    'على اليدين والركبتين، ادفع ساقاً مثنية نحو السقف دون تقويس أسفل الظهر.'),
  ex('fire-hydrant', 'Fire Hydrant', 'صنبور الحريق (فاير هايدرنت)', 'glutes', [], 'bodyweight', 'isolation', 'beginner',
    'On hands and knees, lift one bent leg out to the side to hip height and lower slowly.',
    'على اليدين والركبتين، ارفع ساقاً مثنية إلى الجانب حتى مستوى الورك ثم أنزلها ببطء.'),
  ex('frog-pump', 'Frog Pump', 'ضخ الضفدع (فروغ بامب)', 'glutes', [], 'bodyweight', 'isolation', 'beginner',
    'Lying on your back with the soles of the feet together and knees out, thrust the hips up in quick reps.',
    'مستلقياً على ظهرك وباطنا القدمين متلاصقان والركبتان للخارج، ادفع الورك للأعلى بتكرارات سريعة.'),

  // ── Resistance bands ──
  ex('banded-glute-bridge', 'Banded Glute Bridge', 'جسر المؤخرة بالمطاط', 'glutes', ['hamstrings'], 'bands', 'isolation', 'beginner',
    'With a mini band above the knees, bridge the hips up while pushing the knees out against the band.',
    'مع مطاط صغير فوق الركبتين، ارفع الورك مع دفع الركبتين للخارج ضد المطاط.'),
  ex('banded-clamshell', 'Banded Clamshell', 'المحارة بالمطاط (كلامشل)', 'glutes', [], 'bands', 'isolation', 'beginner',
    'Lying on your side with knees bent and a band above them, open the top knee like a shell and close slowly.',
    'مستلقياً على جانبك والركبتان مثنيتان والمطاط فوقهما، افتح الركبة العليا كالمحارة ثم أغلقها ببطء.'),
  ex('band-glute-kickback', 'Resistance Band Glute Kickback', 'رفس المؤخرة بالمطاط', 'glutes', ['hamstrings'], 'bands', 'isolation', 'beginner',
    'With a band around the foot, push one leg straight back against the band and return slowly.',
    'مع مطاط حول القدم، ادفع ساقاً للخلف مستقيمة ضد الشد ثم أعدها ببطء.'),
];
