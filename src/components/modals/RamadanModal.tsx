import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  Coins,
  Gem,
  Info,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import { RamadanFastingDayRecord, UserProfile } from '../../types';
import { RAMADAN_FIQH_ENCYCLOPEDIA } from '../../data/islamicEncyclopediaData';
import {
  calculatePrayerTimes,
  calculateRamadanImsakia,
  RamadanImsakiaDay,
} from '../../utils/prayerTimes';
import {
  shareIslamicText,
  shareOrDownloadAsImageCard,
} from '../../utils/shareContent';

interface RamadanModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateFastingTracker?: (
    dayNumber: number,
    updates: Partial<RamadanFastingDayRecord>
  ) => void;
  onOpenQuranReader?: (surah: number, ayah: number, page?: number) => void;
}

type RamadanTab =
  | 'index'
  | 'zakat'
  | 'imsakiya'
  | 'tracker'
  | 'duas'
  | 'khatma'
  | 'last10'
  | 'fiqh';

const RAMADAN_DUAS = [
  {
    title: 'دعاء الإفطار المأثور (عند الفطر)',
    arabic:
      '«ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الأَجْرُ إِنْ شَاءَ اللَّهُ»',
    source: 'رواه أبو داود وحسنه الألباني',
    fadl: 'يُسن للصائم أن يقوله عقب الإفطار مباشرة، وفيه إقرار بنعمة الله وتمام الصيام.',
  },
  {
    title: 'دعاء ليلة القدر المأثور',
    arabic: '«اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي»',
    source: 'رواه الترمذي وصححه عن أم المؤمنين عائشة رضي الله عنها',
    fadl: 'أوصى به النبي ﷺ أم المؤمنين عائشة رضي الله عنها إن وافقت ليلة القدر.',
  },
  {
    title: 'دعاء صلاة الوتر والقنوت في التراويح',
    arabic:
      '«اللَّهُمَّ اهْدِنَا فِيمَنْ هَدَيْتَ، وَعَافِنَا فِيمَنْ عَافَيْتَ، وَتَوَلَّنَا فِيمَنْ تَوَلَّيْتَ، وَبَارِكْ لَنَا فِيمَا أَعْطَيْتَ، وَقِنَا شَرَّ مَا قَضَيْتَ، فَإِنَّكَ تَقْضِي وَلا يُقْضَى عَلَيْكَ، إِنَّهُ لا يَذِلُّ مَنْ وَالَيْتَ، وَلا يَعِزُّ مَنْ عَادَيْتَ، تَبَارَكْتَ رَبَّنَا وَتَعَالَيْتَ»',
    source: 'سنن أبي داود والترمذي',
    fadl: 'دعاء القنوت في صلاة الوتر خلف الإمام أو منفردًا في ليالي رمضان.',
  },
  {
    title: 'دعاء إذا أفطر عند أهل بيت',
    arabic:
      '«أَفْطَرَ عِنْدَكُمُ الصَّائِمُونَ، وَأَكَلَ طَعَامَكُمُ الأَبْرَارُ، وَصَلَّتْ عَلَيْكُمُ الْمَلائِكَةُ»',
    source: 'رواه أبو داود والنسائي',
    fadl: 'الدعاء لصاحب الطعام بالبركة والرحمة والمغفرة.',
  },
  {
    title: 'دعاء اليوم الأول من رمضان',
    arabic:
      'اللَّهُمَّ اجْعَلْ صِيَامِي فِيهِ صِيَامَ الصَّائِمِينَ، وَقِيَامِي فِيهِ قِيَامَ القَائِمِينَ، وَنَبِّهْنِي فِيهِ عَنْ نَوْمَةِ الغَافِلِينَ، وَهَبْ لِي جُرْمِي فِيهِ يَا إِلَهَ العَالَمِينَ، وَاعْفُ عَنِّي يَا عَافِيًا عَنِ المُجْرِمِينَ.',
    source: 'أدعية أيام شهر رمضان المباركة',
    fadl: 'استفتاح الشهر الفضيل بطلب القبول واليقظة من الغفلة.',
  },
  {
    title: 'دعاء اليوم الثاني من رمضان',
    arabic:
      'اللَّهُمَّ قَرِّبْنِي فِيهِ إِلَى مَرْضَاتِكَ، وَجَنِّبْنِي فِيهِ مِنْ سَخَطِكَ وَنَقِمَاتِكَ، وَوَفِّقْنِي فِيهِ لِقِرَاءَةِ آيَاتِكَ، بِرَحْمَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ.',
    source: 'أدعية أيام شهر رمضان المباركة',
    fadl: 'سؤال التوفيق لتلاوة القرآن والعمل بما يرضي الله.',
  },
  {
    title: 'دعاء اليوم الثالث من رمضان',
    arabic:
      'اللَّهُمَّ ارْزُقْنِي فِيهِ الذِّهْنَ وَالتَّنْبِيهَ، وَبَاعِدْنِي فِيهِ مِنَ السَّفَاهَةِ وَالتَّمْوِيهِ، وَاجْعَلْ لِي نَصِيبًا مِنْ كُلِّ خَيْرٍ تُنْزِلُ فِيهِ بِجُودِكَ يَا أَجْوَدَ الأَجْوَدِينَ.',
    source: 'أدعية أيام شهر رمضان المباركة',
    fadl: 'طلب النصيب الوافر من بركات الشهر ونفحاته.',
  },
  {
    title: 'دعاء اليوم الرابع من رمضان',
    arabic:
      'اللَّهُمَّ قَوِّنِي فِيهِ عَلَى إِقَامَةِ أَمْرِكَ، وَأَذِقْنِي فِيهِ حَلَاوَةَ ذِكْرِكَ، وَأَوْزِعْنِي فِيهِ لِأَدَاءِ شُكْرِكَ بِكَرَمِكَ، وَاحْفَظْنِي فِيهِ بِحِفْظِكَ وَسِتْرِكَ يَا أَبْصَرَ النَّاظِرِينَ.',
    source: 'أدعية أيام شهر رمضان المباركة',
    fadl: 'الاستعانة بالله على الطاعة وتذوق حلاوة الذكر والشكر.',
  },
  {
    title: 'دعاء اليوم الخامس من رمضان',
    arabic:
      'اللَّهُمَّ اجْعَلْنِي فِيهِ مِنَ المُسْتَغْفِرِينَ، وَاجْعَلْنِي فِيهِ مِنْ عِبَادِكَ الصَّالِحِينَ القَانِتِينَ، وَاجْعَلْنِي فِيهِ مِنْ أَوْلِيَائِكَ المُقَرَّبِينَ بِرَأْفَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ.',
    source: 'أدعية أيام شهر رمضان المباركة',
    fadl: 'الانتظام في سلك المستغفرين بالأسحار والقانتين.',
  },
  {
    title: 'دعاء العشر الأوائل (رحمة الله الواسعة)',
    arabic:
      'اللَّهُمَّ يَا وَاسِعَ الرَّحْمَةِ، شَمِلْنَا فِي هَذِهِ الأَيَّامِ المُبَارَكَةِ بِرَحْمَتِكَ الَّتِي وَسِعَتْ كُلَّ شَيْءٍ، وَاشْرَحْ صُدُورَنَا لِلْإِيمَانِ، وَبَلِّغْنَا تَمَامَ الصِّيَامِ وَالقِيَامِ عَلَى الوَجْهِ الَّذِي يُرْضِيكَ عَنَّا.',
    source: 'دعاء جامع لرمضان',
    fadl: 'مناجاة جامعة لطلب الرحمة والقبول في أيام رمضان.',
  },
  {
    title: 'دعاء العشر الأوسط (مغفرة الذنوب)',
    arabic:
      'اللَّهُمَّ اغْفِرْ لَنَا فِي شَهْرِ رَمَضَانَ مَا قَدَّمْنَا وَمَا أَخَّرْنَا، وَمَا أَسْرَرْنَا وَمَا أَعْلَنَّا، وَطَهِّرْ قُلُوبَنَا مِنَ النِّفَاقِ، وَأَعْمَالَنَا مِنَ الرِّيَاءِ، وَأَلْسِنَتَنَا مِنَ الكَذِبِ، وَأَعْيُنَنَا مِنَ الخِيَانَةِ.',
    source: 'دعاء جامع لرمضان',
    fadl: 'تزكية النفس وطلب المغفرة الخالصة في شهر الصيام.',
  },
  {
    title: 'دعاء العشر الأواخر والعتق من النيران',
    arabic:
      'اللَّهُمَّ إِنَّكَ جَعَلْتَ فِي كُلِّ لَيْلَةٍ مِنْ لَيَالِي رَمَضَانَ عُتَقَاءَ مِنَ النَّارِ، فَاجْعَلْنَا وَوَالِدِينَا وَأَهْلِينَا وَمَنْ نُحِبُّ مِنْ عُتَقَائِكَ مِنَ النَّارِ، وَبَلِّغْنَا لَيْلَةَ القَدْرِ وَاجْعَلْنَا فِيهَا مِنَ المَقْبُولِينَ الفَائِزِينَ.',
    source: 'دعاء جامع للعشر الأواخر',
    fadl: 'أعظم ما يسأله المؤمن في ليالي العشر الأواخر من رمضان.',
  },
];

export const RamadanModal: React.FC<RamadanModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateFastingTracker,
  onOpenQuranReader,
}) => {
  const [activeTab, setActiveTab] = useState<RamadanTab>('index');
  const [dayFilter, setDayFilter] = useState<'all' | number>('all');
  const [selectedDay, setSelectedDay] = useState<RamadanImsakiaDay | null>(null);
  const [shareFeedback, setShareFeedback] = useState(false);

  const [currency, setCurrency] = useState('ج.م');
  const [hawlPassed, setHawlPassed] = useState(true);
  const [nisabBasis, setNisabBasis] = useState<'gold' | 'silver'>('gold');
  const [cashSavings, setCashSavings] = useState('');
  const [bankDeposits, setBankDeposits] = useState('');
  const [receivableDebts, setReceivableDebts] = useState('');
  const [owedDebts, setOwedDebts] = useState('');
  const [gold24Grams, setGold24Grams] = useState('');
  const [gold21Grams, setGold21Grams] = useState('');
  const [gold18Grams, setGold18Grams] = useState('');
  const [silverGrams, setSilverGrams] = useState('');
  const [gold24Price, setGold24Price] = useState('4100');
  const [silverPrice, setSilverPrice] = useState('50');
  const [stocksValue, setStocksValue] = useState('');
  const [tradeRealEstate, setTradeRealEstate] = useState('');
  const [tradeLand, setTradeLand] = useState('');
  const [rentalSavings, setRentalSavings] = useState('');

  useEffect(() => {}, [isOpen]);

  if (!isOpen) return null;

  const parseNum = (val: string): number => {
    const cleaned = val.replace(/,/g, '').trim();
    const n = parseFloat(cleaned);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const goldUnitPrice = Math.max(1, parseNum(gold24Price));
  const silverUnitPrice = Math.max(1, parseNum(silverPrice));
  const goldNisabValue = 85 * goldUnitPrice;
  const silverNisabValue = 595 * silverUnitPrice;
  const nisabThreshold = nisabBasis === 'gold' ? goldNisabValue : silverNisabValue;

  const totalCashAssets =
    parseNum(cashSavings) + parseNum(bankDeposits) + parseNum(receivableDebts);
  const netCashAssets = Math.max(0, totalCashAssets - parseNum(owedDebts));

  const equivalentGold24Grams =
    parseNum(gold24Grams) +
    parseNum(gold21Grams) * (21 / 24) +
    parseNum(gold18Grams) * (18 / 24);
  const totalMetalsValue =
    equivalentGold24Grams * goldUnitPrice + parseNum(silverGrams) * silverUnitPrice;

  const totalInvestmentsValue =
    parseNum(stocksValue) +
    parseNum(tradeRealEstate) +
    parseNum(tradeLand) +
    parseNum(rentalSavings);

  const totalZakatableWealth = netCashAssets + totalMetalsValue + totalInvestmentsValue;
  const isZakatDue =
    totalZakatableWealth >= nisabThreshold && hawlPassed && totalZakatableWealth > 0;

  const cashZakat = isZakatDue ? netCashAssets * 0.025 : 0;
  const metalsZakat = isZakatDue ? totalMetalsValue * 0.025 : 0;
  const investmentsZakat = isZakatDue ? totalInvestmentsValue * 0.025 : 0;
  const totalZakatDue = isZakatDue ? totalZakatableWealth * 0.025 : 0;

  const handleResetZakat = () => {
    setCashSavings('');
    setBankDeposits('');
    setReceivableDebts('');
    setOwedDebts('');
    setGold24Grams('');
    setGold21Grams('');
    setGold18Grams('');
    setSilverGrams('');
    setStocksValue('');
    setTradeRealEstate('');
    setTradeLand('');
    setRentalSavings('');
    setHawlPassed(true);
  };

  const imsakiaDays = calculateRamadanImsakia(
    user.city,
    user.calculationMethod,
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    undefined,
    user.dstMode,
    user.highLatitudeRule || 'angle_based'
  );

  const todayPrayers = calculatePrayerTimes(
    user.city,
    new Date(),
    user.calculationMethod,
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode,
    user.highLatitudeRule || 'angle_based'
  );

  const todayFajr = todayPrayers.find((p) => p.key === 'fajr');
  const todayMaghrib = todayPrayers.find((p) => p.key === 'maghrib');

  const tracker = user.ramadanFastingTracker || {};
  const fastedDaysCount = Object.values(tracker).filter((r) => r.fasted).length;
  const remainingDaysCount = Math.max(0, 30 - fastedDaysCount);
  const fastingPercent = Math.round((fastedDaysCount / 30) * 100);
  const taraweehDaysCount = Object.values(tracker).filter((r) => r.taraweeh).length;
  const todayRamadanDay = imsakiaDays.find((d) => d.isToday)?.dayNumber || 1;

  const toggleDayField = (
    dayNumber: number,
    field: keyof RamadanFastingDayRecord
  ) => {
    if (!onUpdateFastingTracker) return;
    const current: RamadanFastingDayRecord = tracker[dayNumber] || {
      fasted: false,
      prayedCongregation: false,
      taraweeh: false,
      charity: false,
      quranRead: false,
    };
    onUpdateFastingTracker(dayNumber, { [field]: !current[field] });
  };

  const handleShareImsakia = async () => {
    const imsakTime = todayFajr
      ? new Date(todayFajr.timestamp.getTime() - 600000).toLocaleTimeString(
          'ar-EG',
          { hour: '2-digit', minute: '2-digit' }
        )
      : '';
    await shareIslamicText({
      title: `إمساكية شهر رمضان المبارك - ${user.city.name}`,
      body: `مواعيد اليوم في ${user.city.name} (${user.city.country}):\n• موعد الإمساك: ${imsakTime}\n• أذان الفجر: ${todayFajr?.time || ''}\n• أذان المغرب (الإفطار): ${todayMaghrib?.time || ''}`,
      source: 'تطبيق رفيق المسلم',
      extraFooter: 'تقبل الله منا ومنكم الصيام والقيام وصالح الأعمال 🌙',
    });
    setShareFeedback(true);
    setTimeout(() => setShareFeedback(false), 2500);
  };

  const indexSections: Array<{
    id: RamadanTab;
    num: number;
    title: string;
    subtitle: string;
    badge: string;
  }> = [
    {
      id: 'zakat',
      num: 1,
      title: 'حاسبة الزكاة الشاملة (المال، الذهب والفضة، الأسهم والعقارات)',
      subtitle: 'حساب دقيق للزكاة المستحقة بنسبة 2.5% عند بلوغ النصاب ومرور الحول',
      badge: '2.5% زكاة',
    },
    {
      id: 'imsakiya',
      num: 2,
      title: 'إمساكية 30 يوماً ومواقيت الإفطار والسحور',
      subtitle: `جدول الإمساكية الفلكي الكامل لمدينة ${user.city.name} مع تفاصيل كل يوم`,
      badge: '30 يوماً',
    },
    {
      id: 'tracker',
      num: 3,
      title: 'يوميات الصائم ومتابعة العبادات اليومية',
      subtitle: `سجل صيامك وصلواتك والتراويح والصدقة (${fastedDaysCount}/30 يوماً مسجلاً)`,
      badge: `${fastedDaysCount}/30 يوم`,
    },
    {
      id: 'duas',
      num: 4,
      title: 'أدعية رمضان والإفطار والسحور والعتق',
      subtitle: 'أدعية مأثورة لكل أيام الشهر والعشر الأواخر مع المشاركة كبطاقة مصورة',
      badge: `${RAMADAN_DUAS.length} دعاء`,
    },
    {
      id: 'khatma',
      num: 5,
      title: 'جدول ختمة القرآن الكريم في رمضان',
      subtitle: 'خطط منظمة لختم القرآن مرة أو مرتين أو ثلاث مرات مع متابعة القراءة',
      badge: '3 خطط',
    },
    {
      id: 'last10',
      num: 6,
      title: 'العشر الأواخر وتحري ليلة القدر المباركة',
      subtitle: 'الليالي الوترية، دعاء ليلة القدر، وبرنامج إحياء العشر الأواخر',
      badge: 'ليلة القدر',
    },
    {
      id: 'fiqh',
      num: 7,
      title: 'موسوعة فقه الصيام وزكاة الفطر بالأدلة',
      subtitle: 'أحكام الصيام، المفطرات، الرخص الشرعية، وأحكام زكاة الفطر بالتفصيل',
      badge: `${RAMADAN_FIQH_ENCYCLOPEDIA.length} أبواب`,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none animate-fadeIn">
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden text-[#172A28] relative">
        <div
          className="moazen-widget text-[#172A28] px-4 pt-5 pb-3 flex items-center justify-between shadow-sm border-b border-[#D6C18D] relative shrink-0"
          dir="rtl"
        >
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                if (activeTab === 'index') {
                  onClose();
                } else {
                  setActiveTab('index');
                }
              }}
              className="w-10 h-10 rounded-full bg-[#F7F6F2] hover:bg-gray-200 flex items-center justify-center text-[#172A28] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="text-right">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base sm:text-lg font-bold font-cairo text-[#172A28]">
                  {activeTab === 'index'
                    ? 'قسم شهر رمضان المبارك'
                    : activeTab === 'zakat'
                      ? 'حاسبة الزكاة الشاملة (2.5%)'
                      : activeTab === 'imsakiya'
                        ? 'إمساكية 30 يوماً'
                        : activeTab === 'tracker'
                          ? 'يوميات الصائم ومتابعة العبادات'
                          : activeTab === 'duas'
                            ? 'أدعية رمضان والعتق من النيران'
                            : activeTab === 'khatma'
                              ? 'جدول ختمة القرآن الكريم'
                              : activeTab === 'last10'
                                ? 'العشر الأواخر وليلة القدر'
                                : 'موسوعة فقه الصيام وزكاة الفطر'}
                </h2>
                <span className="text-[10px] bg-[#C5A059]/15 text-[#9A7732] px-2 py-0.5 rounded-full font-bold">
                  1447 هـ
                </span>
              </div>
              <span className="text-[11px] text-gray-500 block">
                {activeTab === 'index'
                  ? `فهرس رمضان المنظم • مدينة ${user.city.name} (${user.city.country})`
                  : 'صفحة مستقلة للتفاصيل • اضغط للعودة إلى فهرس رمضان'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab !== 'index' && (
              <button
                onClick={() => setActiveTab('index')}
                className="moazen-widget flex items-center gap-1 px-2.5 py-2 rounded-xl text-[#172A28] border border-gray-200 text-xs font-bold cursor-pointer"
              >
                <span>الفهرس</span>
              </button>
            )}
            <button
              onClick={handleShareImsakia}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] transition-colors cursor-pointer text-white text-xs font-bold"
              title="مشاركة الإمساكية"
            >
              <Share2 className="w-4 h-4 text-[#C5A059]" />
              <span>مشاركة</span>
            </button>
          </div>
        </div>

        {shareFeedback && (
          <div className="bg-emerald-600 text-white text-xs font-bold py-1.5 px-4 text-center shrink-0">
            ✓ تم تجهيز ومشاركة مواعيد الإمساكية بنجاح!
          </div>
        )}

        {activeTab !== 'index' && (
          <div
            className="bg-white px-4 py-2 border-b border-gray-200 flex items-center justify-between shrink-0"
            dir="rtl"
          >
            <button
              onClick={() => setActiveTab('index')}
              className="moazen-widget flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#104B40] text-xs font-bold cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
              <span>العودة إلى فهرس رمضان الرئيسي</span>
            </button>
            <span className="text-[11px] font-bold text-[#C5A059]">
              صفحة مستقلة للتفاصيل
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {activeTab === 'index' && (
            <div className="space-y-2.5" dir="rtl">
              <div className="moazen-widget rounded-2xl p-3.5 border border-gray-100 shadow-xs flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-[#172A28] font-cairo">
                    فهرس أقسام وعناصر شهر رمضان
                  </h3>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    اختر أي قسم من الفهرس الرأسي لفتح صفحته المستقلة بكامل التفاصيل
                  </p>
                </div>
                <span className="text-xs font-bold text-[#C5A059] bg-[#F7F6F2] px-3 py-1 rounded-full">
                  7 أقسام
                </span>
              </div>

              {indexSections.map((sec) => (
                <button
                  key={sec.id}
                  onClick={() => setActiveTab(sec.id)}
                  className="moazen-widget w-full text-right p-4 rounded-2xl border border-gray-100 hover:border-[#C5A059]/60 shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#104B40] text-[#C5A059] font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                      {sec.num}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#172A28] group-hover:text-[#104B40] transition-colors">
                        {sec.title}
                      </h4>
                      <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                        {sec.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#C5A059]/15 text-[#9A7732]">
                      {sec.badge}
                    </span>
                    <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-[#104B40] transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'zakat' && (
            <div className="space-y-3.5 text-right" dir="rtl">
              <div className="moazen-widget p-4 rounded-2xl shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#104B40]/10 border border-[#104B40]/20 flex items-center justify-center text-[#104B40]">
                      <Calculator className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black font-cairo text-[#104B40]">
                        نتيجة حساب الزكاة الشرعية (2.5%)
                      </h3>
                      <span className="text-[10px] text-[#4B5B58] block">
                        ربع العشر (2.5%) عند بلوغ النصاب ومرور الحول القمري (الهجري)
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetZakat}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#104B40]/10 hover:bg-[#104B40]/20 text-[#104B40] text-xs font-bold transition-colors cursor-pointer"
                    title="إعادة الحساب وتصفير القيم"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة الحساب</span>
                  </button>
                </div>

                <div className="moazen-widget-sub rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <span className="text-[11px] text-[#4B5B58] block font-bold">
                      إجمالي الزكاة المستحقة الواجب إخراجها:
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-[#104B40]">
                        {totalZakatDue.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="text-xs font-bold text-[#9A7732]">
                        {currency}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1">
                    <span
                      className={`text-[11px] font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 w-fit ${
                        isZakatDue
                          ? 'bg-emerald-600/15 text-emerald-800 border border-emerald-700/25'
                          : 'bg-[#C5A059]/20 text-[#7A591B] border border-[#C5A059]/40'
                      }`}
                    >
                      {isZakatDue
                        ? '✓ بلغ النصاب وحال عليه الحول — تجب فيه الزكاة'
                        : hawlPassed
                          ? totalZakatableWealth === 0
                            ? 'أدخل قيم الأموال بالأسفل لبدء الحساب'
                            : 'لم يبلغ النصاب الشرعي بعد'
                          : 'لم يمر الحول الكامل بعد'}
                    </span>
                    <span className="text-[10px] text-[#4B5B58] font-mono">
                      إجمالي الوعاء الزكوي:{' '}
                      {totalZakatableWealth.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currency} | النصاب:{' '}
                      {nisabThreshold.toLocaleString('en-US', {
                        maximumFractionDigits: 0,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="moazen-widget-sub rounded-xl p-2">
                    <span className="text-[10px] text-[#4B5B58] block">
                      زكاة المال والنقود
                    </span>
                    <span className="text-xs font-black font-mono text-[#104B40] mt-0.5 block">
                      {cashZakat.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                  <div className="moazen-widget-sub rounded-xl p-2">
                    <span className="text-[10px] text-[#4B5B58] block">
                      زكاة الذهب والفضة
                    </span>
                    <span className="text-xs font-black font-mono text-[#104B40] mt-0.5 block">
                      {metalsZakat.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                  <div className="moazen-widget-sub rounded-xl p-2">
                    <span className="text-[10px] text-[#4B5B58] block">
                      الأسهم والعقارات
                    </span>
                    <span className="text-xs font-black font-mono text-[#104B40] mt-0.5 block">
                      {investmentsZakat.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                </div>
              </div>

              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-[#104B40]" />
                    <h4 className="text-xs font-black text-[#172A28]">
                      إعدادات النصاب الشرعي ومرور الحول والعملة
                    </h4>
                  </div>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="bg-[#F7F6F2] border border-gray-200 rounded-xl px-2.5 py-1 text-xs font-bold text-[#172A28]"
                  >
                    <option value="ج.م">جنيه مصري (ج.م)</option>
                    <option value="ر.س">ريال سعودي (ر.س)</option>
                    <option value="د.إ">درهم إماراتي (د.إ)</option>
                    <option value="د.ك">دينار كويتي (د.ك)</option>
                    <option value="$">دولار أمريكي ($)</option>
                    <option value="€">يورو (€)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      سعر جرام الذهب عيار 24 اليوم ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold24Price}
                      onChange={(e) => setGold24Price(e.target.value)}
                      placeholder="مثال: 4100"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                    <span className="text-[10px] text-gray-500 mt-0.5 block">
                      نصاب الذهب (85 جرام عيار 24) ={' '}
                      {goldNisabValue.toLocaleString('en-US', {
                        maximumFractionDigits: 0,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      سعر جرام الفضة الخام اليوم ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={silverPrice}
                      onChange={(e) => setSilverPrice(e.target.value)}
                      placeholder="مثال: 50"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                    <span className="text-[10px] text-gray-500 mt-0.5 block">
                      نصاب الفضة (595 جرام) ={' '}
                      {silverNisabValue.toLocaleString('en-US', {
                        maximumFractionDigits: 0,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-700">
                      معيار حساب النصاب:
                    </span>
                    <button
                      type="button"
                      onClick={() => setNisabBasis('gold')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        nisabBasis === 'gold'
                          ? 'bg-[#104B40] text-white'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      نصاب الذهب (85 جرام)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNisabBasis('silver')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        nisabBasis === 'silver'
                          ? 'bg-[#104B40] text-white'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      نصاب الفضة (595 جرام)
                    </button>
                  </div>

                  <label className="moazen-widget flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-xl border border-gray-200">
                    <input
                      type="checkbox"
                      checked={hawlPassed}
                      onChange={(e) => setHawlPassed(e.target.checked)}
                      className="w-4 h-4 accent-[#104B40] rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#172A28]">
                      مرور الحول القمري (عام هجري كامل)
                    </span>
                  </label>
                </div>
              </div>

              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#104B40] flex items-center justify-center">
                      <Coins className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#172A28]">
                        1. زكاة المال (النقود والمدخرات البنكية)
                      </h4>
                      <span className="text-[10px] text-gray-500">
                        النقود السائلة، الحسابات البنكية، الودائع، والديون المرجوة الأداء
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-[#104B40] bg-emerald-50 px-2.5 py-1 rounded-lg">
                    صافي المال: {netCashAssets.toLocaleString('en-US')} {currency}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      النقود السائلة والأرصدة البنكية ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={cashSavings}
                      onChange={(e) => setCashSavings(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      الودائع والشهادات والمحافظ المالية ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={bankDeposits}
                      onChange={(e) => setBankDeposits(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      أموال وديون لك عند الغير مرجوة السداد ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={receivableDebts}
                      onChange={(e) => setReceivableDebts(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-rose-700 block mb-1">
                      يُخصم: الديون والالتزامات الحالةّ الواجبة السداد ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={owedDebts}
                      onChange={(e) => setOwedDebts(e.target.value)}
                      placeholder="0"
                      className="w-full bg-rose-50/50 border border-rose-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>

              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 text-[#9A7732] flex items-center justify-center">
                      <Gem className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#172A28]">
                        2. زكاة الذهب والفضة (بالجرام)
                      </h4>
                      <span className="text-[10px] text-gray-500">
                        السبائك، الجنيهات الذهبية، والذهب المدخر (يُحسب تلقائياً حسب العيار)
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-[#9A7732] bg-amber-50 px-2.5 py-1 rounded-lg">
                    القيمة:{' '}
                    {totalMetalsValue.toLocaleString('en-US', {
                      maximumFractionDigits: 0,
                    })}{' '}
                    {currency}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      ذهب عيار 24 (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold24Grams}
                      onChange={(e) => setGold24Grams(e.target.value)}
                      placeholder="0 جرام"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      ذهب عيار 21 (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold21Grams}
                      onChange={(e) => setGold21Grams(e.target.value)}
                      placeholder="0 جرام"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      ذهب عيار 18 (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold18Grams}
                      onChange={(e) => setGold18Grams(e.target.value)}
                      placeholder="0 جرام"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      الفضة المدخرة (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={silverGrams}
                      onChange={(e) => setSilverGrams(e.target.value)}
                      placeholder="0 جرام"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>
                </div>

                {equivalentGold24Grams > 0 && (
                  <div className="bg-amber-50/70 border border-amber-200/70 rounded-xl px-3 py-2 text-[11px] text-amber-950 flex items-center justify-between">
                    <span>
                      إجمالي الذهب مكافئاً لعيار 24 الصافي:{' '}
                      <strong>{equivalentGold24Grams.toFixed(2)} جرام</strong>
                    </span>
                    <span className="font-bold">
                      زكاة الذهب والفضة (2.5%):{' '}
                      {(totalMetalsValue * 0.025).toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currency}
                    </span>
                  </div>
                )}
              </div>

              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#172A28]">
                        3. زكاة الأسهم والعقارات والأراضي التجارية
                      </h4>
                      <span className="text-[10px] text-gray-500">
                        الأسهم الاستثمارية، العقارات والأراضي المعدة للبيع والتجارة، وصافي الإيجارات المدخرة
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg">
                    القيمة:{' '}
                    {totalInvestmentsValue.toLocaleString('en-US', {
                      maximumFractionDigits: 0,
                    })}{' '}
                    {currency}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      القيمة السوقية للأسهم والصناديق الاستثمارية ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stocksValue}
                      onChange={(e) => setStocksValue(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      قيمة العقارات المعدة للتجارة والبيع ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tradeRealEstate}
                      onChange={(e) => setTradeRealEstate(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      قيمة الأراضي المعروضة أو المملوكة بنية التجارة ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tradeLand}
                      onChange={(e) => setTradeLand(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      صافي عوائد وإيجارات العقارات المدخرة ({currency}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={rentalSavings}
                      onChange={(e) => setRentalSavings(e.target.value)}
                      placeholder="0"
                      className="moazen-widget w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#172A28] focus:outline-none focus:border-[#104B40]"
                    />
                  </div>
                </div>

                <div className="moazen-widget p-3 rounded-xl border border-gray-200/70 text-[11px] text-gray-600 leading-relaxed">
                  <strong className="text-[#104B40]">تنبيه فقهي مهم:</strong> العقار
                  السكني الشخصي أو السيارة الخاصة لا زكاة في عينها، أما العقارات والأراضي
                  المشتراة بنية التجارة والبيع فتجب الزكاة في قيمتها السوقية الكاملة
                  (2.5%)، والعقارات المؤجرة تجب الزكاة في صافي إيرادها المدخر إذا بلغ
                  النصاب وحال عليه الحول.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'imsakiya' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-right">
                <span className="text-[11px] text-gray-500">
                  الحساب الفلكي: {user.city.name} • {user.calculationMethod}
                </span>
                <h3 className="text-xs font-black text-gray-900">
                  جدول إمساكية شهر رمضان المبارك
                </h3>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setDayFilter('all')}
                  className={`text-[11px] font-bold px-3 py-1 rounded-xl transition-all cursor-pointer shrink-0 ${
                    dayFilter === 'all'
                      ? 'bg-[#104B40] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  كامل الشهر (30 يوم)
                </button>
                {[1, 5, 10, 15, 20, 25, 27, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDayFilter(d)}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer shrink-0 ${
                      dayFilter === d
                        ? 'bg-[#104B40] text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    يوم {d}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {imsakiaDays
                  .filter((d) => dayFilter === 'all' || d.dayNumber === dayFilter)
                  .map((day) => (
                    <div
                      key={day.dayNumber}
                      onClick={() =>
                        setSelectedDay(
                          selectedDay?.dayNumber === day.dayNumber ? null : day
                        )
                      }
                      className={`p-3 rounded-2xl border transition-all cursor-pointer text-right ${
                        day.isToday
                          ? 'bg-emerald-50/90 border-emerald-400 shadow-sm'
                          : 'bg-white border-gray-100 hover:border-gray-200 shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-md font-bold">
                            صيام {day.fastingDurationStr}
                          </span>
                          {day.isToday && (
                            <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold">
                              اليوم
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div>
                            <span className="text-xs font-black text-gray-900 block font-quran">
                              {day.hijriDate}
                            </span>
                            <span className="text-[10px] text-gray-400 font-sans block">
                              {day.gregorianDateStr}
                            </span>
                          </div>
                          <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-900 font-bold text-xs flex items-center justify-center">
                            {day.dayNumber}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-6 gap-1 mt-2.5 pt-2 border-t border-gray-100 text-center font-mono">
                        <div className="bg-amber-50/60 p-1 rounded-lg">
                          <span className="text-[9px] text-amber-800 font-sans block font-bold">
                            الإمساك
                          </span>
                          <span className="text-[11px] font-bold text-gray-800">
                            {day.imsak}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-1 rounded-lg">
                          <span className="text-[9px] text-gray-500 font-sans block">
                            الفجر
                          </span>
                          <span className="text-[11px] font-bold text-gray-800">
                            {day.fajr}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-1 rounded-lg">
                          <span className="text-[9px] text-gray-500 font-sans block">
                            الشروق
                          </span>
                          <span className="text-[11px] font-bold text-gray-800">
                            {day.sunrise}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-1 rounded-lg">
                          <span className="text-[9px] text-gray-500 font-sans block">
                            الظهر
                          </span>
                          <span className="text-[11px] font-bold text-gray-800">
                            {day.dhuhr}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-1 rounded-lg">
                          <span className="text-[9px] text-gray-500 font-sans block">
                            العصر
                          </span>
                          <span className="text-[11px] font-bold text-gray-800">
                            {day.asr}
                          </span>
                        </div>
                        <div className="bg-emerald-100/70 p-1 rounded-lg border border-emerald-300/50">
                          <span className="text-[9px] text-emerald-900 font-sans block font-black">
                            الإفطار
                          </span>
                          <span className="text-[11px] font-black text-emerald-950">
                            {day.maghrib}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {activeTab === 'tracker' && (
            <div className="space-y-3" dir="rtl">
              <div className="moazen-widget p-4 rounded-2xl border border-[#D6C18D] shadow-sm text-right space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-[#104B40] font-cairo">
                      متابعة الصيام ويوميات الصائم (30 يوماً)
                    </h4>
                    <p className="text-[11px] text-[#4B5B58] mt-0.5 leading-relaxed">
                      حدد حالة كل يوم (صائم / مفطر) وتابع صلواتك والقيام مع حفظ تلقائي فوري على جهازك.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleDayField(todayRamadanDay, 'fasted')}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 transition-all cursor-pointer border ${
                      tracker[todayRamadanDay]?.fasted
                        ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                        : 'bg-[#104B40] text-white border-[#C5A059]/60 hover:bg-[#0B3D35]'
                    }`}
                  >
                    {tracker[todayRamadanDay]?.fasted
                      ? `✓ صمت اليوم (${todayRamadanDay})`
                      : `تسجيل صيام اليوم (${todayRamadanDay})`}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#104B40]">
                    <span>نسبة إنجاز صيام الشهر الكريم</span>
                    <span className="font-mono">
                      {fastingPercent}% ({fastedDaysCount}/30)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-[#EDE2C8] rounded-full overflow-hidden border border-[#D6C18D]/70">
                    <div
                      className="h-full bg-gradient-to-l from-[#104B40] to-emerald-600 rounded-full transition-all duration-300"
                      style={{ width: `${fastingPercent}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
                  <div className="moazen-widget-sub p-2.5 rounded-xl border border-emerald-700/20">
                    <span className="text-lg font-black text-emerald-800 font-mono block">
                      {fastedDaysCount}
                    </span>
                    <span className="text-[10px] font-bold text-[#104B40]">
                      تم صيامه (صائم)
                    </span>
                  </div>
                  <div className="moazen-widget-sub p-2.5 rounded-xl border border-amber-700/20">
                    <span className="text-lg font-black text-[#9A7732] font-mono block">
                      {remainingDaysCount}
                    </span>
                    <span className="text-[10px] font-bold text-[#4B5B58]">
                      مفطر / متبقي من 30
                    </span>
                  </div>
                  <div className="moazen-widget-sub p-2.5 rounded-xl border border-[#D6C18D]">
                    <span className="text-lg font-black text-[#104B40] font-mono block">
                      {taraweehDaysCount}
                    </span>
                    <span className="text-[10px] font-bold text-[#4B5B58]">
                      ليالي التراويح
                    </span>
                  </div>
                </div>
              </div>

              <div className="moazen-widget p-3.5 rounded-2xl border border-[#D6C18D] shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#104B40]">
                    لوحة أيام رمضان السريعة (اضغط على اليوم للتبديل بين صائم / مفطر)
                  </span>
                  <span className="text-[10px] text-[#8a6214] font-bold">
                    30 يوماً
                  </span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((dayNum) => {
                    const isFasted = !!tracker[dayNum]?.fasted;
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => toggleDayField(dayNum, 'fasted')}
                        className={`py-1.5 px-1 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                          isFasted
                            ? 'bg-[#104B40] text-white border-emerald-800 shadow-xs'
                            : 'bg-[#F6EEDC] text-[#4B5B58] border-[#D6C18D] hover:border-[#C5A059]'
                        }`}
                      >
                        <span className="text-[11px] font-black font-mono leading-none">
                          {dayNum}
                        </span>
                        <span className="text-[8px] font-bold mt-0.5 leading-none">
                          {isFasted ? 'صائم ✓' : 'مفطر'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                {imsakiaDays.map((day) => {
                  const rec: RamadanFastingDayRecord = tracker[day.dayNumber] || {
                    fasted: false,
                    prayedCongregation: false,
                    taraweeh: false,
                    charity: false,
                    quranRead: false,
                  };
                  return (
                    <div
                      key={day.dayNumber}
                      className="moazen-widget p-3 rounded-2xl border border-[#D6C18D] shadow-xs text-right space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                              rec.fasted
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {rec.fasted ? 'صائم ✓' : 'مفطر / غير مسجل'}
                          </span>
                          <span className="text-[10px] font-sans text-[#4B5B58]">
                            {day.gregorianDateStr}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold font-quran text-[#172A28]">
                            اليوم {day.dayNumber} من رمضان
                          </span>
                          <div className="w-5 h-5 rounded-full bg-[#104B40] text-[#F5D77F] text-[10px] font-bold flex items-center justify-center">
                            {day.dayNumber}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-1 pt-1 border-t border-[#D6C18D]/40 text-[10px] font-bold">
                        <button
                          onClick={() => toggleDayField(day.dayNumber, 'fasted')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            rec.fasted
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                              : 'bg-[#F6EEDC] text-[#4B5B58] border-[#D6C18D] hover:bg-[#EDE2C8]'
                          }`}
                        >
                          {rec.fasted ? (
                            <CircleCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>{rec.fasted ? 'صائم' : 'مفطر'}</span>
                        </button>
                        <button
                          onClick={() =>
                            toggleDayField(day.dayNumber, 'prayedCongregation')
                          }
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            rec.prayedCongregation
                              ? 'bg-[#104B40] text-white border-emerald-800 shadow-xs'
                              : 'bg-[#F6EEDC] text-[#4B5B58] border-[#D6C18D] hover:bg-[#EDE2C8]'
                          }`}
                        >
                          {rec.prayedCongregation ? (
                            <CircleCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>الصلوات بالمسجد</span>
                        </button>
                        <button
                          onClick={() => toggleDayField(day.dayNumber, 'taraweeh')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            rec.taraweeh
                              ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                              : 'bg-[#F6EEDC] text-[#4B5B58] border-[#D6C18D] hover:bg-[#EDE2C8]'
                          }`}
                        >
                          {rec.taraweeh ? (
                            <CircleCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>التراويح والقيام</span>
                        </button>
                        <button
                          onClick={() => toggleDayField(day.dayNumber, 'quranRead')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            rec.quranRead
                              ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                              : 'bg-[#F6EEDC] text-[#4B5B58] border-[#D6C18D] hover:bg-[#EDE2C8]'
                          }`}
                        >
                          {rec.quranRead ? (
                            <CircleCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>ورد القرآن</span>
                        </button>
                        <button
                          onClick={() => toggleDayField(day.dayNumber, 'charity')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            rec.charity
                              ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                              : 'bg-[#F6EEDC] text-[#4B5B58] border-[#D6C18D] hover:bg-[#EDE2C8]'
                          }`}
                        >
                          {rec.charity ? (
                            <CircleCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>صدقة اليوم</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'last10' && (
            <div className="space-y-3">
              <div className="moazen-widget p-4 rounded-2xl shadow-md text-right space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] bg-[#C5A059] text-emerald-950 font-black px-2.5 py-0.5 rounded-full">
                    خيرٌ من ألف شهر
                  </span>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black font-quran text-[#104B40]">
                      العشر الأواخر وليلة القدر
                    </h3>
                    <Star className="w-4 h-4 text-[#C5A059] fill-[#C5A059]" />
                  </div>
                </div>
                <p className="text-[11px] text-[#4B5B58] leading-relaxed font-sans">
                  كان النبي ﷺ إذا دخلت العشر الأواخر شد مئزره، وأحيا ليله، وأيقظ أهله
                  حرصاً على إدراك ليلة القدر التي قال الله تعالى عنها:{' '}
                  {'{لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ}'}.
                </p>
              </div>

              <div className="bg-amber-50/90 border border-amber-300/80 p-4 rounded-2xl text-center space-y-2">
                <span className="text-xs font-bold text-amber-900 block">
                  دعاء ليلة القدر الموصى به من النبي ﷺ
                </span>
                <p className="text-lg font-black font-quran text-emerald-950 leading-relaxed py-1">
                  «اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي»
                </p>
                <p className="text-[10px] text-amber-800 font-sans">
                  عن عائشة رضي الله عنها قالت: قلت يا رسول الله، أرأيت إن علمت أي ليلة
                  ليلة القدر ما أقول فيها؟ قال: «قولي: اللهم إنك عفو تحب العفو فاعف عني».
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-800 text-right">
                  ليالي الوتر المرجوة (تحري ليلة القدر):
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      night: 'ليلة 21 رمضان',
                      desc: 'أولى الليالي الوترية من العشر الأواخر',
                    },
                    {
                      night: 'ليلة 23 رمضان',
                      desc: 'الليلة الوترية الثانية، فضل عظيم واستغفار',
                    },
                    {
                      night: 'ليلة 25 رمضان',
                      desc: 'انتصاف العشر الأواخر ومضاعفة الاجتهاد',
                    },
                    {
                      night: 'ليلة 27 رمضان',
                      desc: 'أرجى الليالي عند جمهور من الصحابة والعلماء',
                    },
                    {
                      night: 'ليلة 29 رمضان',
                      desc: 'خاتمة الليالي الوترية ووداع الشهر الفضيل',
                    },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="moazen-widget p-3 rounded-xl border border-gray-200/80 text-right shadow-xs flex items-center justify-between"
                    >
                      <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                      <div>
                        <span className="text-xs font-bold font-quran text-gray-900 block">
                          {item.night}
                        </span>
                        <span className="text-[10px] text-gray-500 font-sans block mt-0.5">
                          {item.desc}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="moazen-widget p-3.5 rounded-2xl border border-gray-100 shadow-xs text-right space-y-2">
                <h4 className="text-xs font-black text-gray-800">
                  برنامج إحياء العشر الأواخر:
                </h4>
                <ul className="text-[11px] text-gray-600 space-y-1.5 list-disc list-inside">
                  <li>الاعتكاف أو لزوم المسجد ما تيسر بعد صلاة العشاء والتراويح.</li>
                  <li>صلاة التهجد في الثلث الأخير من الليل مع إطالة السجود والركوع.</li>
                  <li>الإكثار من الصدقة اليومية ولو بالقليل لنيل ثواب ألف شهر.</li>
                  <li>المحافظة على أذكار الصباح والمساء والاستغفار بالأسحار.</li>
                  <li>كثرة ترديد: «اللهم إنك عفو تحب العفو فاعف عني».</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'duas' && (
            <div className="space-y-3">
              <div className="text-right">
                <h3 className="text-xs font-black text-gray-900">
                  أدعية رمضان والإفطار والسحور المأثورة
                </h3>
                <span className="text-[11px] text-gray-500">
                  قال النبي ﷺ: «ثلاثة لا ترد دعوتهم: الصائم حتى يفطر...»
                </span>
              </div>

              <div className="space-y-2.5">
                {RAMADAN_DUAS.map((dua, idx) => (
                  <div
                    key={idx}
                    className="moazen-widget p-3.5 rounded-2xl border border-gray-100 shadow-xs text-right space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            shareOrDownloadAsImageCard({
                              categoryBadge: 'أدعية شهر رمضان المبارك',
                              title: dua.title,
                              mainText: dua.arabic,
                              referenceText: `${dua.source} — ${dua.fadl}`,
                            })
                          }
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-[#9A7732] hover:bg-amber-100 text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>بطاقة (5 خلفيات)</span>
                        </button>
                        <button
                          onClick={() =>
                            shareIslamicText({
                              title: `رمضان • ${dua.title}`,
                              body: dua.arabic,
                              source: `${dua.source} — ${dua.fadl}`,
                            })
                          }
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[#104B40] hover:bg-emerald-100 text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>نص</span>
                        </button>
                        <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-bold">
                          {dua.source}
                        </span>
                      </div>
                      <h4 className="text-xs font-black text-[#104B40] font-quran">
                        {dua.title}
                      </h4>
                    </div>
                    <p className="text-sm font-bold font-quran text-gray-900 bg-amber-50/50 p-2.5 rounded-xl border border-amber-200/60 leading-relaxed">
                      {dua.arabic}
                    </p>
                    <p className="text-[10px] text-gray-500 font-sans leading-relaxed">
                      {dua.fadl}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'khatma' && (
            <div className="space-y-3 text-right">
              <div className="moazen-widget p-4 rounded-2xl shadow-sm space-y-2">
                <h4 className="text-xs font-bold text-[#104B40]">
                  جدول ختم القرآن الكريم في رمضان
                </h4>
                <p className="text-[11px] text-[#4B5B58] leading-relaxed font-sans">
                  القرآن الكريم 604 صفحات، مقسم إلى 30 جزءاً. يمكنك اختيار وتيرة الختمة
                  التي تناسبك:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="moazen-widget p-3 rounded-2xl border border-emerald-200 shadow-xs text-center space-y-1">
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                    ختمة واحدة (30 يوماً)
                  </span>
                  <p className="text-base font-black text-gray-900 mt-1">
                    جزء واحد يومياً
                  </p>
                  <p className="text-[10px] text-gray-500">
                    20 صفحة في اليوم (4 صفحات بعد كل صلاة مكتوبة)
                  </p>
                </div>
                <div className="moazen-widget p-3 rounded-2xl border border-amber-200 shadow-xs text-center space-y-1">
                  <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                    ختمتان (15 يوماً لكل ختمة)
                  </span>
                  <p className="text-base font-black text-gray-900 mt-1">
                    جزآن يومياً
                  </p>
                  <p className="text-[10px] text-gray-500">
                    40 صفحة في اليوم (8 صفحات بعد كل صلاة مكتوبة)
                  </p>
                </div>
                <div className="moazen-widget p-3 rounded-2xl border border-teal-200 shadow-xs text-center space-y-1">
                  <span className="text-[10px] bg-teal-100 text-teal-800 font-bold px-2 py-0.5 rounded-full">
                    ثلاث ختمات (10 أيام لكل ختمة)
                  </span>
                  <p className="text-base font-black text-gray-900 mt-1">
                    3 أجزاء يومياً
                  </p>
                  <p className="text-[10px] text-gray-500">
                    60 صفحة في اليوم (12 صفحة بعد كل صلاة مكتوبة)
                  </p>
                </div>
              </div>

              {onOpenQuranReader && (
                <button
                  onClick={() => onOpenQuranReader(1, 1, user.lastReadPage || 1)}
                  className="w-full bg-[#104B40] hover:bg-[#0B3D35] text-white py-3 rounded-2xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>
                    متابعة القراءة من صفحة {user.lastReadPage || 1} (
                    {user.lastReadSurahName || 'سورة الفاتحة'})
                  </span>
                </button>
              )}
            </div>
          )}

          {activeTab === 'fiqh' && (
            <div className="space-y-3 text-right" dir="rtl">
              <div className="moazen-widget p-4 rounded-2xl border border-gray-100 shadow-xs">
                <h3 className="text-sm font-black text-[#104B40] font-cairo">
                  موسوعة فقه الصيام وفضائل رمضان وليلة القدر وزكاة الفطر
                </h3>
                <p className="text-[11px] text-gray-500 mt-1">
                  أحكام شرعية موثقة بأدلتها من القرآن الكريم والسنة النبوية الصحيحة
                  وأقوال أهل العلم.
                </p>
              </div>

              {RAMADAN_FIQH_ENCYCLOPEDIA.map((item) => (
                <div
                  key={item.id}
                  className="moazen-widget p-4 rounded-2xl border border-gray-100 shadow-xs space-y-2.5"
                >
                  <h4 className="text-sm font-black text-[#172A28] font-cairo border-b border-gray-100 pb-2">
                    {item.title}
                  </h4>
                  <p className="text-xs text-gray-700 leading-relaxed">
                    {item.summary}
                  </p>
                  <ul className="space-y-1.5 text-xs text-gray-800">
                    {item.details.map((detail, idx) => (
                      <li
                        key={idx}
                        className="moazen-widget p-2.5 rounded-xl leading-relaxed"
                      >
                        ✦ {detail}
                      </li>
                    ))}
                  </ul>
                  <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200/70">
                    <span className="text-[10px] font-bold text-[#9A7732] block mb-0.5">
                      الدليل الشرعي:
                    </span>
                    <p className="text-xs font-bold font-amiri text-[#172A28] leading-loose">
                      {item.evidence}
                    </p>
                  </div>
                  <div className="text-[10px] text-gray-500 pt-1">
                    <strong className="text-[#104B40]">المصدر الموثق:</strong>{' '}
                    {item.source}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
