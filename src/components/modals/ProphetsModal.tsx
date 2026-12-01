import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Type,
  Menu,
  Users,
  Search,
  X,
  CheckCircle2,
  Heart,
  Sparkles,
  Check,
  Copy,
  Share2,
  MapPin,
  Clock,
  BookOpen,
  Award,
} from 'lucide-react';
import { PROPHETS_STORIES, ProphetStory } from '../../data/prophetsData';
import {
  RIGHTEOUS_STORIES,
  RighteousStoryItem,
  getSavedFavorites,
  toggleSavedFavorite,
} from '../../data/islamicEncyclopediaData';
import { PROPHETS_EXTRA_DETAILS } from '../../data/prophetsExtraData';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';

interface ProphetsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const READ_PROPHETS_KEY = 'moazen_read_prophets_v1';

export const ProphetsModal: React.FC<ProphetsModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'prophets' | 'righteous'>('prophets');
  const [viewMode, setViewMode] = useState<'index' | 'detail'>('index');
  const [searchQuery, setSearchQuery] = useState('');
  const [prophetFilter, setProphetFilter] = useState<string>('all');
  const [righteousFilter, setRighteousFilter] = useState<string>('all');
  const [selectedProphet, setSelectedProphet] = useState<ProphetStory>(PROPHETS_STORIES[0]);
  const [selectedRighteous, setSelectedRighteous] = useState<RighteousStoryItem>(
    RIGHTEOUS_STORIES[0]
  );
  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => getSavedFavorites());
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(READ_PROPHETS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (selectedProphet && !readIds.includes(selectedProphet.id)) {
      const next = [...readIds, selectedProphet.id];
      setReadIds(next);
      try {
        localStorage.setItem(READ_PROPHETS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  }, [selectedProphet]);

  if (!isOpen) return null;

  const totalStories = PROPHETS_STORIES.length + RIGHTEOUS_STORIES.length;

  const filteredProphets = PROPHETS_STORIES.filter((prophet) => {
    const q = searchQuery.trim();
    const matchesSearch =
      !q ||
      prophet.name.includes(q) ||
      prophet.title.includes(q) ||
      prophet.summary.includes(q) ||
      prophet.location.includes(q);
    if (!matchesSearch) return false;
    if (prophetFilter === 'ulul_azm') return !!prophet.isUlulAzm;
    if (prophetFilter === 'read') return readIds.includes(prophet.id);
    return true;
  });

  const filteredRighteous = RIGHTEOUS_STORIES.filter((story) => {
    const q = searchQuery.trim();
    const matchesSearch =
      !q ||
      story.name.includes(q) ||
      story.title.includes(q) ||
      story.summary.includes(q) ||
      story.fullStory.includes(q);
    if (!matchesSearch) return false;
    if (righteousFilter === 'all') return true;
    if (righteousFilter === 'favorites') return favorites.includes(`righteous:${story.id}`);
    if (righteousFilter === 'righteous_women') return story.subCategory === 'righteous_women';
    if (righteousFilter === 'quran_sunnah') return story.subCategory === 'quran_sunnah';
    if (righteousFilter === 'tabieen') {
      return story.category === 'tabieen' || (story.category === 'ascetics' && !story.subCategory);
    }
    if (righteousFilter === 'imams') return story.category === 'imams';
    if (righteousFilter === 'rulers') return story.category === 'rulers';
    return true;
  });

  const extraDetail = PROPHETS_EXTRA_DETAILS[selectedProphet.id];

  const handleToggleFavorite = (favKey: string) => {
    setFavorites(toggleSavedFavorite(favKey));
  };

  const handleCopyProphet = (prophet: ProphetStory) => {
    const extra = PROPHETS_EXTRA_DETAILS[prophet.id];
    const text = `قصة ${prophet.name} (${prophet.title})\n\n${prophet.summary}\n\n${
      prophet.detailedStory
    }\n\n${extra?.expandedNarrative || ''}\n\nالدروس والعبر:\n• ${prophet.lessons.join(
      '\n• '
    )}\n\nالشاهد القرآني: ﴿${prophet.quranVerse}﴾ [${prophet.quranSurah}]\n\nمن تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(prophet.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareProphet = async (prophet: ProphetStory) => {
    await shareIslamicText({
      title: `قصة ${prophet.name} (${prophet.title})`,
      body: `${prophet.summary}\n\n${prophet.detailedStory}\n\n✨ الدروس والعبر المستفادة:\n• ${prophet.lessons.join(
        '\n• '
      )}`,
      source: `الشاهد القرآني: ﴿${prophet.quranVerse}﴾ [${prophet.quranSurah}]`,
    });
  };

  const handleShareProphetCard = async (prophet: ProphetStory) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: `قصص الأنبياء والمرسلين • ${prophet.title}`,
      title: prophet.name,
      mainText: `${prophet.summary}\n\n✨ من العبر المستفادة: ${prophet.lessons[0] || ''}`,
      referenceText: `﴿${prophet.quranVerse}﴾ [${prophet.quranSurah}]`,
      footer: 'موسوعة قصص الأنبياء والمرسلين — تطبيق رفيق المسلم',
    });
  };

  const handleCopyRighteous = (story: RighteousStoryItem) => {
    const text = `قصة ${story.name} (${story.title})\nالعصر: ${story.era}\n\n${
      story.summary
    }\n\n${story.fullStory}\n\nالدروس والعبر:\n• ${story.virtuesAndLessons.join(
      '\n• '
    )}\n\nمن أقواله ومآثره: ${story.famousQuote}\nالمصدر: ${story.source}\n\nمن تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(story.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareRighteous = async (story: RighteousStoryItem) => {
    await shareIslamicText({
      title: `قصة ${story.name} (${story.title})`,
      body: `${story.summary}\n\n${story.fullStory}\n\n✨ الدروس والعبر المستفادة:\n• ${story.virtuesAndLessons.join(
        '\n• '
      )}`,
      source: story.source,
    });
  };

  const handleShareRighteousCard = async (story: RighteousStoryItem) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: `قصص الصالحين والصالحات • ${story.era}`,
      title: `${story.name} (${story.title})`,
      mainText: `${story.summary}\n\n✨ من العبر المستفادة: ${
        story.virtuesAndLessons[0] || ''
      }`,
      referenceText: story.source,
      footer: 'موسوعة قصص الأنبياء والصالحين — تطبيق رفيق المسلم',
    });
  };

  const prophetIdx = PROPHETS_STORIES.findIndex((p) => p.id === selectedProphet.id);
  const prevProphet = prophetIdx > 0 ? PROPHETS_STORIES[prophetIdx - 1] : null;
  const nextProphet =
    prophetIdx >= 0 && prophetIdx < PROPHETS_STORIES.length - 1
      ? PROPHETS_STORIES[prophetIdx + 1]
      : null;

  const righteousIdx = filteredRighteous.findIndex((r) => r.id === selectedRighteous.id);
  const prevRighteous = righteousIdx > 0 ? filteredRighteous[righteousIdx - 1] : null;
  const nextRighteous =
    righteousIdx >= 0 && righteousIdx < filteredRighteous.length - 1
      ? filteredRighteous[righteousIdx + 1]
      : null;

  return (
    <div
      className="fixed inset-0 z-50 w-full h-full bg-[#F7F6F2] flex flex-col overflow-x-hidden select-none animate-fadeIn"
      dir="rtl"
    >
      <div className="bg-white text-[#172A28] px-4 pt-5 pb-3 shadow-sm border-b border-gray-100 shrink-0 w-full overflow-x-hidden">
        <div className="flex items-center justify-between gap-2 max-w-3xl mx-auto w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => {
                if (viewMode === 'detail') setViewMode('index');
                else onClose();
              }}
              className="w-10 h-10 rounded-full bg-[#F7F6F2] hover:bg-gray-200 flex items-center justify-center text-[#172A28] transition-colors shrink-0 cursor-pointer"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#172A28] truncate">
                {viewMode === 'detail'
                  ? activeTab === 'prophets'
                    ? selectedProphet.name
                    : selectedRighteous.name
                  : `موسوعة قصص الأنبياء والصالحين (${totalStories} قصة)`}
              </h2>
              <p className="text-[11px] text-gray-500 truncate">
                {viewMode === 'detail'
                  ? activeTab === 'prophets'
                    ? `${selectedProphet.title} • صفحة القصة والعبر المستفادة`
                    : `${selectedRighteous.title} • ${selectedRighteous.era}`
                  : 'فهرس رأسي منظم لجميع قصص الأنبياء والمرسلين والصالحين والصالحات'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {viewMode === 'detail' && (
              <>
                <button
                  onClick={() => setFontSize(fontSize === 'normal' ? 'large' : 'normal')}
                  className="w-9 h-9 rounded-xl bg-[#F7F6F2] hover:bg-gray-200 flex items-center justify-center text-[#172A28] border border-gray-200 cursor-pointer"
                  title="تكبير/تصغير الخط"
                >
                  <Type className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('index')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white transition-colors cursor-pointer"
                  aria-label="الفهرس"
                >
                  <Menu className="w-4 h-4 text-[#C5A059]" />
                  <span className="text-xs font-bold">الفهرس</span>
                </button>
              </>
            )}
          </div>
        </div>

        {viewMode === 'index' && (
          <div className="max-w-3xl mx-auto mt-3 space-y-2.5">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('prophets')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'prophets'
                    ? 'bg-[#104B40] text-white shadow-xs'
                    : 'bg-[#F7F6F2] text-gray-600 hover:bg-gray-200'
                }`}
              >
                قصص الأنبياء والمرسلين (25)
              </button>
              <button
                onClick={() => setActiveTab('righteous')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'righteous'
                    ? 'bg-[#104B40] text-white shadow-xs'
                    : 'bg-[#F7F6F2] text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>قصص الصالحين والصالحات ({RIGHTEOUS_STORIES.length})</span>
              </button>
            </div>

            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'prophets'
                    ? 'ابحث عن اسم نبي أو رسول أو معجزة...'
                    : 'ابحث في قصص الصالحين والصالحات والتابعين...'
                }
                className="moazen-widget w-full border border-gray-200 rounded-xl py-2 pr-9 pl-8 text-xs text-[#172A28] placeholder-gray-400 focus:outline-none focus:border-[#C5A059]"
              />
              <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {activeTab === 'prophets' ? (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { id: 'all', label: 'جميع الأنبياء (25)' },
                  { id: 'ulul_azm', label: 'أولو العزم من الرسل (5)' },
                  { id: 'read', label: `مقروءة (${readIds.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setProphetFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                      prophetFilter === tab.id
                        ? 'bg-[#C5A059] text-white shadow-xs'
                        : 'bg-[#F7F6F2] text-gray-700 border border-gray-200 hover:bg-gray-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { id: 'all', label: `الكل (${RIGHTEOUS_STORIES.length})` },
                  { id: 'righteous_women', label: 'قصص الصالحات والعابدات' },
                  { id: 'quran_sunnah', label: 'قصص الصالحين في القرآن والسنة' },
                  { id: 'tabieen', label: 'التابعون والعباد' },
                  { id: 'imams', label: 'الأئمة والعلماء' },
                  { id: 'rulers', label: 'الخلفاء والقادة العادلون' },
                  { id: 'favorites', label: 'المفضلة ❤️' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setRighteousFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                      righteousFilter === tab.id
                        ? 'bg-[#C5A059] text-white shadow-xs'
                        : 'bg-[#F7F6F2] text-gray-700 border border-gray-200 hover:bg-gray-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {viewMode === 'index' ? (
        <div className="flex-1 w-full overflow-y-auto overflow-x-hidden p-4 pb-24 space-y-2.5 max-w-3xl mx-auto">
          <div className="moazen-widget rounded-2xl p-3.5 border border-gray-100 shadow-xs flex items-center justify-between">
            <span className="text-xs font-bold text-[#172A28]">
              {activeTab === 'prophets'
                ? `الفهرس الرأسي لقصص الأنبياء والمرسلين (${filteredProphets.length} قصة)`
                : `الفهرس الرأسي لقصص الصالحين والصالحات (${filteredRighteous.length} قصة)`}
            </span>
            <span className="text-[11px] text-[#9A7732] font-bold">
              اضغط على أي اسم لفتح صفحته المستقلة
            </span>
          </div>

          {activeTab === 'prophets' ? (
            filteredProphets.length === 0 ? (
              <div className="moazen-widget rounded-2xl p-10 text-center text-gray-400 text-xs border border-gray-100">
                لا توجد قصص مطابقة لبحثك
              </div>
            ) : (
              filteredProphets.map((prophet) => {
                const idx = PROPHETS_STORIES.findIndex((p) => p.id === prophet.id);
                const isFav = favorites.includes(`prophet:${prophet.id}`);
                const isRead = readIds.includes(prophet.id);
                return (
                  <button
                    key={prophet.id}
                    onClick={() => {
                      setSelectedProphet(prophet);
                      setViewMode('detail');
                    }}
                    className="moazen-widget w-full text-right p-4 rounded-2xl border border-gray-100 hover:border-[#C5A059] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="w-9 h-9 rounded-xl bg-[#104B40] text-[#C5A059] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-bold font-amiri text-[#172A28] group-hover:text-[#104B40]">
                            {prophet.name}
                          </h3>
                          <span className="text-[11px] font-bold text-[#9A7732] bg-[#C5A059]/15 px-2.5 py-0.5 rounded-full">
                            {prophet.title}
                          </span>
                          {prophet.isUlulAzm && (
                            <span className="text-[10px] font-bold bg-emerald-50 text-[#104B40] border border-emerald-200 px-2 py-0.5 rounded-full">
                              من أولي العزم
                            </span>
                          )}
                          {isRead && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-gray-600 line-clamp-1 mt-1 leading-relaxed">
                          {prophet.summary}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-gray-400 font-medium">
                          <span>📍 {prophet.location}</span>
                          <span>📖 ذُكر {prophet.mentionedInQuranCount} مرة</span>
                          <span className="text-[#104B40] font-bold">
                            ✨ {prophet.lessons.length} دروس وعبر مستفادة
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isFav && <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />}
                      <span className="px-3 py-1.5 rounded-xl bg-[#F7F6F2] group-hover:bg-[#104B40] group-hover:text-white text-[#172A28] text-[11px] font-bold transition-colors">
                        قراءة القصة
                      </span>
                    </div>
                  </button>
                );
              })
            )
          ) : filteredRighteous.length === 0 ? (
            <div className="moazen-widget rounded-2xl p-10 text-center text-gray-400 text-xs border border-gray-100">
              لا توجد قصص مطابقة لبحثك
            </div>
          ) : (
            filteredRighteous.map((story, idx) => {
              const isFav = favorites.includes(`righteous:${story.id}`);
              return (
                <button
                  key={story.id}
                  onClick={() => {
                    setSelectedRighteous(story);
                    setViewMode('detail');
                  }}
                  className="moazen-widget w-full text-right p-4 rounded-2xl border border-gray-100 hover:border-[#C5A059] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-9 h-9 rounded-xl bg-[#104B40] text-[#C5A059] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm sm:text-base font-bold font-amiri text-[#172A28] group-hover:text-[#104B40]">
                          {story.name}
                        </h3>
                        <span className="text-[11px] font-bold text-[#9A7732] bg-[#C5A059]/15 px-2.5 py-0.5 rounded-full">
                          {story.title}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 line-clamp-1 mt-1 leading-relaxed">
                        {story.summary}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-gray-400 font-medium">
                        <span>🕰️ {story.era}</span>
                        <span className="text-[#104B40] font-bold">
                          ✨ {story.virtuesAndLessons.length} دروس وعبر مستفادة
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isFav && <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />}
                    <span className="px-3 py-1.5 rounded-xl bg-[#F7F6F2] group-hover:bg-[#104B40] group-hover:text-white text-[#172A28] text-[11px] font-bold transition-colors">
                      قراءة القصة
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      ) : activeTab === 'prophets' ? (
        <div className="flex-1 w-full overflow-y-auto overflow-x-hidden p-4 pb-24 space-y-4 max-w-3xl mx-auto animate-fadeIn">
          <div className="moazen-widget rounded-2xl p-3 shadow-xs border border-gray-100 flex items-center justify-between gap-2">
            <button
              onClick={() => setViewMode('index')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى فهرس قصص الأنبياء</span>
            </button>
            <span className="text-xs bg-[#C5A059]/15 text-[#9A7732] font-bold px-3 py-1 rounded-full">
              النبي {prophetIdx + 1} من 25
            </span>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedProphet.isUlulAzm && (
                  <span className="text-xs bg-[#F7F6F2] text-[#172A28] border border-gray-200 font-bold px-3 py-1 rounded-full">
                    من أولي العزم من الرسل
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => handleToggleFavorite(`prophet:${selectedProphet.id}`)}
                  className="moazen-widget p-2 rounded-xl text-gray-700 transition-colors cursor-pointer"
                  title="إضافة للمفضلة"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      favorites.includes(`prophet:${selectedProphet.id}`)
                        ? 'text-rose-600 fill-rose-600'
                        : 'text-gray-500'
                    }`}
                  />
                </button>
                <button
                  onClick={() => handleShareProphetCard(selectedProphet)}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#9A7732] border border-[#C5A059]/40 text-xs font-bold transition-colors cursor-pointer"
                  title="مشاركة بـ 5 خلفيات إسلامية أوفلاين"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>بطاقة مصورة (5 خلفيات)</span>
                </button>
                <button
                  onClick={() => handleCopyProphet(selectedProphet)}
                  className="moazen-widget p-2 rounded-xl text-gray-700 transition-colors cursor-pointer"
                  title="نسخ القصة"
                >
                  {copiedId === selectedProphet.id ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => handleShareProphet(selectedProphet)}
                  className="p-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white transition-colors cursor-pointer"
                  title="مشاركة"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <h1 className="text-2xl font-bold font-amiri text-[#172A28] mb-1 break-words">
              {selectedProphet.name}
            </h1>
            <p className="text-sm font-bold text-[#C5A059] mb-3 break-words">
              {selectedProphet.title}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 text-xs">
              <div className="moazen-widget p-2.5 rounded-xl flex items-center gap-2 text-gray-700">
                <MapPin className="w-4 h-4 text-[#C5A059] shrink-0" />
                <span className="truncate font-medium">المكان: {selectedProphet.location}</span>
              </div>
              <div className="moazen-widget p-2.5 rounded-xl flex items-center gap-2 text-gray-700">
                <Clock className="w-4 h-4 text-[#C5A059] shrink-0" />
                <span className="truncate font-medium">الحقبة: {selectedProphet.era}</span>
              </div>
              <div className="moazen-widget p-2.5 rounded-xl flex items-center gap-2 text-gray-700">
                <BookOpen className="w-4 h-4 text-[#C5A059] shrink-0" />
                <span className="truncate font-medium">
                  ذُكر في القرآن: {selectedProphet.mentionedInQuranCount} مرة
                </span>
              </div>
            </div>

            <div className="moazen-widget rounded-xl p-4 border border-[#C5A059]/30 text-center space-y-1.5">
              <p className="text-base sm:text-lg font-bold font-amiri text-[#172A28] leading-loose break-words">
                ﴿{selectedProphet.quranVerse}﴾
              </p>
              <span className="text-xs text-[#9A7732] font-bold block">
                [{selectedProphet.quranSurah}]
              </span>
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-2.5 pb-2 border-b border-gray-100">
              <Sparkles className="w-4 h-4 text-[#C5A059]" />
              <span>خلاصة الرسالة والنبوة</span>
            </h3>
            <p
              className={`text-gray-700 leading-loose break-words ${
                fontSize === 'large' ? 'text-base sm:text-lg' : 'text-sm'
              }`}
            >
              {selectedProphet.summary}
            </p>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <BookOpen className="w-4 h-4 text-[#C5A059]" />
              <span>القصة التفصيلية الكاملة</span>
            </h3>
            <div
              className={`text-gray-800 leading-loose space-y-3.5 font-amiri break-words ${
                fontSize === 'large' ? 'text-xl' : 'text-lg'
              }`}
            >
              {selectedProphet.detailedStory.split('\n').map((para, idx) => (
                <p key={idx} className="leading-loose break-words">
                  {para}
                </p>
              ))}
              {extraDetail?.expandedNarrative && (
                <p className="leading-loose pt-2 border-t border-gray-100 text-[#172A28] break-words">
                  {extraDetail.expandedNarrative}
                </p>
              )}
            </div>
          </div>

          {extraDetail?.miracles && (
            <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
              <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
                <Award className="w-4 h-4 text-[#C5A059]" />
                <span>المعجزات والآيات البينات</span>
              </h3>
              <div className="space-y-2.5">
                {extraDetail.miracles.map((m, idx) => (
                  <div
                    key={idx}
                    className="moazen-widget p-3 rounded-xl border border-gray-100 text-sm text-gray-800 leading-relaxed break-words"
                  >
                    ✦ {m}
                  </div>
                ))}
              </div>
            </div>
          )}

          {extraDetail?.duaOrWisdom && (
            <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
              <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-2.5 pb-2 border-b border-gray-100">
                <Sparkles className="w-4 h-4 text-[#C5A059]" />
                <span>من دعائه وحكمته عليه السلام</span>
              </h3>
              <p className="moazen-widget font-amiri text-lg font-bold text-[#172A28] leading-loose p-4 rounded-xl border border-[#C5A059]/30 break-words">
                {extraDetail.duaOrWisdom}
              </p>
            </div>
          )}

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <Sparkles className="w-4 h-4 text-[#C5A059]" />
              <span>أبرز المحطات والأحداث المفصلية</span>
            </h3>
            <div className="space-y-2.5">
              {selectedProphet.keyEvents.map((ev, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-sm text-gray-700">
                  <span className="w-5 h-5 rounded-full bg-[#C5A059]/15 text-[#9A7732] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed break-words flex-1">{ev}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />
              <span>الدروس والعبر المستفادة</span>
            </h3>
            <div className="space-y-2">
              {selectedProphet.lessons.map((lesson, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm text-gray-700 leading-relaxed">
                  <span className="text-[#C5A059] font-bold shrink-0">•</span>
                  <span className="break-words flex-1">{lesson}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-gray-100 text-[11px] text-gray-500">
              <strong className="text-[#104B40]">المصادر الموثقة:</strong> القرآن الكريم • قصص الأنبياء لابن كثير • البداية والنهاية • صحيحا البخاري ومسلم.
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-gray-100 flex items-center justify-between gap-3 w-full">
            <button
              onClick={() => prevProphet && setSelectedProphet(prevProphet)}
              disabled={!prevProphet}
              className="moazen-widget flex-1 py-2.5 px-3 rounded-xl disabled:opacity-40 text-xs font-bold text-[#172A28] transition-colors text-right truncate cursor-pointer"
            >
              السابق: {prevProphet ? prevProphet.name : 'الأول'}
            </button>
            <button
              onClick={() => nextProphet && setSelectedProphet(nextProphet)}
              disabled={!nextProphet}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#C5A059] hover:bg-[#B08D46] disabled:opacity-40 text-xs font-bold text-white transition-colors text-left truncate cursor-pointer"
            >
              التالي: {nextProphet ? nextProphet.name : 'الخاتم ﷺ'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 w-full overflow-y-auto overflow-x-hidden p-4 pb-24 space-y-4 max-w-3xl mx-auto animate-fadeIn">
          <div className="moazen-widget rounded-2xl p-3 shadow-xs border border-gray-100 flex items-center justify-between gap-2">
            <button
              onClick={() => setViewMode('index')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى فهرس الصالحين والصالحات</span>
            </button>
            <span className="text-xs bg-[#104B40]/10 text-[#104B40] font-bold px-3 py-1 rounded-full">
              القصة {righteousIdx >= 0 ? righteousIdx + 1 : 1} من {filteredRighteous.length}
            </span>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs bg-[#C5A059]/15 text-[#9A7732] font-bold px-3 py-1 rounded-full">
                  {selectedRighteous.era}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => handleToggleFavorite(`righteous:${selectedRighteous.id}`)}
                  className="moazen-widget p-2 rounded-xl text-gray-700 transition-colors cursor-pointer"
                  title="إضافة للمفضلة"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      favorites.includes(`righteous:${selectedRighteous.id}`)
                        ? 'text-rose-600 fill-rose-600'
                        : 'text-gray-500'
                    }`}
                  />
                </button>
                <button
                  onClick={() => handleShareRighteousCard(selectedRighteous)}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#9A7732] border border-[#C5A059]/40 text-xs font-bold transition-colors cursor-pointer"
                  title="مشاركة بـ 5 خلفيات إسلامية أوفلاين"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>بطاقة مصورة (5 خلفيات)</span>
                </button>
                <button
                  onClick={() => handleCopyRighteous(selectedRighteous)}
                  className="moazen-widget p-2 rounded-xl text-gray-700 transition-colors cursor-pointer"
                  title="نسخ القصة"
                >
                  {copiedId === selectedRighteous.id ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => handleShareRighteous(selectedRighteous)}
                  className="p-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white transition-colors cursor-pointer"
                  title="مشاركة القصة"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <h1 className="text-2xl font-bold font-amiri text-[#172A28] mb-1 break-words">
              {selectedRighteous.name}
            </h1>
            <p className="text-sm font-bold text-[#C5A059] mb-3 break-words">
              {selectedRighteous.title}
            </p>
            <p className="moazen-widget text-sm text-gray-700 p-3.5 rounded-xl border border-gray-200 leading-relaxed">
              {selectedRighteous.summary}
            </p>
          </div>

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <BookOpen className="w-4 h-4 text-[#C5A059]" />
              <span>القصة والسيرة التفصيلية</span>
            </h3>
            <div
              className={`text-gray-800 leading-loose font-amiri space-y-3 break-words ${
                fontSize === 'large' ? 'text-xl' : 'text-lg'
              }`}
            >
              {selectedRighteous.fullStory.split('\n').map((para, idx) => (
                <p key={idx} className="leading-loose break-words">
                  {para}
                </p>
              ))}
            </div>
          </div>

          {selectedRighteous.famousQuote && (
            <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
              <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-2.5 pb-2 border-b border-gray-100">
                <Sparkles className="w-4 h-4 text-[#C5A059]" />
                <span>من درر أقواله ومآثره الخالدة</span>
              </h3>
              <p className="moazen-widget font-amiri text-lg font-bold text-[#172A28] leading-loose p-4 rounded-xl border border-[#C5A059]/30 break-words">
                {selectedRighteous.famousQuote}
              </p>
            </div>
          )}

          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-gray-100 w-full overflow-hidden">
            <h3 className="text-sm font-bold text-[#172A28] flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
              <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />
              <span>الدروس والعبر المستفادة</span>
            </h3>
            <div className="space-y-2">
              {selectedRighteous.virtuesAndLessons.map((lesson, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm text-gray-700 leading-relaxed">
                  <span className="text-[#C5A059] font-bold shrink-0">•</span>
                  <span className="break-words flex-1">{lesson}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-gray-500">موضوعات ذات صلة:</span>
              {selectedRighteous.relatedTopics.map((topic, idx) => (
                <span
                  key={idx}
                  className="text-[10px] bg-[#F7F6F2] text-[#104B40] px-2.5 py-1 rounded-full font-bold border border-gray-200"
                >
                  #{topic}
                </span>
              ))}
            </div>
            <div className="mt-3 pt-2 border-t border-gray-100 text-[11px] text-gray-500">
              <strong className="text-[#104B40]">المصدر الموثق:</strong> {selectedRighteous.source}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-gray-100 flex items-center justify-between gap-3 w-full">
            <button
              onClick={() => prevRighteous && setSelectedRighteous(prevRighteous)}
              disabled={!prevRighteous}
              className="moazen-widget flex-1 py-2.5 px-3 rounded-xl disabled:opacity-40 text-xs font-bold text-[#172A28] transition-colors text-right truncate cursor-pointer"
            >
              السابق: {prevRighteous ? prevRighteous.name : 'الأول'}
            </button>
            <button
              onClick={() => nextRighteous && setSelectedRighteous(nextRighteous)}
              disabled={!nextRighteous}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#C5A059] hover:bg-[#B08D46] disabled:opacity-40 text-xs font-bold text-white transition-colors text-left truncate cursor-pointer"
            >
              التالي: {nextRighteous ? nextRighteous.name : 'الأخير'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
