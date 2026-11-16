/** Library expansion — biceps (migration v8). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const BICEPS: SeedExercise[] = [
  // ── Barbell ──
  ex('ez-bar-curl', 'EZ-Bar Curl', 'ثني الذراعين ببار EZ', 'biceps', ['forearms'], 'barbell', 'isolation', 'beginner',
    'Holding the angled grips of an EZ bar, curl it to the shoulders without swinging and lower slowly.',
    'امسك المقابض المائلة لبار EZ، واثنِ الذراعين حتى الكتفين دون تأرجح، ثم أنزل ببطء.'),
  ex('barbell-drag-curl', 'Barbell Drag Curl', 'الثني بالسحب (دراغ كيرل)', 'biceps', ['forearms'], 'barbell', 'isolation', 'intermediate',
    'Curl the bar while dragging it up along the torso, elbows moving back instead of forward.',
    'اثنِ البار مع سحبه للأعلى بمحاذاة الجذع، والمرفقان يتحركان للخلف لا للأمام.'),
  ex('ez-bar-preacher-curl', 'EZ-Bar Preacher Curl', 'الثني على مقعد سكوت ببار EZ', 'biceps', [], 'barbell', 'isolation', 'beginner',
    'Upper arms on the preacher pad, curl the EZ bar up and lower until the arms are almost straight.',
    'أعلى الذراعين على وسادة سكوت، اثنِ بار EZ للأعلى ثم أنزله حتى تكاد الذراعان تستقيمان.'),

  // ── Dumbbell ──
  ex('incline-dumbbell-curl', 'Incline Dumbbell Curl', 'الثني بالدمبل على مقعد مائل', 'biceps', [], 'dumbbell', 'isolation', 'intermediate',
    'Leaning back on an incline bench with arms hanging, curl the dumbbells without moving the elbows forward.',
    'مستنداً إلى مقعد مائل والذراعان متدليتان، اثنِ الدمبلين دون تحريك المرفقين للأمام.'),
  ex('concentration-curl', 'Concentration Curl', 'ثني التركيز', 'biceps', [], 'dumbbell', 'isolation', 'beginner',
    'Seated, elbow braced against the inner thigh, curl one dumbbell up and squeeze at the top.',
    'جالساً والمرفق مستند إلى داخل الفخذ، اثنِ دمبلاً واحداً للأعلى واشدد في الأعلى.'),
  ex('dumbbell-preacher-curl', 'Dumbbell Preacher Curl', 'الثني على مقعد سكوت بالدمبل', 'biceps', [], 'dumbbell', 'isolation', 'beginner',
    'One arm on the preacher pad, curl the dumbbell up and lower it slowly to almost straight.',
    'ذراع واحدة على وسادة سكوت، اثنِ الدمبل للأعلى ثم أنزله ببطء حتى تكاد تستقيم.'),
  ex('zottman-curl', 'Zottman Curl', 'ثني زوتمان', 'biceps', ['forearms'], 'dumbbell', 'isolation', 'intermediate',
    'Curl up with palms facing up, turn the palms down at the top, and lower slowly with palms down.',
    'اثنِ للأعلى وراحتا اليدين للأعلى، ثم اقلبهما للأسفل في القمة، وأنزل ببطء والراحتان للأسفل.'),
  ex('spider-curl', 'Spider Curl', 'ثني العنكبوت (سبايدر)', 'biceps', [], 'dumbbell', 'isolation', 'intermediate',
    'Lying face down on an incline bench with arms hanging straight down, curl the dumbbells up.',
    'منبطحاً على مقعد مائل والذراعان متدليتان للأسفل، اثنِ الدمبلين للأعلى.'),

  // ── Cable ──
  ex('cable-rope-hammer-curl', 'Cable Rope Hammer Curl', 'ثني المطرقة بالحبل', 'biceps', ['forearms'], 'cable', 'isolation', 'beginner',
    'With a rope on a low pulley and palms facing each other, curl the rope up to the shoulders.',
    'مع حبل على بكرة منخفضة وراحتا اليدين متقابلتان، اثنِ الحبل حتى مستوى الكتفين.'),
  ex('behind-the-body-cable-curl', 'Behind-the-Body Cable Curl', 'الثني بالكابل من خلف الجسم', 'biceps', [], 'cable', 'isolation', 'intermediate',
    'Facing away from a low pulley, arm slightly behind the body, curl the handle forward and up.',
    'بظهرك لبكرة منخفضة والذراع خلف الجسم قليلاً، اثنِ المقبض للأمام والأعلى.'),
  ex('overhead-cable-curl', 'Overhead Cable Curl', 'الثني بالكابل فوق الرأس', 'biceps', [], 'cable', 'isolation', 'intermediate',
    'Between two high pulleys with arms out to the sides, curl both handles toward the head.',
    'بين بكرتين مرتفعتين والذراعان ممدودتان إلى الجانبين، اثنِ المقبضين نحو الرأس.'),

  // ── Machine ──
  ex('machine-preacher-curl', 'Machine Preacher Curl', 'الثني على جهاز سكوت', 'biceps', [], 'machine', 'isolation', 'beginner',
    'Arms on the machine pad, curl the handles up and lower slowly under control.',
    'الذراعان على وسادة الجهاز، اثنِ المقبضين للأعلى ثم أنزلهما ببطء وتحكم.'),
  ex('seated-machine-curl', 'Seated Machine Curl', 'جهاز ثني الذراعين', 'biceps', [], 'machine', 'isolation', 'beginner',
    'Seated in the curl machine with elbows aligned to the pivot, curl the handles up and lower slowly.',
    'جالساً في جهاز الثني والمرفقان على محور الجهاز، اثنِ المقبضين للأعلى ثم أنزلهما ببطء.'),

  // ── Bodyweight ──
  ex('bodyweight-bar-curl', 'Bodyweight Bar Curl', 'ثني الذراعين بوزن الجسم على البار', 'biceps', ['forearms'], 'bodyweight', 'isolation', 'intermediate',
    'Under a low bar with palms up and body straight, curl the forehead toward the bar by bending only the elbows.',
    'تحت بار منخفض وراحتا اليدين للأعلى والجسم مستقيم، قرّب الجبهة من البار بثني المرفقين فقط.'),

  // ── Resistance bands ──
  ex('band-curl', 'Resistance Band Curl', 'ثني الذراعين بالمطاط', 'biceps', ['forearms'], 'bands', 'isolation', 'beginner',
    'Standing on the band, curl the handles to the shoulders and lower slowly against the tension.',
    'واقفاً على المطاط، اثنِ المقبضين حتى الكتفين ثم أنزلهما ببطء مقاوماً الشد.'),
  ex('band-hammer-curl', 'Resistance Band Hammer Curl', 'ثني المطرقة بالمطاط', 'biceps', ['forearms'], 'bands', 'isolation', 'beginner',
    'Standing on the band with palms facing each other, curl the handles up and lower slowly.',
    'واقفاً على المطاط وراحتا اليدين متقابلتان، اثنِ المقبضين للأعلى ثم أنزلهما ببطء.'),
];
