export type HajjRitualId =
  | 'ihram'
  | 'niyyah_talbiyah'
  | 'tawaf_qudum'
  | 'sai'
  | 'mina_stay'
  | 'arafat'
  | 'muzdalifah'
  | 'stoning_jamarat'
  | 'hady'
  | 'halq_taqsir'
  | 'tawaf_ifadah'
  | 'tawaf_wada';

export type UmrahRitualId =
  | 'umrah_ihram'
  | 'umrah_talbiyah_entry'
  | 'umrah_tawaf'
  | 'umrah_maqam_zamzam'
  | 'umrah_sai'
  | 'umrah_halq_taqsir';

export type PilgrimageTrack = 'hajj' | 'umrah';

export interface RitualChecklistItem<TId extends string = string> {
  id: TId;
  order: number;
  titleAr: string;
  titleEn: string;
  stageAr: string;
  stageEn: string;
  descriptionAr: string;
  descriptionEn: string;
  guidelinesAr: string[];
  guidelinesEn: string[];
  supplicationLabelAr: string;
  supplicationLabelEn: string;
  supplicationAr: string;
  supplicationEn: string;
  variationNoteAr?: string;
  variationNoteEn?: string;
}

export type HajjRitualItem = RitualChecklistItem<HajjRitualId>;
export type UmrahRitualItem = RitualChecklistItem<UmrahRitualId>;

export const HAJJ_RITUALS_CHECKLIST: HajjRitualItem[] = [
  {
    id: 'ihram',
    order: 1,
    titleAr: 'الإحرام',
    titleEn: 'Ihram (Entering Sacred State)',
    stageAr: 'من الميقات',
    stageEn: 'At the Miqat',
    descriptionAr: 'الاغتسال والتطيب ولبس ثياب الإحرام عند الميقات أو محاذاته قبل الدخول لمكة.',
    descriptionEn: 'Perform ghusl, wear Ihram garments (unsewn white cloth for men; modest clothing for women) before crossing the Miqat.',
    guidelinesAr: [
      'الاغتسال والتنظف وتقليم الأظافر وقص الشارب قبل لبس الإحرام.',
      'يتطيب الرجل في بدنه دون ثياب الإحرام، ولا تتطيب المرأة.',
      'يلبس الرجل إزاراً ورداءً أبيضين نظيفين ونعلين، وتلبس المرأة ثيابها الساترة دون نقاب أو قفازين.',
    ],
    guidelinesEn: [
      'Take a ritual bath (Ghusl), trim nails, and clean up before putting on Ihram.',
      'Men apply fragrance on their body only (not on the white Ihram garments); women refrain from perfume.',
      'Men wear two unsewn white sheets and sandals; women wear modest clothing without niqab or gloves.',
    ],
    supplicationLabelAr: 'دعاء عقد الإحرام بالنسك',
    supplicationLabelEn: 'Declaration of Entering Ihram',
    supplicationAr: 'اللَّهُمَّ إِنِّي أُرِيدُ النُّسُكَ فَيَسِّرْهُ لِي وَتَقَبَّلْهُ مِنِّي، لَبَّيْكَ اللَّهُمَّ حَجًّا (أو عُمْرَةً مُتَمَتِّعاً بِهَا إِلَى الْحَجِّ).',
    supplicationEn: 'O Allah, I intend to perform the sacred rite, so make it easy for me and accept it from me. Here I am, O Allah, for Hajj.',
  },
  {
    id: 'niyyah_talbiyah',
    order: 2,
    titleAr: 'النية والتلبية',
    titleEn: 'Intention & Talbiyah',
    stageAr: 'عقد النسك',
    stageEn: 'Declaring the Nusk',
    descriptionAr: 'عقد نية النسك (تمتع / قران / إفراد) والإكثار من: «لبيك اللهم لبيك، لبيك لا شريك لك لبيك».',
    descriptionEn: 'Make intention for Tamattu, Qiran, or Ifrad and recite Talbiyah regularly until reaching the Kaaba or Jamarat.',
    guidelinesAr: [
      'استحضار الإخلاص لله تعالى والابتعاد عن الرفث والفسوق والجدال.',
      'يجهر الرجال بالتلبية بوقار وسكينة، وتخفض النساء أصواتهن.',
      'يُسن عند الخوف من عائق أو مرض اشتراط: «وإن حبسني حابس فمحلي حيث حبستني».',
    ],
    guidelinesEn: [
      'Renew sincere intention solely for Allah and guard against arguments or prohibited acts.',
      'Men recite Talbiyah aloud calmly; women recite it softly.',
      'Those fearing illness or obstruction may add the conditional clause: "If something prevents me, my exit point is where You detain me."',
    ],
    supplicationLabelAr: 'صيغة التلبية النبوية',
    supplicationLabelEn: 'Prophetic Talbiyah',
    supplicationAr: 'لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ.',
    supplicationEn: 'Here I am, O Allah, here I am. Here I am, You have no partner, here I am. Surely all praise, grace and dominion belong to You. You have no partner.',
  },
  {
    id: 'tawaf_qudum',
    order: 3,
    titleAr: 'طواف القدوم',
    titleEn: 'Tawaf al-Qudum (Arrival Tawaf)',
    stageAr: 'عند دخول مكة',
    stageEn: 'Upon Entering Makkah',
    descriptionAr: 'سبعة أشواط حول الكعبة تحيةً للبيت الحرام للقارن والمفرد (ويطوف المتمتع للعمرة أولاً).',
    descriptionEn: 'Seven circuits around the Kaaba for Qarin and Mufrid upon arrival (Tamattu pilgrims perform Umrah Tawaf first).',
    guidelinesAr: [
      'تُشترط الطهارة الكاملة (الوضوء والغسل من الجنابة) وستر العورة.',
      'يبدأ كل شوط من الحجر الأسود ويستلمه أو يشير إليه مكبراً وتجعل الكعبة عن يسارك.',
      'يسن للرجل الاضطباع (كشف الكتف الأيمن) والرمل في الأشواط الثلاثة الأولى.',
      'بعد السبعة أشواط يُسن صلاة ركعتين خلف مقام إبراهيم والشرب من ماء زمزم.',
    ],
    guidelinesEn: [
      'Ensure full ritual purity (Wudu) and proper dress before starting.',
      'Begin each of the 7 circuits at the Black Stone (facing/signaling toward it with Takbir), keeping the Kaaba on your left.',
      'Men uncover the right shoulder (Idtiba) and walk briskly (Raml) in the first 3 rounds during arrival Tawaf.',
      'Pray 2 Sunnah rakahs behind Maqam Ibrahim afterward and drink Zamzam water.',
    ],
    supplicationLabelAr: 'دعاء الطواف بين الركن اليماني والحجر الأسود',
    supplicationLabelEn: 'Supplication Between Yamani Corner & Black Stone',
    supplicationAr: 'بِسْمِ اللَّهِ وَاللَّهُ أَكْبَرُ • رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
    supplicationEn: 'In the name of Allah, Allah is the Greatest. Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
    variationNoteAr: 'يُجزئ طواف العمرة للمتمتع، وهو سنة للقارن والمفرد.',
    variationNoteEn: 'Umrah Tawaf suffices for Tamattu; Sunnah for Qarin and Mufrid.',
  },
  {
    id: 'sai',
    order: 4,
    titleAr: 'السعي بين الصفا والمروة',
    titleEn: "Sa'i (Safa & Marwah)",
    stageAr: 'ركن من أركان الحج',
    stageEn: 'Pillar of Hajj',
    descriptionAr: 'سبعة أشواط تبدأ بالصفا وتنتهي بالمروة مع الذكر والدعاء.',
    descriptionEn: 'Walk seven laps starting at Safa and ending at Marwah with supplication.',
    guidelinesAr: [
      'ابدأ بالصعود على الصفا متجهاً إلى الكعبة رافعاً يديك بالذكر والدعاء ثلاث مرات.',
      'الذهاب من الصفا إلى المروة شوط، والرجوع من المروة إلى الصفا شوط ثانٍ حتى إتمام 7 أشواط تنتهي بالمروة.',
      'يسرع الرجال (الهرولة) بين العلمين الأخضرين فقط، ويمشون بسكينة في بقية المسعى.',
    ],
    guidelinesEn: [
      'Begin at Safa facing the Kaaba, raising hands in Takbir, Tahlil, and heartfelt Dua three times.',
      'Safa to Marwah counts as lap 1, Marwah to Safa as lap 2, finishing lap 7 at Marwah.',
      'Men jog lightly only between the two green markers and walk calmly elsewhere.',
    ],
    supplicationLabelAr: 'ذكر الوقوف على الصفا والمروة',
    supplicationLabelEn: 'Dhikr Upon Mount Safa & Marwah',
    supplicationAr: 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ • لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ.',
    supplicationEn: 'Indeed Safa and Marwah are among the symbols of Allah. There is no deity worthy of worship except Allah alone; He fulfilled His promise, aided His servant, and defeated the confederates alone.',
    variationNoteAr: 'يؤديه القارن والمفرد بعد طواف القدوم أو يؤخرانه مع طواف الإفاضة؛ والمتمتع يسعى لعمرته ثم لحجه بعد الإفاضة.',
    variationNoteEn: 'Timing depends on Hajj type: Qarin/Mufrid may perform it after arrival or with Ifadah; Tamattu performs one for Umrah and one after Ifadah.',
  },
  {
    id: 'mina_stay',
    order: 5,
    titleAr: 'المبيت بمنى',
    titleEn: 'Stay at Mina',
    stageAr: 'يوم التروية وليالي التشريق',
    stageEn: 'Day of Tarwiyah & Tashreeq Nights',
    descriptionAr: 'التوجه إلى منى يوم 8 ذي الحجة وقصر الصلوات الرباعية، ثم المبيت بمنى ليالي أيام التشريق (11، 12، 13).',
    descriptionEn: 'Head to Mina on 8th Dhul Hijjah shortening 4-rakah prayers, and spend Tashreeq nights there.',
    guidelinesAr: [
      'يحرم المتمتع بالحج ضحى يوم 8 ذي الحجة من مكانه في مكة ويجدد التلبية.',
      'تُصلى في منى الظهر والعصر والعشاء ركعتين قصراً كل صلاة في وقتها دون جمع.',
      'أكثر من قراءة القرآن والذكر والتأهب الروحي ليوم عرفة.',
    ],
    guidelinesEn: [
      'Tamattu pilgrims re-enter Ihram for Hajj on the morning of 8th Dhul Hijjah from their lodging.',
      'Pray Dhuhr, Asr, and Isha shortened to 2 rakahs each at their respective times (without combining).',
      'Spend time in Quran recitation, Dhikr, and spiritual preparation for Arafat.',
    ],
    supplicationLabelAr: 'دعاء التوجه إلى منى',
    supplicationLabelEn: 'Supplication Heading to Mina',
    supplicationAr: 'لَبَّيْكَ اللَّهُمَّ حَجًّا، اللَّهُمَّ هَذِهِ حَجَّةٌ لَا رِيَاءَ فِيهَا وَلَا سُمْعَةَ، اللَّهُمَّ بَارِكْ لَنَا فِي مَنَاسِكِنَا وَأَعِنَّا عَلَى ذِكْرِكَ وَشُكْرِكَ.',
    supplicationEn: 'Here I am O Allah for Hajj. O Allah, make this a pilgrimage free of showing off or seeking fame; bless us in our rites and help us remember and thank You.',
  },
  {
    id: 'arafat',
    order: 6,
    titleAr: 'الوقوف بعرفة',
    titleEn: 'Standing at Arafat',
    stageAr: '9 ذي الحجة • ركن الحج الأعظم',
    stageEn: '9th Dhul Hijjah • Greatest Pillar',
    descriptionAr: 'الوقوف بصعيد عرفة في اليوم التاسع مع جمع الظهر والعصر قصراً والتفرغ للدعاء حتى غروب الشمس.',
    descriptionEn: 'Remain within Arafat boundaries on 9th Dhul Hijjah, combine Dhuhr & Asr shortened, and engage in Dua until sunset.',
    guidelinesAr: [
      'تأكد من وجودك داخل حدود عرفة المعلّمة باللوحات (وادي عرنة ليس من عرفة).',
      'صلِّ الظهر والعصر جمع تقديم وقصراً (ركعتين لكل منهما) بأذان واحد وإقامتين.',
      'تفرغ للدعاء والذكر والاستغفار مستقبل القبلة رافعاً يديك حتى تغرب الشمس تماماً.',
    ],
    guidelinesEn: [
      'Confirm you are strictly inside the marked boundaries of Arafat (Wadi Uranah is outside).',
      'Combine and shorten Dhuhr and Asr (2+2 rakahs) at Dhuhr time with one Adhan and two Iqamahs.',
      'Dedicate the afternoon until complete sunset to sincere Dua, repentance, and Dhikr facing the Qiblah.',
    ],
    supplicationLabelAr: 'خير الدعاء دعاء يوم عرفة',
    supplicationLabelEn: 'Best Supplication on the Day of Arafat',
    supplicationAr: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ • رَبَّنَا ظَلَمْنَا أَنفُسَنَا وَإِن لَّمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ.',
    supplicationEn: 'There is no god worthy of worship except Allah alone without partner; to Him belongs all sovereignty and praise, and He is over all things Omnipotent.',
  },
  {
    id: 'muzdalifah',
    order: 7,
    titleAr: 'المبيت بمزدلفة',
    titleEn: 'Night at Muzdalifah',
    stageAr: 'ليلة 10 ذي الحجة',
    stageEn: 'Night of 10th Dhul Hijjah',
    descriptionAr: 'النفرة من عرفة بعد الغروب وصلاة المغرب والعشاء جمع تأخير وقصر، والمبيت بها حتى الفجر (أو منتصف الليل لذوي الأعذار).',
    descriptionEn: 'Proceed to Muzdalifah after sunset, combine Maghrib & Isha, and spend the night until Fajr (midnight allowed for excused pilgrims).',
    guidelinesAr: [
      'لا تصلِّ المغرب في الطريق بل أخرها حتى تصل مزدلفة وصلِّ المغرب 3 ركعات والعشاء ركعتين.',
      'التقط 7 حصيات بحجم حبة الحمص لجمرة العقبة (أو 49/70 حصاة أو التقطها من منى).',
      'صلِّ الفجر مبكراً بمزدلفة واذكر الله عند المشعر الحرام قبل الانطلاق لمنى، ويرخص للضعفة الدفع بعد منتصف الليل.',
    ],
    guidelinesEn: [
      'Delay Maghrib until reaching Muzdalifah, then pray Maghrib (3 rakahs) + Isha shortened (2 rakahs) together.',
      'Collect 7 small chickpea-sized pebbles for Jamarat al-Aqabah (remaining pebbles can be picked there or at Mina).',
      'Pray Fajr early at Muzdalifah and make Dua until just before sunrise (elderly/women/excused may leave after midnight).',
    ],
    supplicationLabelAr: 'الذكر والدعاء عند المشعر الحرام',
    supplicationLabelEn: 'Supplication at Al-Mashar Al-Haram',
    supplicationAr: 'اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ • اللَّهُمَّ كَمَا وَقَفْتَنَا فِيهِ وَأَرَيْتَنَاهُ فَوَفِّقْنَا لِذِكْرِكَ كَمَا هَدَيْتَنَا وَاغْفِرْ لَنَا وَارْحَمْنَا يَا أَرْحَمَ الرَّاحِمِينَ.',
    supplicationEn: 'Allah is the Greatest, there is no deity except Allah. O Allah, just as You let us stand here and witness it, guide us to remember You as You have guided us, forgive us and have mercy on us.',
  },
  {
    id: 'stoning_jamarat',
    order: 8,
    titleAr: 'رمي الجمرات',
    titleEn: 'Stoning the Jamarat',
    stageAr: '10 – 13 ذي الحجة',
    stageEn: '10th – 13th Dhul Hijjah',
    descriptionAr: 'رمي جمرة العقبة يوم العيد بسبع حصيات، ثم رمي الجمرات الثلاث في أيام التشريق بعد الزوال.',
    descriptionEn: 'Stone Jamarat al-Aqabah with 7 pebbles on Eid day, then all three Jamarat daily after Dhuhr on Tashreeq days.',
    guidelinesAr: [
      'يوم 10 ذي الحجة: تُرمى جمرة العقبة الكبرى فقط بـ 7 حصيات متعاقبات وتُقطع التلبية بأول حصاة.',
      'أيام التشريق (11، 12، و13 لمن تأخر): تُرمى بعد الزوال: الصغرى (7 + دعاء)، ثم الوسطى (7 + دعاء)، ثم الكبرى (7 بدون وقوف).',
      'تأكد من وقوع الحصى داخل الحوض الواسع دون إيذاء الحجاج أو رمي النعال.',
    ],
    guidelinesEn: [
      'On 10th Dhul Hijjah: stone only the largest pillar (Al-Aqabah) with 7 pebbles sequentially and stop reciting Talbiyah.',
      'On Tashreeq days (after Dhuhr): stone Small (7 + Dua), Medium (7 + Dua), then Large pillar (7, leave immediately).',
      'Throw pebbles one by one into the basin calmly without pushing or throwing large objects.',
    ],
    supplicationLabelAr: 'التكبير والدعاء عند الرمي',
    supplicationLabelEn: 'Takbir & Dua During Stoning',
    supplicationAr: 'اللَّهُ أَكْبَرُ (مع كل حصاة) • اللَّهُمَّ اجْعَلْهُ حَجًّا مَبْرُوراً وَذَنْباً مَغْفُوراً وَسَعْياً مَشْكُوراً.',
    supplicationEn: 'Allahu Akbar (with each pebble). O Allah, make it an accepted Hajj, a forgiven sin, and a rewarded endeavor.',
  },
  {
    id: 'hady',
    order: 9,
    titleAr: 'الهدي',
    titleEn: 'Sacrificial Animal (Hady)',
    stageAr: 'يوم النحر وأيام التشريق',
    stageEn: 'Eid Day & Tashreeq',
    descriptionAr: 'نحر الهدي شكراً لله للمتمتع والقارن (أو صيام 3 أيام في الحج و7 عند الرجوع لمن لم يجد).',
    descriptionEn: 'Offer Hady sacrifice for Tamattu and Qarin pilgrims (not obligatory for Ifrad).',
    guidelinesAr: [
      'يُشترى سند الهدي الموثوق (مثل مشروع المملكة للإفادة من الهدي والأضاحي أضاحي/نسك) لضمان التوزيع الشرعي.',
      'وقت الذبح يمتد من بعد صلاة عيد الأضحى يوم 10 ذي الحجة حتى غروب شمس يوم 13 ذي الحجة.',
      'من عجز عن ثمن الهدي يصوم 3 أيام في الحج و7 إذا رجع إلى أهله.',
    ],
    guidelinesEn: [
      'Use official authorized vouchers (e.g., Adahi / Nusuk) to ensure valid sacrifice and hygienic meat distribution.',
      'Slaughtering window spans from Eid morning (10th Dhul Hijjah) until sunset of 13th Dhul Hijjah.',
      'Those unable to afford Hady fast 3 days during Hajj and 7 days upon returning home.',
    ],
    supplicationLabelAr: 'دعاء النحر والشكر',
    supplicationLabelEn: 'Supplication Upon Offering Hady',
    supplicationAr: 'بِسْمِ اللَّهِ وَاللَّهُ أَكْبَرُ، اللَّهُمَّ هَذَا مِنْكَ وَلَكَ، اللَّهُمَّ تَقَبَّلْ مِنِّي كَمَا تَقَبَّلْتَ مِنْ إِبْرَاهِيمَ خَلِيلِكَ.',
    supplicationEn: 'In the name of Allah, Allah is the Greatest. O Allah, this is from You and for You; accept it from me just as You accepted from Your friend Ibrahim.',
    variationNoteAr: 'واجب على المتمتع والقارن ولا يجب على المفرد.',
    variationNoteEn: 'Obligatory for Tamattu and Qarin; not required for Ifrad.',
  },
  {
    id: 'halq_taqsir',
    order: 10,
    titleAr: 'الحلق أو التقصير',
    titleEn: 'Shaving or Trimming (Halq / Taqsir)',
    stageAr: 'التحلل من الإحرام',
    stageEn: 'Exiting Ihram Restrictions',
    descriptionAr: 'حلق شعر الرأس أو تقصيره للرجل وتقصير أنملة للمرأة للتحلل الأول يوم النحر.',
    descriptionEn: 'Men shave or trim their hair evenly (shaving preferred); women trim a fingertip length for first partial release from Ihram.',
    guidelinesAr: [
      'الحلق بالموس للرجل أفضل وأعظم أجراً؛ ومن قصّر وجب أن يعمّ جميع شعر رأسه.',
      'المرأة تجمع أطراف شعرها وتقص قدر أنملة (نحو 1-2 سم) فقط ولا تحلق.',
      'بعد الرمي والحلق يحصل التحلل الأول فتلبس ثيابك وتحل محظورات الإحرام إلا النساء.',
    ],
    guidelinesEn: [
      'Full shaving (Halq) is superior for men; if trimming, trim evenly across the entire head.',
      'Women gather their hair ends and trim only a fingertip length (~1–2 cm); women never shave.',
      'After stoning and shaving/trimming, first release (Tahallul Awwal) occurs—regular clothes and all acts except marital intimacy are permitted.',
    ],
    supplicationLabelAr: 'دعاء التحلل والمغفرة',
    supplicationLabelEn: 'Supplication Upon Shaving / Trimming',
    supplicationAr: 'الْحَمْدُ لِلَّهِ الَّذِي قَضَى عَنَّا نُسُكَنَا، اللَّهُمَّ زِدْنَا إِيمَاناً وَيَقِيناً وَتَوْفِيقاً وَاغْفِرْ لَنَا وَلِلْمُحَلِّقِينَ وَالْمُقَصِّرِينَ.',
    supplicationEn: 'Praise be to Allah who enabled us to complete our rites. O Allah, increase us in faith and certainty and forgive us and those who shaved and trimmed.',
  },
  {
    id: 'tawaf_ifadah',
    order: 11,
    titleAr: 'طواف الإفاضة',
    titleEn: 'Tawaf al-Ifadah (Tawaf az-Ziyarah)',
    stageAr: '10 ذي الحجة أو بعده • ركن',
    stageEn: '10th Dhul Hijjah+ • Pillar',
    descriptionAr: 'طواف الركن سبعة أشواط حول الكعبة بعد الوقوف بعرفة ومزدلفة وبه يحصل التحلل الأكبر.',
    descriptionEn: 'Essential seven-circuit Tawaf after Arafat and Muzdalifah, completing full release from all Ihram restrictions.',
    guidelinesAr: [
      'ركن أساس لا يتم الحج بدونه، ويطاف سبعة أشواط على طهارة تامة.',
      'المتمتع يسعى بعد طواف الإفاضة سعي الحج؛ والقارن والمفرد إن لم يسعيا بعد طواف القدوم سعيا الآن.',
      'بإتمام طواف الإفاضة والرمي والحلق يحصل التحلل الأكبر الكامل.',
    ],
    guidelinesEn: [
      'An indispensable pillar of Hajj; perform 7 circuits in a state of Wudu.',
      'Tamattu pilgrims perform Hajj Sa’i after Tawaf al-Ifadah (Qarin/Mufrid perform Sa’i if they had not done it earlier).',
      'Completing Tawaf al-Ifadah together with stoning and shaving achieves complete release from all Ihram restrictions.',
    ],
    supplicationLabelAr: 'دعاء القبول والعتق من النار',
    supplicationLabelEn: 'Supplication During Tawaf al-Ifadah',
    supplicationAr: 'اللَّهُمَّ إِنَّ هَذَا الْبَيْتَ بَيْتُكَ وَالْحَرَمَ حَرَمُكَ وَالْأَمْنَ أَمْنُكَ، اللَّهُمَّ تَقَبَّلْ طَوَافَنَا وَاشْرَحْ صُدُورَنَا وَأَعْتِقْ رِقَابَنَا مِنَ النَّارِ.',
    supplicationEn: 'O Allah, this House is Your House and this Sanctuary is Yours; accept our Tawaf, expand our hearts with guidance, and free our necks from the Fire.',
  },
  {
    id: 'tawaf_wada',
    order: 12,
    titleAr: 'طواف الوداع',
    titleEn: "Tawaf al-Wada' (Farewell Tawaf)",
    stageAr: 'عند مغادرة مكة',
    stageEn: 'Before Leaving Makkah',
    descriptionAr: 'آخر عهد الحاج بالبيت الحرام سبعة أشواط قبل السفر (ويسقط عن الحائض والنفساء رخصةً).',
    descriptionEn: 'Final seven-circuit Tawaf right before departing Makkah (waived for menstruating/postnatal women).',
    guidelinesAr: [
      'يُؤدى بعد الفراغ من جميع أعمال الحج وقرب ساعة السفر بحيث يكون آخر العهد بالبيت.',
      'يُصلى بعده ركعتان خلف المقام ويُكثر من الدعاء بالعودة والقبول.',
      'يسقط طواف الوداع عن الحائض والنفساء رحمةً وتخفيفاً من الشريعة.',
    ],
    guidelinesEn: [
      'Perform after completing all Hajj rites immediately before departing Makkah.',
      'Pray two rakahs afterward and supplicate for acceptance and returning to Makkah.',
      'Waived completely for menstruating or postnatal women.',
    ],
    supplicationLabelAr: 'دعاء وداع البيت الحرام',
    supplicationLabelEn: 'Farewell Supplication at the Kaaba',
    supplicationAr: 'اللَّهُمَّ لَا تَجْعَلْ هَذَا آخِرَ الْعَهْدِ بِبَيْتِكَ الْحَرَامِ، وَإِنْ جَعَلْتَهُ آخِرَ الْعَهْدِ فَعَوِّضْنِي عَنْهُ الْجَنَّةَ بِرَحْمَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ.',
    supplicationEn: 'O Allah, do not make this my last visit to Your Sacred House; and if You decree it to be my last, grant me Paradise in its stead by Your mercy.',
  },
];

export const UMRAH_RITUALS_CHECKLIST: UmrahRitualItem[] = [
  {
    id: 'umrah_ihram',
    order: 1,
    titleAr: 'الإحرام من الميقات',
    titleEn: 'Ihram at the Miqat',
    stageAr: 'الركن الأول والواجب',
    stageEn: 'Step 1 • Entering Sacred State',
    descriptionAr: 'الاغتسال والتطيب في البدن ولبس ثياب الإحرام قبل عبور الميقات مع عقد نية العمرة.',
    descriptionEn: 'Perform Ghusl, apply perfume to body only (men), put on Ihram attire before crossing the Miqat, and declare Umrah intention.',
    guidelinesAr: [
      'الاغتسال والتطيب للرجل في بدنه قبل عقد النية، وتقليم الأظافر وتهذيب الشعر.',
      'تجنب محظورات الإحرام بمجرد عقد النية (قص الشعر أو الأظافر، الطيب، المخيط للرجل، النقاب والقفازين للمرأة).',
      'مَن بمكة يُحرم بالعمرة من أدنى الحل مثل مسجد عائشة بالتنعيم.',
    ],
    guidelinesEn: [
      'Take Ghusl, trim nails, and wear clean unsewn Ihram sheets (men) or modest clothing without niqab/gloves (women).',
      'Observe all Ihram restrictions immediately upon making the intention.',
      'Residents or those already inside Makkah exit to the nearest Hil boundary (e.g., Masjid Aisha at Taneem) to enter Ihram.',
    ],
    supplicationLabelAr: 'نية العمرة والتلبية',
    supplicationLabelEn: 'Umrah Intention & Talbiyah',
    supplicationAr: 'لَبَّيْكَ اللَّهُمَّ عُمْرَةً • لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ.',
    supplicationEn: 'Here I am, O Allah, for Umrah. Here I am, You have no partner, here I am. Verily all praise, grace, and sovereignty are Yours.',
  },
  {
    id: 'umrah_talbiyah_entry',
    order: 2,
    titleAr: 'دخول المسجد الحرام ورؤية الكعبة',
    titleEn: 'Entering Masjid Al-Haram',
    stageAr: 'السكينة والخشوع',
    stageEn: 'Step 2 • Approach & Entry',
    descriptionAr: 'مواصلة التلبية حتى الوصول للكعبة، ثم الدخول بالرجل اليمنى والدعاء عند رؤية البيت.',
    descriptionEn: 'Continue Talbiyah until reaching the Kaaba, enter with the right foot reciting the mosque dua, and supplicate upon seeing the Kaaba.',
    guidelinesAr: [
      'ادخل المسجد الحرام بالقدم اليمنى بسكينة ووقار، واقطع التلبية عند البدء بالطواف.',
      'تحقق من الوضوء الكامل قبل شروعك في الطواف.',
      'يستحب رفع اليدين والدعاء بما تشاء من خيري الدنيا والآخرة عند أول رؤية للكعبة.',
    ],
    guidelinesEn: [
      'Step into Al-Masjid Al-Haram with your right foot calmly and cease Talbiyah as you begin Tawaf.',
      'Confirm you are in a state of Wudu before starting Tawaf.',
      'Raise your hands and make heartfelt supplications upon laying eyes on the Kaaba.',
    ],
    supplicationLabelAr: 'دعاء دخول المسجد الحرام',
    supplicationLabelEn: 'Supplication Entering Masjid Al-Haram',
    supplicationAr: 'بِسْمِ اللَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ • اللَّهُمَّ زِدْ هَذَا الْبَيْتَ تَشْرِيفاً وَتَعْظِيماً وَتَكْرِيماً وَمَهَابَةً.',
    supplicationEn: 'In the name of Allah, blessings and peace upon the Messenger of Allah. O Allah, open for me the gates of Your mercy, and increase this House in honor, greatness, and reverence.',
  },
  {
    id: 'umrah_tawaf',
    order: 3,
    titleAr: 'طواف العمرة (7 أشواط)',
    titleEn: 'Umrah Tawaf (7 Circuits)',
    stageAr: 'ركن من أركان العمرة',
    stageEn: 'Step 3 • Pillar of Umrah',
    descriptionAr: 'الطواف سبعة أشواط حول الكعبة بدءاً من الحجر الأسود وانتهاءً به مع جعل الكعبة عن اليسار.',
    descriptionEn: 'Circumambulate the Kaaba 7 times counter-clockwise starting and ending at the Black Stone line.',
    guidelinesAr: [
      'اضطبع الرجل (كشف الكتف الأيمن) في الأشواط السبعة، وأسرع (رمل) في الأشواط الثلاثة الأولى.',
      'أشر بيدك اليمنى نحو الحجر الأسود عند محاذاته قائلاً: «بسم الله والله أكبر» دون مزاحمة.',
      'إذا حاذيت الركن اليماني استلمه بيدك دون تقبيل إن تيسر، ولا تشر إليه من بعيد إن لم تستلمه.',
    ],
    guidelinesEn: [
      'Men observe Idtiba (uncovering right shoulder) throughout all 7 circuits and brisk walking (Raml) in the first 3.',
      'Point toward the Black Stone at the start of every circuit saying "Bismillahi Allahu Akbar" without pushing.',
      'Touch the Yamani Corner gently if easily reachable (never kiss it or signal from afar if crowded).',
    ],
    supplicationLabelAr: 'دعاء الطواف المأثور',
    supplicationLabelEn: 'Prophetic Dua During Tawaf',
    supplicationAr: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ • اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.',
    supplicationEn: 'Our Lord, grant us good in this world and good in the Hereafter and save us from the torment of the Fire. O Allah, I ask You for pardon and well-being.',
  },
  {
    id: 'umrah_maqam_zamzam',
    order: 4,
    titleAr: 'ركعتا المقام والشرب من زمزم',
    titleEn: 'Prayer Behind Maqam & Zamzam',
    stageAr: 'سنة مؤكدة بعد الطواف',
    stageEn: 'Step 4 • Sunnah Prayer & Zamzam',
    descriptionAr: 'تغطية الكتفين وصلاة ركعتين خفيفتين خلف مقام إبراهيم ثم الشرب من ماء زمزم والتضلع منه.',
    descriptionEn: 'Cover both shoulders (men), pray 2 brief rakahs behind Maqam Ibrahim, then drink Zamzam water with Dua.',
    guidelinesAr: [
      'يغطي الرجل كتفيه بعد الفراغ من الطواف ويصلي ركعتين خلف مقام إبراهيم أو في أي موضع بالمسجد.',
      'يقرأ في الأولى بعد الفاتحة «قل يا أيها الكافرون» وفي الثانية «قل هو الله أحد».',
      'اشرب من ماء زمزم حتى ترتوي وتدعو الله بالعلم النافع والرزق والشفاء.',
    ],
    guidelinesEn: [
      'Cover both shoulders and pray 2 short rakahs behind Maqam Ibrahim (or anywhere inside the Haram if crowded).',
      'Recite Surah Al-Kafirun in the 1st rakah and Surah Al-Ikhlas in the 2nd rakah.',
      'Drink Zamzam water abundantly and make sincere Dua.',
    ],
    supplicationLabelAr: 'دعاء شرب ماء زمزم',
    supplicationLabelEn: 'Supplication When Drinking Zamzam',
    supplicationAr: 'وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى • اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً وَرِزْقاً وَاسِعاً وَشِفَاءً مِنْ كُلِّ دَاءٍ وَسَقَمٍ.',
    supplicationEn: 'O Allah, I ask You for beneficial knowledge, abundant sustenance, and healing from every ailment and illness.',
  },
  {
    id: 'umrah_sai',
    order: 5,
    titleAr: 'السعي بين الصفا والمروة (7 أشواط)',
    titleEn: "Sa'i Between Safa & Marwah",
    stageAr: 'ركن من أركان العمرة',
    stageEn: 'Step 5 • Pillar of Umrah',
    descriptionAr: 'قطع المسافة سبع مرات بدءاً بالصفا وانتهاءً بالمروة مع الذكر والدعاء والهرولة للرجال بين العلمين.',
    descriptionEn: 'Walk 7 laps starting at Safa and concluding at Marwah, jogging lightly for men between the green markers.',
    guidelinesAr: [
      'توجّه للصفا واستقبل الكعبة وارفع يديك للدعاء ثلاثاً مع التكبير والتهليل.',
      'تُحسب كل رحلة شوطاً: الصفا → المروة (1)، المروة → الصفا (2)... حتى المروة (7).',
      'يُسن الإكثار من الذكر والدعاء أو قراءة القرآن في كل الأشواط.',
    ],
    guidelinesEn: [
      'Ascend Safa, face the Qiblah, and make Takbir, Tahlil, and personal Dua three times.',
      'Each one-way trip counts as one lap: odd laps end at Marwah, finishing lap 7 at Marwah.',
      'Spend the entire Sa’i engaged in heartfelt Dua, Dhikr, or Quran recitation.',
    ],
    supplicationLabelAr: 'دعاء السعي على الصفا والمروة',
    supplicationLabelEn: 'Supplication During Sa’i',
    supplicationAr: 'رَبِّ اغْفِرْ وَارْحَمْ إِنَّكَ أَنْتَ الْأَعَزُّ الْأَكْرَمُ • لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    supplicationEn: 'My Lord, forgive and have mercy; verily You are the Most Mighty, the Most Generous. None has the right to be worshipped except Allah alone.',
  },
  {
    id: 'umrah_halq_taqsir',
    order: 6,
    titleAr: 'الحلق أو التقصير والتحلل',
    titleEn: 'Halq or Taqsir (Completion)',
    stageAr: 'واجب العمرة والختام',
    stageEn: 'Step 6 • Completing Umrah',
    descriptionAr: 'حلق جميع الرأس أو تقصيره للرجل، وقص قدر أنملة من أطراف شعر المرأة وبذلك تتحلل وتتم العمرة.',
    descriptionEn: 'Men shave their head (preferred) or trim all hair evenly; women trim a fingertip length. Umrah is now complete!',
    guidelinesAr: [
      'الحلق أفضل للرجل، ومن كان متمتعاً بالحج وقرب وقت الحج فالتقصير أنسب ليبقي شعراً ليوم النحر.',
      'تُقصّر المرأة قدر أنملة من كل ضفيرة أو من أطراف شعرها.',
      'بإتمام الحلق أو التقصير تحل جميع محظورات الإحرام وتتم العمرة بحمد الله.',
    ],
    guidelinesEn: [
      'Shaving is preferred for men (though trimming is better if performing Tamattu close to Dhul Hijjah days).',
      'Women trim only a fingertip length from the ends of their hair.',
      'With this final step, all Ihram restrictions are lifted and your Umrah is complete.',
    ],
    supplicationLabelAr: 'دعاء إتمام العمرة',
    supplicationLabelEn: 'Supplication Upon Completing Umrah',
    supplicationAr: 'الْحَمْدُ لِلَّهِ الَّذِي بِنِعْمَتِهِ تَتِمُّ الصَّالِحَاتُ، رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ، وَتُبْ عَلَيْنَا إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ.',
    supplicationEn: 'All praise is due to Allah by whose grace good deeds are completed. Our Lord, accept from us; indeed You are the All-Hearing, All-Knowing.',
  },
];

export interface HajjRitualReminder {
  scheduledAtMs: number;
  isoLocalInput: string;
  enabled: boolean;
}

export interface HajjChecklistState {
  completedIds: HajjRitualId[];
  reminders: Partial<Record<HajjRitualId, HajjRitualReminder>>;
  umrahCompletedIds?: UmrahRitualId[];
  umrahReminders?: Partial<Record<UmrahRitualId, HajjRitualReminder>>;
  updatedAtMs: number;
}

export interface HajjChecklistProgressSummary {
  completed: number;
  remaining: number;
  total: number;
  percent: number;
}

const HAJJ_CHECKLIST_STORAGE_KEY = 'muslim_plus_hajj_checklist_v1';

const VALID_IDS = new Set<HajjRitualId>(HAJJ_RITUALS_CHECKLIST.map((r) => r.id));
const VALID_UMRAH_IDS = new Set<UmrahRitualId>(UMRAH_RITUALS_CHECKLIST.map((r) => r.id));

export function loadHajjChecklistState(): HajjChecklistState {
  const empty: HajjChecklistState = {
    completedIds: [],
    reminders: {},
    umrahCompletedIds: [],
    umrahReminders: {},
    updatedAtMs: Date.now(),
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(HAJJ_CHECKLIST_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<HajjChecklistState>;
    const completedIds = Array.isArray(parsed.completedIds)
      ? Array.from(new Set(parsed.completedIds.filter((id): id is HajjRitualId => VALID_IDS.has(id as HajjRitualId))))
      : [];
    const umrahCompletedIds = Array.isArray(parsed.umrahCompletedIds)
      ? Array.from(new Set(parsed.umrahCompletedIds.filter((id): id is UmrahRitualId => VALID_UMRAH_IDS.has(id as UmrahRitualId))))
      : [];
    const reminders: Partial<Record<HajjRitualId, HajjRitualReminder>> = {};
    if (parsed.reminders && typeof parsed.reminders === 'object') {
      for (const [k, v] of Object.entries(parsed.reminders)) {
        if (!VALID_IDS.has(k as HajjRitualId) || !v || typeof v !== 'object') continue;
        const r = v as HajjRitualReminder;
        if (Number.isFinite(r.scheduledAtMs) && r.scheduledAtMs > 0) {
          reminders[k as HajjRitualId] = {
            scheduledAtMs: r.scheduledAtMs,
            isoLocalInput: String(r.isoLocalInput || ''),
            enabled: Boolean(r.enabled),
          };
        }
      }
    }
    const umrahReminders: Partial<Record<UmrahRitualId, HajjRitualReminder>> = {};
    if (parsed.umrahReminders && typeof parsed.umrahReminders === 'object') {
      for (const [k, v] of Object.entries(parsed.umrahReminders)) {
        if (!VALID_UMRAH_IDS.has(k as UmrahRitualId) || !v || typeof v !== 'object') continue;
        const r = v as HajjRitualReminder;
        if (Number.isFinite(r.scheduledAtMs) && r.scheduledAtMs > 0) {
          umrahReminders[k as UmrahRitualId] = {
            scheduledAtMs: r.scheduledAtMs,
            isoLocalInput: String(r.isoLocalInput || ''),
            enabled: Boolean(r.enabled),
          };
        }
      }
    }
    return {
      completedIds,
      reminders,
      umrahCompletedIds,
      umrahReminders,
      updatedAtMs: Number(parsed.updatedAtMs) || Date.now(),
    };
  } catch {
    return empty;
  }
}

export function saveHajjChecklistState(state: HajjChecklistState): HajjChecklistState {
  const clean: HajjChecklistState = {
    completedIds: Array.from(new Set(state.completedIds.filter((id) => VALID_IDS.has(id)))),
    reminders: state.reminders || {},
    umrahCompletedIds: Array.from(
      new Set((state.umrahCompletedIds || []).filter((id) => VALID_UMRAH_IDS.has(id)))
    ),
    umrahReminders: state.umrahReminders || {},
    updatedAtMs: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HAJJ_CHECKLIST_STORAGE_KEY, JSON.stringify(clean));
      window.dispatchEvent(new CustomEvent('muslimPlusHajjChecklistUpdated', { detail: clean }));
    } catch {
      // ignore
    }
  }
  return clean;
}

export function toggleHajjRitualCompleted(
  state: HajjChecklistState,
  ritualId: HajjRitualId
): HajjChecklistState {
  const exists = state.completedIds.includes(ritualId);
  const completedIds = exists
    ? state.completedIds.filter((id) => id !== ritualId)
    : [...state.completedIds, ritualId];
  return {
    ...state,
    completedIds,
    updatedAtMs: Date.now(),
  };
}

export function toggleUmrahRitualCompleted(
  state: HajjChecklistState,
  ritualId: UmrahRitualId
): HajjChecklistState {
  const current = state.umrahCompletedIds || [];
  const exists = current.includes(ritualId);
  const umrahCompletedIds = exists
    ? current.filter((id) => id !== ritualId)
    : [...current, ritualId];
  return {
    ...state,
    umrahCompletedIds,
    updatedAtMs: Date.now(),
  };
}

export function resetHajjChecklistProgress(state: HajjChecklistState): HajjChecklistState {
  return {
    ...state,
    completedIds: [],
    reminders: {},
    updatedAtMs: Date.now(),
  };
}

export function resetUmrahChecklistProgress(state: HajjChecklistState): HajjChecklistState {
  return {
    ...state,
    umrahCompletedIds: [],
    umrahReminders: {},
    updatedAtMs: Date.now(),
  };
}

export function setHajjRitualReminder(
  state: HajjChecklistState,
  ritualId: HajjRitualId,
  reminder: HajjRitualReminder | null
): HajjChecklistState {
  const nextReminders = { ...state.reminders };
  if (reminder && reminder.enabled && reminder.scheduledAtMs > 0) {
    nextReminders[ritualId] = reminder;
  } else {
    delete nextReminders[ritualId];
  }
  return {
    ...state,
    reminders: nextReminders,
    updatedAtMs: Date.now(),
  };
}

export function setUmrahRitualReminder(
  state: HajjChecklistState,
  ritualId: UmrahRitualId,
  reminder: HajjRitualReminder | null
): HajjChecklistState {
  const nextReminders = { ...(state.umrahReminders || {}) };
  if (reminder && reminder.enabled && reminder.scheduledAtMs > 0) {
    nextReminders[ritualId] = reminder;
  } else {
    delete nextReminders[ritualId];
  }
  return {
    ...state,
    umrahReminders: nextReminders,
    updatedAtMs: Date.now(),
  };
}

export function computeHajjChecklistProgress(state: HajjChecklistState): HajjChecklistProgressSummary {
  const total = HAJJ_RITUALS_CHECKLIST.length;
  const completed = state.completedIds.filter((id) => VALID_IDS.has(id)).length;
  const remaining = Math.max(0, total - completed);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    completed,
    remaining,
    total,
    percent,
  };
}

export function computeUmrahChecklistProgress(state: HajjChecklistState): HajjChecklistProgressSummary {
  const total = UMRAH_RITUALS_CHECKLIST.length;
  const completed = (state.umrahCompletedIds || []).filter((id) => VALID_UMRAH_IDS.has(id)).length;
  const remaining = Math.max(0, total - completed);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    completed,
    remaining,
    total,
    percent,
  };
}
