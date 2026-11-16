/** Library expansion — back (migration v6). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const BACK: SeedExercise[] = [
  // ── Barbell ──
  ex('pendlay-row', 'Pendlay Row', 'التجديف بندلي', 'back', ['biceps', 'forearms'], 'barbell', 'compound', 'intermediate',
    'Torso parallel to the floor, row the bar explosively from the floor to the lower chest; reset it on the floor each rep.',
    'الجذع موازٍ للأرض، اسحب البار بقوة من الأرض إلى أسفل الصدر، وأعده إلى الأرض في كل تكرار.'),
  ex('underhand-barbell-row', 'Underhand Barbell Row', 'التجديف بالبار بقبضة معكوسة', 'back', ['biceps'], 'barbell', 'compound', 'intermediate',
    'Bent over with palms facing up, row the bar to the lower stomach keeping the elbows close.',
    'منحنياً وراحتا اليدين للأعلى، اسحب البار إلى أسفل البطن مع إبقاء المرفقين قريبين.'),
  ex('rack-pull', 'Rack Pull', 'السحب من الحامل (راك بول)', 'back', ['glutes', 'hamstrings', 'forearms'], 'barbell', 'compound', 'intermediate',
    'A deadlift from pins set around knee height: drive the hips forward to stand tall, then lower to the pins.',
    'رفعة ميتة من حامل بمستوى الركبة تقريباً: ادفع الورك للأمام حتى تقف مستقيماً، ثم أنزل البار إلى الحامل.'),
  ex('barbell-shrug', 'Barbell Shrug', 'ترفيع الكتفين بالبار', 'back', ['forearms'], 'barbell', 'isolation', 'beginner',
    'Holding the bar at arm’s length, lift the shoulders straight up toward the ears, pause, and lower.',
    'امسك البار والذراعان ممدودتان، وارفع الكتفين مباشرة نحو الأذنين، توقف لحظة، ثم أنزلهما.'),

  // ── Dumbbell ──
  ex('chest-supported-dumbbell-row', 'Chest-Supported Dumbbell Row', 'التجديف بالدمبل مستنداً على مقعد مائل', 'back', ['biceps', 'shoulders'], 'dumbbell', 'compound', 'beginner',
    'Lying face down on an incline bench, row both dumbbells up until the elbows pass the torso.',
    'مستلقياً على بطنك فوق مقعد مائل، اسحب الدمبلين للأعلى حتى يتجاوز المرفقان الجذع.'),
  ex('bent-over-dumbbell-row', 'Bent-Over Dumbbell Row', 'التجديف بالدمبلين منحنياً', 'back', ['biceps'], 'dumbbell', 'compound', 'beginner',
    'Hinged forward with a flat back, row two dumbbells to the sides of the waist and lower slowly.',
    'منحنياً للأمام بظهر مستقيم، اسحب دمبلين إلى جانبي الخصر ثم أنزلهما ببطء.'),
  ex('renegade-row', 'Renegade Row', 'تجديف الرينيغيد', 'back', ['abs', 'biceps', 'shoulders'], 'dumbbell', 'compound', 'advanced',
    'In a push-up position on two dumbbells, row one to the hip without rotating the hips, then alternate.',
    'في وضع الضغط على دمبلين، اسحب أحدهما إلى الورك دون أن يلتف الحوض، ثم بدّل.'),

  // ── Cable ──
  ex('close-grip-lat-pulldown', 'Close-Grip Lat Pulldown', 'السحب الأمامي بقبضة ضيقة', 'back', ['biceps'], 'cable', 'compound', 'beginner',
    'Using a narrow V-handle, pull to the upper chest keeping the elbows close to the body.',
    'باستخدام مقبض ضيق على شكل V، اسحب إلى أعلى الصدر مع إبقاء المرفقين قريبين من الجسم.'),
  ex('reverse-grip-lat-pulldown', 'Reverse-Grip Lat Pulldown', 'السحب الأمامي بقبضة معكوسة', 'back', ['biceps'], 'cable', 'compound', 'beginner',
    'With palms facing you at shoulder width, pull the bar to the upper chest and squeeze the lats.',
    'وراحتا اليدين نحوك بعرض الكتفين، اسحب البار إلى أعلى الصدر واشدد عضلات الظهر.'),
  ex('single-arm-cable-row', 'Single-Arm Cable Row', 'التجديف بالكابل بذراع واحدة', 'back', ['biceps'], 'cable', 'compound', 'beginner',
    'Row one handle to the side of the waist, letting the shoulder reach forward at the start of each rep.',
    'اسحب مقبضاً واحداً إلى جانب الخصر، مع ترك الكتف يمتد للأمام في بداية كل تكرار.'),

  // ── Machine ──
  ex('seated-machine-row', 'Seated Machine Row', 'التجديف بالجهاز جالساً', 'back', ['biceps'], 'machine', 'compound', 'beginner',
    'Chest against the pad, pull the handles back until the elbows pass the torso, then return slowly.',
    'الصدر على الوسادة، اسحب المقبضين للخلف حتى يتجاوز المرفقان الجذع، ثم أعدهما ببطء.'),
  ex('machine-lat-pulldown', 'Machine Lat Pulldown', 'جهاز السحب الأمامي', 'back', ['biceps'], 'machine', 'compound', 'beginner',
    'On the plate-loaded or selectorised pulldown machine, pull the handles down to the shoulders and return slowly.',
    'على جهاز السحب الأمامي بالأقراص أو بالأوزان المدمجة، اسحب المقبضين إلى مستوى الكتفين ثم أعدهما ببطء.'),
  ex('high-row-machine', 'High Row Machine', 'جهاز التجديف العالي', 'back', ['biceps', 'shoulders'], 'machine', 'compound', 'beginner',
    'Pull the handles down and back in an arc toward the lower ribs, squeezing the shoulder blades.',
    'اسحب المقبضين للأسفل والخلف في قوس نحو أسفل الأضلاع، مع ضم لوحي الكتف.'),
  ex('chest-supported-t-bar-row', 'Chest-Supported T-Bar Row', 'التجديف تي بار المسنود', 'back', ['biceps'], 'machine', 'compound', 'intermediate',
    'Chest on the pad of the T-bar machine, row the handles to the chest without lifting off the pad.',
    'الصدر على وسادة جهاز تي بار، اسحب المقبضين إلى الصدر دون أن ترتفع عن الوسادة.'),
  ex('machine-back-extension', 'Machine Back Extension', 'تمديد الظهر بالجهاز', 'back', ['glutes', 'hamstrings'], 'machine', 'isolation', 'beginner',
    'Seated in the machine, extend the torso back against the pad under control, then return.',
    'جالساً في الجهاز، ادفع الجذع للخلف ضد الوسادة بتحكم، ثم عد.'),

  // ── Smith machine ──
  ex('smith-bent-over-row', 'Smith Machine Bent-Over Row', 'التجديف منحنياً بجهاز سميث', 'back', ['biceps'], 'smith', 'compound', 'beginner',
    'Hinged forward with a flat back, row the Smith bar to the lower chest along its fixed path.',
    'منحنياً للأمام بظهر مستقيم، اسحب بار سميث إلى أسفل الصدر على مساره الثابت.'),
  ex('smith-shrug', 'Smith Machine Shrug', 'ترفيع الكتفين بجهاز سميث', 'back', ['forearms'], 'smith', 'isolation', 'beginner',
    'Holding the Smith bar at arm’s length, shrug the shoulders straight up, pause, and lower.',
    'امسك بار سميث والذراعان ممدودتان، وارفع الكتفين مباشرة للأعلى، توقف لحظة، ثم أنزلهما.'),

  // ── Bodyweight ──
  ex('chin-up', 'Chin-Up', 'العقلة بقبضة معكوسة', 'back', ['biceps', 'forearms'], 'bodyweight', 'compound', 'intermediate',
    'Hanging with palms facing you, pull until the chin passes the bar, then lower to straight arms.',
    'معلقاً وراحتا اليدين نحوك، اسحب حتى يتجاوز ذقنك البار، ثم انزل حتى تستقيم الذراعان.'),
  ex('inverted-row', 'Inverted Row', 'التجديف المقلوب', 'back', ['biceps', 'abs'], 'bodyweight', 'compound', 'beginner',
    'Hanging under a low bar with the body straight, pull the chest to the bar and lower slowly.',
    'معلقاً تحت بار منخفض والجسم مستقيم، اسحب صدرك إلى البار ثم انزل ببطء.'),

  // ── Resistance bands ──
  ex('band-lat-pulldown', 'Resistance Band Lat Pulldown', 'السحب الأمامي بالمطاط', 'back', ['biceps'], 'bands', 'compound', 'beginner',
    'With the band anchored high, pull the handles down to the shoulders, leading with the elbows.',
    'مع تثبيت المطاط في الأعلى، اسحب المقبضين إلى مستوى الكتفين بقيادة المرفقين.'),
  ex('band-seated-row', 'Resistance Band Seated Row', 'التجديف بالمطاط جالساً', 'back', ['biceps'], 'bands', 'compound', 'beginner',
    'Seated with the band around your feet, row the handles to the waist and squeeze the shoulder blades.',
    'جالساً والمطاط حول القدمين، اسحب المقبضين إلى الخصر واضمم لوحي الكتف.'),
];
