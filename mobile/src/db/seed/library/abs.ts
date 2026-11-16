/** Library expansion — abs & core (migration v11). Ids are permanent. */
import { ex, type SeedExercise } from '../exercises';

export const ABS: SeedExercise[] = [
  // ── Bodyweight ──
  ex('sit-up', 'Sit-Up', 'تمرين الجلوس', 'abs', [], 'bodyweight', 'isolation', 'beginner',
    'Lying with knees bent and feet anchored, curl the torso all the way up and lower slowly.',
    'مستلقياً والركبتان مثنيتان والقدمان مثبتتان، ارفع الجذع حتى الجلوس ثم انزل ببطء.'),
  ex('bicycle-crunch', 'Bicycle Crunch', 'كرنش الدراجة', 'abs', [], 'bodyweight', 'isolation', 'beginner',
    'Bring one elbow toward the opposite knee while extending the other leg, alternating sides in a pedalling motion.',
    'قرّب أحد المرفقين من الركبة المعاكسة مع مدّ الساق الأخرى، وبدّل الجانبين كحركة الدراجة.'),
  ex('reverse-crunch', 'Reverse Crunch', 'الكرنش العكسي', 'abs', [], 'bodyweight', 'isolation', 'beginner',
    'Lying on your back with knees bent, curl the hips off the floor toward the chest and lower slowly.',
    'مستلقياً على ظهرك والركبتان مثنيتان، ارفع الحوض عن الأرض نحو الصدر ثم أنزله ببطء.'),
  ex('lying-leg-raise', 'Lying Leg Raise', 'رفع الساقين مستلقياً', 'abs', [], 'bodyweight', 'isolation', 'beginner',
    'Lying flat with the lower back pressed down, raise straight legs to vertical and lower without touching the floor.',
    'مستلقياً وأسفل الظهر ملتصق بالأرض، ارفع الساقين مستقيمتين حتى الوضع العمودي ثم أنزلهما دون لمس الأرض.'),
  ex('mountain-climber', 'Mountain Climber', 'متسلق الجبال', 'abs', ['shoulders', 'quads'], 'bodyweight', 'compound', 'beginner',
    'In a push-up position, drive the knees toward the chest one after the other at a steady pace.',
    'في وضع الضغط، قرّب الركبتين من الصدر واحدة تلو الأخرى بإيقاع ثابت.'),
  ex('dead-bug', 'Dead Bug', 'الحشرة الميتة (ديد بغ)', 'abs', [], 'bodyweight', 'isolation', 'beginner',
    'On your back with arms and knees up, lower the opposite arm and leg slowly while keeping the lower back flat.',
    'على ظهرك والذراعان والركبتان للأعلى، أنزل الذراع والساق المتعاكستين ببطء مع إبقاء أسفل الظهر ملتصقاً.'),
  ex('v-up', 'V-Up', 'تمرين الطي (V-Up)', 'abs', [], 'bodyweight', 'isolation', 'intermediate',
    'From lying flat, lift the torso and straight legs at the same time to touch the toes, then lower.',
    'من الاستلقاء، ارفع الجذع والساقين المستقيمتين معاً لتلمس أصابع القدمين، ثم انزل.'),
  ex('hanging-knee-raise', 'Hanging Knee Raise', 'رفع الركبتين معلقاً', 'abs', ['forearms'], 'bodyweight', 'isolation', 'beginner',
    'Hanging from a bar, pull the knees up toward the chest without swinging and lower slowly.',
    'معلقاً بالبار، ارفع الركبتين نحو الصدر دون تأرجح ثم أنزلهما ببطء.'),

  // ── Machine ──
  ex('captains-chair-knee-raise', "Captain's Chair Knee Raise", 'رفع الركبتين على كرسي القبطان', 'abs', [], 'machine', 'isolation', 'beginner',
    'Forearms on the pads and back against the rest, raise the knees toward the chest and lower slowly.',
    'الساعدان على الوسادتين والظهر مستند، ارفع الركبتين نحو الصدر ثم أنزلهما ببطء.'),
  ex('ab-crunch-machine', 'Ab Crunch Machine', 'جهاز الكرنش', 'abs', [], 'machine', 'isolation', 'beginner',
    'Seated in the machine, curl the torso forward against the resistance and return slowly.',
    'جالساً في الجهاز، اثنِ الجذع للأمام ضد المقاومة ثم عد ببطء.'),
  ex('rotary-torso-machine', 'Rotary Torso Machine', 'جهاز تدوير الجذع', 'abs', [], 'machine', 'isolation', 'beginner',
    'Seated with the chest against the pad, rotate the torso to one side under control, then switch sides.',
    'جالساً والصدر على الوسادة، لُفّ الجذع إلى جانب بتحكم، ثم بدّل الجانب.'),

  // ── Cable ──
  ex('pallof-press', 'Pallof Press', 'ضغط بالوف', 'abs', ['shoulders'], 'cable', 'isolation', 'beginner',
    'Side-on to a cable at chest height, press the handle straight out and resist the pull that tries to rotate you.',
    'بجانبك إلى كابل بمستوى الصدر، ادفع المقبض أمامك مستقيماً وقاوم الشد الذي يحاول تدويرك.'),
  ex('cable-woodchopper', 'Cable Woodchopper', 'الحطّاب بالكابل', 'abs', ['shoulders'], 'cable', 'compound', 'intermediate',
    'Pull the handle diagonally across the body from high to low (or low to high), rotating through the torso.',
    'اسحب المقبض قُطرياً عبر الجسم من الأعلى للأسفل أو العكس، مع تدوير الجذع.'),
  ex('cable-reverse-crunch', 'Cable Reverse Crunch', 'الكرنش العكسي بالكابل', 'abs', [], 'cable', 'isolation', 'intermediate',
    'Lying with the cable attached to the feet, curl the knees and hips toward the chest against the cable.',
    'مستلقياً والكابل مثبت بالقدمين، قرّب الركبتين والحوض من الصدر ضد مقاومة الكابل.'),

  // ── Dumbbell ──
  ex('weighted-russian-twist', 'Weighted Russian Twist', 'اللف الروسي بالوزن', 'abs', [], 'dumbbell', 'isolation', 'beginner',
    'Seated leaning back with feet raised, rotate a dumbbell from one side of the hips to the other.',
    'جالساً مائلاً للخلف والقدمان مرفوعتان، حرّك دمبلاً من جانب الورك إلى الجانب الآخر.'),
  ex('dumbbell-side-bend', 'Dumbbell Side Bend', 'الميل الجانبي بالدمبل', 'abs', [], 'dumbbell', 'isolation', 'beginner',
    'Holding a dumbbell in one hand, bend sideways toward it and return using the opposite side of the waist.',
    'امسك دمبلاً بيد واحدة، ومِل نحوه جانبياً ثم عد باستخدام الجانب المقابل من الخصر.'),
  ex('weighted-decline-sit-up', 'Weighted Decline Sit-Up', 'الجلوس على مقعد منحدر بالوزن', 'abs', [], 'dumbbell', 'isolation', 'intermediate',
    'On a decline bench holding a dumbbell at the chest, curl up to sitting and lower slowly.',
    'على مقعد منحدر ممسكاً دمبلاً على الصدر، ارفع الجذع حتى الجلوس ثم انزل ببطء.'),

  // ── Resistance bands ──
  ex('band-pallof-press', 'Resistance Band Pallof Press', 'ضغط بالوف بالمطاط', 'abs', ['shoulders'], 'bands', 'isolation', 'beginner',
    'Side-on to a band anchored at chest height, press it straight out and hold without letting the torso rotate.',
    'بجانبك إلى مطاط مثبت بمستوى الصدر، ادفعه أمامك مستقيماً واثبت دون أن يلتف الجذع.'),
  ex('kneeling-band-crunch', 'Kneeling Band Crunch', 'الكرنش جاثياً بالمطاط', 'abs', [], 'bands', 'isolation', 'beginner',
    'Kneeling with the band anchored overhead, crunch the ribs toward the hips against the band.',
    'جاثياً والمطاط مثبت فوقك، قرّب الأضلاع من الحوض ضد شد المطاط.'),

  // ── Other ──
  ex('stability-ball-crunch', 'Stability Ball Crunch', 'الكرنش على كرة التوازن', 'abs', [], 'other', 'isolation', 'beginner',
    'Lying with the lower back on a stability ball, curl the torso up and lower slowly with control.',
    'مستلقياً وأسفل ظهرك على كرة التوازن، ارفع الجذع ثم أنزله ببطء وتحكم.'),
];
