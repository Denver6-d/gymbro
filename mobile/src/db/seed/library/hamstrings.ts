/** Library expansion — hamstrings (migration v13). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const HAMSTRINGS: SeedExercise[] = [
  // ── Barbell ──
  ex('good-morning', 'Good Morning', 'تمرين صباح الخير (غود مورنينغ)', 'hamstrings', ['glutes', 'back'], 'barbell', 'compound', 'intermediate',
    'Bar on the upper back and knees soft, hinge at the hips with a flat back until you feel the hamstrings stretch, then stand.',
    'والبار على أعلى الظهر والركبتان مرنتان، انحنِ من الورك بظهر مستقيم حتى تشعر بشد الفخذ الخلفي، ثم قف.'),
  ex('stiff-leg-deadlift', 'Stiff-Leg Deadlift', 'الرفعة الميتة بأرجل مستقيمة', 'hamstrings', ['glutes', 'back'], 'barbell', 'compound', 'intermediate',
    'With almost straight legs, lower the bar along the legs by hinging at the hips and return to standing.',
    'بساقين شبه مستقيمتين، أنزل البار بمحاذاة الساقين بالانحناء من الورك، ثم عد واقفاً.'),

  // ── Dumbbell ──
  ex('dumbbell-romanian-deadlift', 'Dumbbell Romanian Deadlift', 'الرفعة الرومانية بالدمبل', 'hamstrings', ['glutes', 'back'], 'dumbbell', 'compound', 'beginner',
    'Holding dumbbells in front of the thighs, push the hips back and lower them along the legs, then stand.',
    'ممسكاً دمبلين أمام الفخذين، أرجع الورك للخلف وأنزلهما بمحاذاة الساقين، ثم قف.'),
  ex('single-leg-dumbbell-rdl', 'Single-Leg Dumbbell Romanian Deadlift', 'الرفعة الرومانية بساق واحدة بالدمبل', 'hamstrings', ['glutes', 'abs'], 'dumbbell', 'compound', 'intermediate',
    'Balancing on one leg, hinge forward as the free leg extends back, lower the dumbbell, then return.',
    'متوازناً على ساق واحدة، انحنِ للأمام بينما تمتد الساق الأخرى للخلف، وأنزل الدمبل ثم عد.'),
  ex('dumbbell-leg-curl', 'Dumbbell Leg Curl', 'ثني الأرجل بالدمبل', 'hamstrings', [], 'dumbbell', 'isolation', 'intermediate',
    'Lying face down with a dumbbell held between the feet, curl the heels toward the glutes and lower slowly.',
    'منبطحاً ودمبل بين القدمين، اثنِ الكعبين نحو المؤخرة ثم أنزلهما ببطء.'),

  // ── Cable ──
  ex('cable-pull-through', 'Cable Pull-Through', 'السحب بين الساقين بالكابل', 'hamstrings', ['glutes'], 'cable', 'compound', 'beginner',
    'Facing away from a low pulley with the rope between the legs, hinge back and then drive the hips forward to stand.',
    'بظهرك لبكرة منخفضة والحبل بين الساقين، انحنِ للخلف ثم ادفع الورك للأمام حتى تقف.'),
  ex('standing-cable-leg-curl', 'Standing Cable Leg Curl', 'ثني الساق واقفاً بالكابل', 'hamstrings', [], 'cable', 'isolation', 'beginner',
    'With an ankle strap on a low pulley, curl one heel toward the glutes and lower slowly.',
    'مع حزام كاحل على بكرة منخفضة، اثنِ الكعب نحو المؤخرة ثم أنزله ببطء.'),
  ex('cable-romanian-deadlift', 'Cable Romanian Deadlift', 'الرفعة الرومانية بالكابل', 'hamstrings', ['glutes'], 'cable', 'compound', 'beginner',
    'Holding a bar on a low pulley, hinge at the hips with soft knees and return to standing.',
    'ممسكاً باراً على بكرة منخفضة، انحنِ من الورك والركبتان مرنتان، ثم عد واقفاً.'),

  // ── Machine ──
  ex('standing-leg-curl-machine', 'Standing Leg Curl Machine', 'جهاز ثني الساق واقفاً', 'hamstrings', [], 'machine', 'isolation', 'beginner',
    'Standing in the machine, curl one heel toward the glutes against the pad and lower slowly.',
    'واقفاً في الجهاز، اثنِ الكعب نحو المؤخرة ضد الوسادة ثم أنزله ببطء.'),
  ex('glute-ham-raise', 'Glute-Ham Raise', 'رفع الفخذ الخلفي والمؤخرة (GHR)', 'hamstrings', ['glutes', 'calves'], 'machine', 'compound', 'advanced',
    'Feet locked in the GHR bench, lower the torso forward under control and curl back up with the hamstrings.',
    'والقدمان مثبتتان في جهاز GHR، أنزل الجذع للأمام بتحكم ثم ارجع للأعلى بثني الفخذ الخلفي.'),

  // ── Smith machine ──
  ex('smith-romanian-deadlift', 'Smith Machine Romanian Deadlift', 'الرفعة الرومانية بجهاز سميث', 'hamstrings', ['glutes'], 'smith', 'compound', 'beginner',
    'Holding the Smith bar in front of the thighs, hinge at the hips to lower it along the legs and stand.',
    'ممسكاً بار سميث أمام الفخذين، انحنِ من الورك لإنزاله بمحاذاة الساقين ثم قف.'),
  ex('smith-good-morning', 'Smith Machine Good Morning', 'صباح الخير بجهاز سميث', 'hamstrings', ['glutes', 'back'], 'smith', 'compound', 'intermediate',
    'Smith bar on the upper back, hinge forward with a flat back and soft knees, then return upright.',
    'وبار سميث على أعلى الظهر، انحنِ للأمام بظهر مستقيم وركبتين مرنتين، ثم عد مستقيماً.'),

  // ── Bodyweight ──
  ex('nordic-hamstring-curl', 'Nordic Hamstring Curl', 'ثني الفخذ الخلفي النوردي', 'hamstrings', [], 'bodyweight', 'isolation', 'advanced',
    'Kneeling with the ankles held down, lower the body forward as slowly as possible, then push back up.',
    'جاثياً والكاحلان مثبتان، أنزل جسمك للأمام أبطأ ما يمكن، ثم ادفع للعودة.'),
  ex('slider-leg-curl', 'Slider Leg Curl', 'ثني الساق بالانزلاق', 'hamstrings', ['glutes'], 'bodyweight', 'isolation', 'intermediate',
    'In a glute-bridge position with heels on sliders or a towel, slide the heels out and curl them back in.',
    'في وضع جسر المؤخرة والكعبان على منزلقات أو منشفة، أبعد الكعبين ثم اسحبهما للداخل.'),
  ex('hamstring-bridge-walkout', 'Hip Bridge Hamstring Walkout', 'مشي الكعبين في وضع الجسر', 'hamstrings', ['glutes'], 'bodyweight', 'isolation', 'intermediate',
    'Holding a glute bridge, walk the heels out in small steps until the legs are nearly straight, then walk back.',
    'في وضع جسر المؤخرة، حرّك الكعبين للأمام بخطوات صغيرة حتى تكاد الساقان تستقيمان، ثم أرجعهما.'),

  // ── Resistance bands ──
  ex('band-lying-leg-curl', 'Resistance Band Lying Leg Curl', 'ثني الساق مستلقياً بالمطاط', 'hamstrings', [], 'bands', 'isolation', 'beginner',
    'Lying face down with a band anchored at the ankles, curl the heels toward the glutes against the band.',
    'منبطحاً والمطاط مثبت عند الكاحلين، اثنِ الكعبين نحو المؤخرة ضد الشد.'),
  ex('band-good-morning', 'Resistance Band Good Morning', 'صباح الخير بالمطاط', 'hamstrings', ['glutes', 'back'], 'bands', 'compound', 'beginner',
    'Standing on the band with it across the upper back (not the neck), hinge forward with a flat back and stand up.',
    'واقفاً على المطاط وهو ممتد على أعلى الظهر (لا على الرقبة)، انحنِ للأمام بظهر مستقيم ثم قف.'),
];
