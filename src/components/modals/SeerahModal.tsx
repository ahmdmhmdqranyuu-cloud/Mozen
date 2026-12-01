import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  Image as ImageIcon,
  Share2,
  Check,
  Copy,
  BookOpen,
  Sparkles,
  CircleCheck,
  Search,
  X,
  Award,
  ChevronLeft,
} from 'lucide-react';
import { SEERAH_TOPICS, SeerahTopicItem, SeerahCategory } from '../../data/seerahData';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';

interface SeerahModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SeerahModal: React.FC<SeerahModalProps> = ({ isOpen, onClose }) => {
  const [activeCategory, setActiveCategory] = useState<'all' | SeerahCategory>('all');
  const [selectedTopic, setSelectedTopic] = useState<SeerahTopicItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lineageExpanded, setLineageExpanded] = useState(false);

  const filteredTopics = useMemo(
    () =>
      SEERAH_TOPICS.filter((topic) => {
        const matchesCat = activeCategory === 'all' || topic.category === activeCategory;
        if (!searchQuery.trim()) return matchesCat;
        const q = searchQuery.trim();
        return (
          matchesCat &&
          (topic.title.includes(q) ||
            topic.subtitle.includes(q) ||
            topic.summary.includes(q) ||
            topic.details.some((d) => d.includes(q)))
        );
      }),
    [activeCategory, searchQuery]
  );

  const lineageTopic = useMemo(
    () => SEERAH_TOPICS.find((t) => t.id === 'seerah-lineage') || SEERAH_TOPICS[0],
    []
  );

  if (!isOpen) return null;

  const categoryTabs: Array<{ id: 'all' | SeerahCategory; label: string; count: number }> = [
    { id: 'all', label: 'الكل', count: SEERAH_TOPICS.length },
    {
      id: 'seerah',
      label: 'فصول السيرة ﷺ',
      count: SEERAH_TOPICS.filter((t) => t.category === 'seerah').length,
    },
    {
      id: 'battles',
      label: 'الغزوات',
      count: SEERAH_TOPICS.filter((t) => t.category === 'battles').length,
    },
    {
      id: 'wives',
      label: 'زوجات النبي ﷺ',
      count: SEERAH_TOPICS.filter((t) => t.category === 'wives').length,
    },
    {
      id: 'children',
      label: 'الأبناء والبنات',
      count: SEERAH_TOPICS.filter((t) => t.category === 'children').length,
    },
    {
      id: 'relatives',
      label: 'الأقارب والعائلة',
      count: SEERAH_TOPICS.filter((t) => t.category === 'relatives').length,
    },
    {
      id: 'sahaba',
      label: 'الصحابة',
      count: SEERAH_TOPICS.filter((t) => t.category === 'sahaba').length,
    },
    {
      id: 'sahabiyat',
      label: 'الصحابيات',
      count: SEERAH_TOPICS.filter((t) => t.category === 'sahabiyat').length,
    },
  ];

  const copyTopic = (topic: SeerahTopicItem) => {
    const text = `${topic.title}\n${topic.subtitle}\n\n${topic.summary}\n\n${topic.details.join('• ')}\n\nمن تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(topic.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const shareTopicText = async (topic: SeerahTopicItem) => {
    await shareIslamicText({
      title: topic.title,
      body: `${topic.summary}\n\n${topic.details.join('• ')}`,
      source: `${topic.categoryLabel} • ${topic.eraOrTitle}`,
      extraFooter: topic.lessons[0] ? `العبرة: ${topic.lessons[0]}` : undefined,
    });
  };

  const shareTopicCard = async (topic: SeerahTopicItem) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: topic.categoryLabel,
      title: topic.title,
      mainText: topic.summary,
      referenceText: topic.subtitle,
    });
  };

  if (selectedTopic) {
    const idx = SEERAH_TOPICS.findIndex((t) => t.id === selectedTopic.id);
    const prevTopic = idx > 0 ? SEERAH_TOPICS[idx - 1] : null;
    const nextTopic = idx < SEERAH_TOPICS.length - 1 ? SEERAH_TOPICS[idx + 1] : null;

    return (
      <div
        className="fixed inset-0 z-50 bg-[#FAF9F5] flex flex-col overflow-x-hidden animate-fadeIn"
        dir="rtl"
      >
        {/* Detail Top Bar */}
        <div className="bg-white text-[#172A28] px-4 pt-5 pb-3.5 shadow-xs border-b border-gray-100 shrink-0">
          <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setSelectedTopic(null)}
                className="moazen-widget flex items-center gap-1.5 px-3 py-2 rounded-xl text-[#104B40] font-bold text-xs transition-colors cursor-pointer shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للفهرس</span>
              </button>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#C5A059] block">
                  {selectedTopic.categoryLabel} • {selectedTopic.eraOrTitle}
                </span>
                <h2 className="text-sm sm:text-base font-bold font-cairo text-[#172A28] truncate">
                  {selectedTopic.title}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => shareTopicCard(selectedTopic)}
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#ebf5f1] hover:bg-[#104B40] text-[#104B40] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                title="مشاركة بـ 5 خلفيات إسلامية دون إنترنت"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">بطاقة مصورة</span>
              </button>
              <button
                onClick={() => shareTopicText(selectedTopic)}
                className="moazen-widget p-2 rounded-xl text-[#172A28] transition-colors cursor-pointer"
                title="مشاركة النص"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Detail Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 pb-20 max-w-2xl mx-auto w-full">
          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="px-3 py-1 rounded-full bg-[#C5A059]/15 text-[#9A7732] text-xs font-bold">
                {selectedTopic.categoryLabel} • {selectedTopic.eraOrTitle}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => copyTopic(selectedTopic)}
                  className="moazen-widget p-2 rounded-xl text-gray-700 transition-colors cursor-pointer"
                  title="نسخ"
                >
                  {copiedId === selectedTopic.id ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => shareTopicCard(selectedTopic)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#C5A059]/15 hover:bg-[#C5A059]/25 text-[#9A7732] text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>مشاركة بـ 5 خلفيات</span>
                </button>
              </div>
            </div>

            <h3 className="text-xl font-bold font-amiri text-[#172A28] mb-1.5 leading-relaxed">
              {selectedTopic.title}
            </h3>
            <p className="text-xs font-bold text-[#C5A059] mb-3">{selectedTopic.subtitle}</p>
            <p className="moazen-widget text-sm text-gray-700 leading-loose p-3.5 rounded-xl border border-gray-100">
              {selectedTopic.summary}
            </p>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <BookOpen className="w-4 h-4 text-[#C5A059]" />
              <h4 className="font-bold text-sm text-[#172A28]">التفاصيل والأحداث الكاملة</h4>
            </div>
            <div className="space-y-3">
              {selectedTopic.details.map((detail, dIdx) => (
                <div key={dIdx} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#C5A059]/15 text-[#9A7732] text-xs font-bold flex items-center justify-center shrink-0 mt-1">
                    {dIdx + 1}
                  </span>
                  <p className="text-sm text-gray-700 leading-loose flex-1">{detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <Sparkles className="w-4 h-4 text-[#C5A059]" />
              <h4 className="font-bold text-sm text-[#172A28]">مواقف خالدة ومآثر عظيمة</h4>
            </div>
            <div className="space-y-2.5">
              {selectedTopic.keyStances.map((stance, sIdx) => (
                <div
                  key={sIdx}
                  className="moazen-widget p-3 rounded-xl border border-gray-100 text-sm text-gray-800 leading-relaxed"
                >
                  • {stance}
                </div>
              ))}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <CircleCheck className="w-4 h-4 text-[#C5A059]" />
              <h4 className="font-bold text-sm text-[#172A28]">الدروس والعبر المستفادة</h4>
            </div>
            <div className="space-y-2">
              {selectedTopic.lessons.map((lesson, lIdx) => (
                <div
                  key={lIdx}
                  className="flex items-start gap-2 text-sm text-gray-700 leading-relaxed"
                >
                  <span className="text-[#C5A059] font-bold">✦</span>
                  <span>{lesson}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-gray-100 flex items-center justify-between gap-3">
            <button
              onClick={() => prevTopic && setSelectedTopic(prevTopic)}
              disabled={!prevTopic}
              className="moazen-widget flex-1 py-2.5 px-3 rounded-xl disabled:opacity-40 text-xs font-bold text-[#172A28] transition-colors text-right truncate cursor-pointer"
            >
              السابق: {prevTopic ? prevTopic.title : 'البداية'}
            </button>
            <button
              onClick={() => nextTopic && setSelectedTopic(nextTopic)}
              disabled={!nextTopic}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] disabled:opacity-40 text-xs font-bold text-white transition-colors text-left truncate cursor-pointer"
            >
              التالي: {nextTopic ? nextTopic.title : 'النهاية'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FAF9F5] flex flex-col overflow-x-hidden animate-fadeIn"
      dir="rtl"
    >
      {/* Top Bar */}
      <div className="bg-white text-[#172A28] px-4 pt-5 pb-3 shadow-xs border-b border-gray-100 shrink-0">
        <div className="max-w-2xl mx-auto w-full space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-[#F7F6F2] hover:bg-gray-200 flex items-center justify-center text-[#172A28] transition-colors cursor-pointer"
                aria-label="رجوع"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-bold font-cairo text-[#172A28]">
                  فهرس موسوعة السيرة النبوية الشريفة
                </h2>
                <p className="text-[11px] text-gray-500">
                  النسب الشريف لآدم • الغزوات • جميع الزوجات والأبناء والأقارب • اضغط لفتح الصفحة المستقلة
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#ebf5f1] text-[#104B40]">
              {filteredTopics.length} موضوع
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في السيرة، الغزوات، الزوجات، الأبناء والبنات، الأقارب..."
              className="moazen-widget w-full border border-gray-200 rounded-xl py-2 pr-9 pl-8 text-xs text-[#172A28] placeholder-gray-400 focus:outline-none focus:border-[#C5A059]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {categoryTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                  activeCategory === tab.id
                    ? 'bg-[#104B40] text-white border-[#104B40] shadow-xs'
                    : 'bg-white text-[#172A28] border-gray-200 hover:bg-gray-50'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 pb-20 max-w-2xl mx-auto w-full">
        {/* Noble Lineage Card */}
        <div className="moazen-widget rounded-2xl p-4 shadow-md relative overflow-hidden">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#C5A059]/20 border border-[#C5A059]/50 flex items-center justify-center text-[#9A7732] shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#9A7732] block">
                  بطاقة تعريفية شاملة • سيد ولد آدم ﷺ
                </span>
                <h3 className="text-sm sm:text-base font-bold font-cairo text-[#104B40]">
                  اسم ونسب النبي محمد ﷺ الكامل إلى آدم عليه السلام
                </h3>
              </div>
            </div>
            <button
              onClick={() => setSelectedTopic(lineageTopic)}
              className="px-2.5 py-1.5 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white font-black text-[11px] transition-colors shrink-0 cursor-pointer"
            >
              صفحة النسب الكاملة
            </button>
          </div>

          <div className="moazen-widget-sub rounded-xl p-3 text-right space-y-1.5">
            <p className="text-xs sm:text-sm font-quran text-[#172A28] leading-relaxed">
              <strong className="text-[#104B40]">من محمد ﷺ إلى عدنان:</strong> هُوَ أَبُو
              القَاسِمِ مُحَمَّدٌ ﷺ بنُ عَبْدِ اللهِ بنِ عَبْدِ المُطَّلِبِ بنِ هَاشِمٍ بنِ عَبْدِ مَنَافٍ
              بنِ قُصَيٍّ بنِ كِلَابِ بنِ مُرَّةَ بنِ كَعْبِ بنِ لُؤَيِّ بنِ غَالِبِ بنِ فِهْرٍ (قُرَيْش) بنِ
              مَالِكِ بنِ النَّضْرِ بنِ كِنَانَةَ بنِ خُزَيْمَةَ بنِ مُدْرِكَةَ بنِ إِلْيَاسَ بنِ مُضَرَ بنِ
              نِزَارِ بنِ مَعَدِّ بنِ عَدْنَانَ.
            </p>
            {lineageExpanded && (
              <>
                <p className="text-xs sm:text-sm font-quran text-[#172A28] leading-relaxed pt-1 border-t border-emerald-950/10">
                  <strong className="text-[#104B40]">من عدنان إلى إبراهيم الخليل:</strong> بنِ أُدَدَ
                  بنِ الهَمَيْسَعِ بنِ سَلَامَانَ بنِ عَوْصِ بنِ بُوزِ بنِ قَمْوَالِ بنِ أُبَيِّ بنِ
                  عَوَّامِ بنِ نَاشِدِ بنِ حَزَا بنِ بَلْدَاسِ بنِ يَدْلَافِ بنِ طَابِخِ بنِ جَاحِمِ
                  بنِ نَاحِشِ بنِ مَاخِي بنِ عَيْفِي بنِ عَبْقَرِ بنِ عُبَيْدِ بنِ الدُّعَا بنِ حَمْدَانَ
                  بنِ سَنْبَرِ بنِ يَثْرِبِي بنِ يَحْزُنَ بنِ يَلْحَنَ بنِ أَرْعَوَى بنِ عَيْضِ بنِ دَيْشَانَ
                  بنِ عَيْصَرِ بنِ أَفْنَادِ بنِ أَيْهَامِ بنِ مُقْصِرِ بنِ نَاحِثِ بنِ زَارِحِ بنِ سُمَيِّ
                  بنِ مُزِّي بنِ عَوْصَةَ بنِ عَرَامِ بنِ قَيْدَارَ بنِ إِسْمَاعِيلَ الذَّبِيحِ بنِ
                  إِبْرَاهِيمَ خَلِيلِ الرَّحْمَنِ عليهما السلام.
                </p>
                <p className="text-xs sm:text-sm font-quran text-[#172A28] leading-relaxed pt-1 border-t border-emerald-950/10">
                  <strong className="text-[#104B40]">من إبراهيم إلى آدم عليه السلام:</strong> بنِ
                  تَارَحَ بنِ نَاحُورَ بنِ سَارُوغَ بنِ رَعُو بنِ فَالِغَ بنِ عَابِرَ بنِ شَالِخَ بنِ
                  أَرْفَخْشَذَ بنِ سَامِ بنِ نُوحٍ بنِ لَامَكَ بنِ مَتُّوشَلَخَ بنِ أَخْنُوخَ (إِدْرِيسَ)
                  بنِ يَرْدَ بنِ مَهْلَائِيلَ بنِ قَيْنَانَ بنِ أَنُوشَ بنِ شِيثَ بنِ آدَمَ أَبِي البَشَرِ
                  عَلَيْهِ السَّلَامُ.
                </p>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 mt-2.5">
            <button
              onClick={() => setLineageExpanded(!lineageExpanded)}
              className="text-[11px] font-bold text-[#104B40] hover:underline cursor-pointer"
            >
              {lineageExpanded
                ? 'طي سلسلة النسب إلى آدم عليه السلام ▲'
                : 'عرض سلسلة النسب الكاملة إلى آدم عليه السلام ▼'}
            </button>
            <button
              onClick={() => shareTopicCard(lineageTopic)}
              className="flex items-center gap-1 text-[11px] font-bold bg-[#104B40]/10 hover:bg-[#104B40]/20 px-2.5 py-1 rounded-lg text-[#104B40] transition-colors cursor-pointer"
            >
              <ImageIcon className="w-3 h-3" />
              <span>مشاركة بطاقة النسب</span>
            </button>
          </div>
        </div>

        {/* Topics Index */}
        <div className="space-y-2">
          {filteredTopics.map((topic, idx) => (
            <button
              key={topic.id}
              onClick={() => setSelectedTopic(topic)}
              className="moazen-widget w-full text-right rounded-2xl p-3.5 border border-gray-100 hover:border-[#C5A059]/60 shadow-2xs hover:shadow-md transition-all flex items-center justify-between gap-3 cursor-pointer group"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-xl bg-[#ebf5f1] text-[#104B40] group-hover:bg-[#104B40] group-hover:text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#C5A059]/15 text-[#9A7732]">
                      {topic.categoryLabel}
                    </span>
                    <span className="text-[10px] font-medium text-gray-400">
                      {topic.eraOrTitle}
                    </span>
                  </div>
                  <h4 className="font-bold text-xs sm:text-sm font-cairo text-[#172A28] leading-snug">
                    {topic.title}
                  </h4>
                  <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">{topic.subtitle}</p>
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-[#F7F6F2] group-hover:bg-[#C5A059]/20 flex items-center justify-center text-gray-400 group-hover:text-[#104B40] shrink-0 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
