import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Sparkles,
  FileChartColumn,
  BookOpen,
  Mic,
  Award,
  ChartColumn,
  SlidersVertical,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  Grid3x3,
  ChevronRight,
  ChevronLeft,
  CircleCheck,
  CircleAlert,
  RefreshCw,
  FileAudio,
  WifiOff,
  X,
  Eye,
  EyeOff,
  Scissors,
  Volume2,
  Play,
  ShieldAlert,
  Pause,
  RotateCcw,
  MicOff,
  Upload,
  Layers,
  Lightbulb,
  Calendar,
  Flame,
} from 'lucide-react';
import { getSurahDetailsWithTafseer, QURAN_SURAHS_DATA } from '../../data/quranData';
import { loadFullQuran, getPageAyahs } from '../../utils/quranFullService';
import { JUZ_LIST, QURAN_SURAHS, getPageMetadata } from '../../data/quranPagesData';
import { soundService } from '../../utils/audioPlayer';
import { userStatsTracker } from '../../utils/userStatsTracker';
import { AppLanguage, getTranslation } from '../../utils/i18n';
import {
  AnalysisSpeedMode,
  NoiseGateLevel,
  PreparedStudyUpload,
  QuranMicRecorder,
  RecordedAudioClip,
  RecitationEvaluationResult,
  SheikhHealthStatus,
  SheikhPersistentState,
  SheikhSessionReport,
  UploadLifecycleStatus,
  WordEvaluationItem,
  checkSheikhServerHealth,
  computeDashboardMetrics,
  fetchSheikhVoiceAudio,
  loadSheikhPersistentState,
  prepareUploadedStudyFile,
  saveSheikhPersistentState,
  splitAyahIntoChunks,
  submitDocumentForAnalysis,
  submitRecitationForAnalysis,
  triggerMistakeVibration,
} from '../../utils/quranRecitationEngine';
import { getApiBaseConfigInfo, setApiBaseUrl } from '../../utils/apiConfig';
import {
  SheikhProgressDashboard,
  SheikhVoiceSettingsPanel,
  QuickCorrectionModal,
} from './SheikhDashboardAndSettings';

interface SmartSheikhTutorProps {
  initialSurah?: number;
  initialAyah?: number;
  language?: AppLanguage;
  onClose?: () => void;
}

interface TutorSurahData {
  number: number;
  name: string;
  numberOfAyahs: number;
  ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
}

interface PageGroupItem {
  surahNumber: number;
  surahName: string;
  ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
}

interface FlattenedPageAyah {
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
  wordOffset: number;
}

interface TajweedRuleNote {
  ruleName: string;
  category: 'qalqalah' | 'ghunnah' | 'madd' | 'tafkheem';
  exampleWords: string[];
  explanation: string;
  tip: string;
}

const SHEIKH_RECITERS = [
  { id: 'husary', name: 'الشيخ محمود خليل الحصري', sub: 'المعلم المتقن لأحكام التجويد ومخارج الحروف', folder: 'Husary_128kbps' },
  { id: 'minshawi', name: 'الشيخ محمد صديق المنشاوي', sub: 'تلاوة خاشعة مرتل برواية حفص عن عاصم', folder: 'Minshawy_Murattal_128kbps' },
  { id: 'abdulbasit', name: 'الشيخ عبد الباسط عبد الصمد', sub: 'صوت مكة والمسجد الحرام المرتل', folder: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'alafasy', name: 'الشيخ مشاري راشد العفاسي', sub: 'نبرات عذبة وواضحة وسهلة الترديد', folder: 'Alafasy_128kbps' },
  { id: 'shuraym', name: 'الشيخ سعود الشريم', sub: 'إمام الحرم المكي الشريف', folder: 'Saood_ash-Shuraym_128kbps' },
  { id: 'sudais', name: 'الشيخ عبد الرحمن السديس', sub: 'إمام وخطيب المسجد الحرام', folder: 'Abdurrahmaan_As-Sudais_192kbps' },
  { id: 'alijaber', name: 'الشيخ علي عبد الله جابر', sub: 'تلاوة هادئة ومؤثرة من المسجد الحرام', folder: 'Ali_Jaber_64kbps' },
];

function extractAyahTajweedRules(ayahText: string): TajweedRuleNote[] {
  const rules: TajweedRuleNote[] = [];
  if (!ayahText) return rules;
  const words = ayahText.split(/\s+/).filter(Boolean);

  const qalqalahWords = words.filter((w) => /[قطبجدْ]/.test(w) || /[قطبجد]$/.test(w));
  if (qalqalahWords.length > 0) {
    rules.push({
      ruleName: 'حروف القلقلة (ق - ط - ب - ج - د)',
      category: 'qalqalah',
      exampleWords: qalqalahWords.slice(0, 3),
      explanation: 'اضطراب ونبرة اهتزاز قوية عند نطق الحرف الساكن أو الوقف عليه.',
      tip: 'احرص على إظهار نبرة الحرف دون خلطه بحركة فتح أو كسر.',
    });
  }

  const ghunnahWords = words.filter((w) => /نّ|مّ/.test(w) || /[نم]ّ/.test(w));
  if (ghunnahWords.length > 0) {
    rules.push({
      ruleName: 'الغنة المشددة (النون والميم المشددتان)',
      category: 'ghunnah',
      exampleWords: ghunnahWords.slice(0, 3),
      explanation: 'صوت رخيم يخرج من الخيشوم يُمَد بمقدار حركتين عند النطق بالنون أو الميم المشددة.',
      tip: 'أعطِ الغنة زمنها التام (حركتان كالعد على الأصابع).',
    });
  }

  const maddWords = words.filter((w) => /ٓ|آ|وء|يء|اء|يئ/.test(w));
  if (maddWords.length > 0) {
    rules.push({
      ruleName: 'أحكام المد المتصل والمنفصل',
      category: 'madd',
      exampleWords: maddWords.slice(0, 3),
      explanation: 'إطالة الصوت بحرف المد لوجود الهمز أو علامة المد.',
      tip: 'مد الصوت بمقدار 4 إلى 5 حركات بتوسط وسلاسة.',
    });
  }

  const tafkheemWords = words.filter((w) => /[خصضغطقظ]/.test(w) || /الله/.test(w));
  if (tafkheemWords.length > 0) {
    rules.push({
      ruleName: 'حروف التفخيم والاستعلاء (خ - ص - ض - غ - ط - ق - ظ)',
      category: 'tafkheem',
      exampleWords: tafkheemWords.slice(0, 3),
      explanation: 'تسمين الحرف وامتلائه في الفم عند النطق به.',
      tip: 'ارفع أقصى اللسان إلى الحنك الأعلى ليمتلئ الفم بصداه.',
    });
  }

  return rules;
}

const UPLOAD_STATUS_LABELS: Record<UploadLifecycleStatus, string> = {
  idle: 'جاهز للتسميع أو رفع ملف (PDF / نص / صورة / صوت)',
  requesting_permission: 'جاري طلب إذن الميكروفون...',
  recording: 'جاري التسجيل... رتّل بوضوح',
  preparing: 'جاري قراءة وفحص الملف المختار...',
  uploading: 'جاري رفع الملف إلى الشيخ الذكي...',
  analyzing: 'جاري تحليل المحتوى ومطابقة الكلمات...',
  completed: 'تم الرفع والتحليل بنجاح ✓',
  failed: 'تعذر الرفع أو التحليل — يمكنك إعادة المحاولة',
};

export const SmartSheikhTutor: React.FC<SmartSheikhTutorProps> = ({
  initialSurah,
  initialAyah,
  language = 'ar',
  onClose,
}) => {
  const t = getTranslation(language);
  const isRtl = language === 'ar';

  const [persistedState, setPersistedState] = useState<SheikhPersistentState>(() =>
    loadSheikhPersistentState()
  );
  const [selectedSurah, setSelectedSurah] = useState<number>(
    () => initialSurah || persistedState.lastSurah || 1
  );
  const [selectedAyah, setSelectedAyah] = useState<number>(
    () => initialAyah || persistedState.lastAyah || 1
  );
  const [surahData, setSurahData] = useState<TutorSurahData | null>(null);
  const [isLoadingSurah, setIsLoadingSurah] = useState(true);

  const [selectedReciter, setSelectedReciter] = useState<string>(persistedState.selectedReciter);
  const [dialect, setDialect] = useState<'egyptian' | 'fusha'>(persistedState.dialect);
  const [targetRepeats, setTargetRepeats] = useState<number>(persistedState.targetRepeats);
  const [, setCurrentRepeat] = useState<number>(0);

  const [rangeStart, setRangeStart] = useState<number>(persistedState.rangeStart || 1);
  const [rangeEnd, setRangeEnd] = useState<number>(persistedState.rangeEnd || 7);
  const [playbackUnit, setPlaybackUnit] = useState<'full' | 'chunked'>(
    persistedState.playbackUnit || 'full'
  );
  const [activeChunkIndex, setActiveChunkIndex] = useState<number>(0);

  const [correctionMode, setCorrectionMode] = useState<'instant' | 'training'>(
    persistedState.correctionMode || 'instant'
  );
  const [autoAdvanceOnMastery, setAutoAdvanceOnMastery] = useState<boolean>(
    persistedState.autoAdvanceOnMastery
  );
  const [autoRepeatFailedAyah, setAutoRepeatFailedAyah] = useState<boolean>(
    persistedState.autoRepeatFailedAyah
  );
  const [micSensitivity, setMicSensitivity] = useState<number>(persistedState.micSensitivity ?? 1.0);
  const [noiseGateLevel, setNoiseGateLevel] = useState<NoiseGateLevel>(
    persistedState.noiseGateLevel || 'medium'
  );
  const [analysisSpeed, setAnalysisSpeed] = useState<AnalysisSpeedMode>(
    persistedState.analysisSpeed || 'balanced'
  );
  const [hapticFeedbackEnabled, setHapticFeedbackEnabled] = useState<boolean>(
    persistedState.hapticFeedbackEnabled ?? true
  );
  const [quickCorrectionPopupEnabled, setQuickCorrectionPopupEnabled] = useState<boolean>(
    persistedState.quickCorrectionPopupEnabled ?? true
  );

  const [unitType, setUnitType] = useState<'ayah' | 'page'>(
    () => persistedState.unitType || 'ayah'
  );
  const [selectedPage, setSelectedPage] = useState<number>(() => persistedState.lastPage || 1);
  const [pageGroups, setPageGroups] = useState<PageGroupItem[]>([]);
  const [isLoadingPage, setIsLoadingPage] = useState<boolean>(false);

  const [showJuzPicker, setShowJuzPicker] = useState<boolean>(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState<boolean>(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [activePagePlayIdx, setActivePagePlayIdx] = useState<number>(-1);

  const [activeTab, setActiveTab] = useState<
    'talqeen' | 'recitation' | 'quiz' | 'dashboard' | 'settings'
  >('talqeen');
  const [showAyahPicker, setShowAyahPicker] = useState<boolean>(false);
  const [isPlayingSheikhRecitation, setIsPlayingSheikhRecitation] = useState<boolean>(false);
  const [isRecitationPaused, setIsRecitationPaused] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isHiddenMode, setIsHiddenMode] = useState<boolean>(false);
  const [isSheikhSpeaking, setIsSheikhSpeaking] = useState<boolean>(false);
  const [sheikhMessage, setSheikhMessage] = useState<string>('');

  const [uploadStatus, setUploadStatus] = useState<UploadLifecycleStatus>('idle');
  const [uploadProgressPercent, setUploadProgressPercent] = useState<number>(0);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [recordedPlaybackUrl, setRecordedPlaybackUrl] = useState<string | null>(null);
  const [isPlayingUserRecording, setIsPlayingUserRecording] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastRetryPayload, setLastRetryPayload] = useState<{
    clip?: RecordedAudioClip;
    documentUpload?: PreparedStudyUpload;
    ayahNumber: number;
    pageNumber?: number;
    expectedText: string;
  } | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<RecitationEvaluationResult | null>(null);
  const [selectedWordDetail, setSelectedWordDetail] = useState<WordEvaluationItem | null>(null);
  const [quickPopupWords, setQuickPopupWords] = useState<WordEvaluationItem[] | null>(null);

  const [quizSubMode, setQuizSubMode] = useState<'hide' | 'complete' | 'random'>('hide');
  const [quizRevealed, setQuizRevealed] = useState<boolean>(false);
  const [quizHintsRevealed, setQuizHintsRevealed] = useState<number>(0);

  const [sessionStartMs] = useState<number>(() => Date.now());
  const [ayahsReviewed, setAyahsReviewed] = useState<number[]>([]);
  const [correctWordsCount, setCorrectWordsCount] = useState<number>(0);
  const [errorWordsCount, setErrorWordsCount] = useState<number>(0);
  const [forgottenWords, setForgottenWords] = useState<string[]>([]);
  const [ayahsNeedingPractice, setAyahsNeedingPractice] = useState<number[]>([]);
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  const reciterAudioRef = useRef<HTMLAudioElement | null>(null);
  const userAudioRef = useRef<HTMLAudioElement | null>(null);
  const sheikhVoiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<QuranMicRecorder | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoNextTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef<boolean>(true);
  const statusRef = useRef<UploadLifecycleStatus>('idle');

  useEffect(() => {
    statusRef.current = uploadStatus;
  }, [uploadStatus]);

  const [serverBaseInput, setServerBaseInput] = useState<string>(
    () => getApiBaseConfigInfo().baseUrl
  );
  const [serverHealth, setServerHealth] = useState<SheikhHealthStatus | null>(null);
  const [checkingServer, setCheckingServer] = useState<boolean>(false);
  const [showServerSetup, setShowServerSetup] = useState<boolean>(false);

  useEffect(() => {
    if (reciterAudioRef.current) {
      reciterAudioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const refreshServerHealth = useCallback(async () => {
    setCheckingServer(true);
    try {
      const status = await checkSheikhServerHealth();
      if (mountedRef.current) {
        setServerHealth(status);
      }
    } finally {
      if (mountedRef.current) {
        setCheckingServer(false);
      }
    }
  }, []);

  const handleSaveServerBase = useCallback(() => {
    const normalized = setApiBaseUrl(serverBaseInput);
    setServerBaseInput(normalized);
    refreshServerHealth();
  }, [serverBaseInput, refreshServerHealth]);

  useEffect(() => {
    mountedRef.current = true;
    refreshServerHealth();
    const onBaseChanged = () => {
      setServerBaseInput(getApiBaseConfigInfo().baseUrl);
      refreshServerHealth();
    };
    window.addEventListener('moazenApiBaseUpdated', onBaseChanged);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('moazenApiBaseUpdated', onBaseChanged);
    };
  }, [refreshServerHealth]);

  useEffect(() => {
    setPersistedState((prev) => {
      const next: SheikhPersistentState = {
        ...prev,
        lastSurah: selectedSurah,
        lastAyah: selectedAyah,
        lastPage: selectedPage,
        unitType,
        selectedReciter,
        dialect,
        targetRepeats,
        rangeStart,
        rangeEnd,
        playbackUnit,
        correctionMode,
        autoAdvanceOnMastery,
        autoRepeatFailedAyah,
        micSensitivity,
        noiseGateLevel,
        analysisSpeed,
        hapticFeedbackEnabled,
        quickCorrectionPopupEnabled,
      };
      saveSheikhPersistentState(next);
      return next;
    });
  }, [
    selectedSurah,
    selectedAyah,
    selectedPage,
    unitType,
    selectedReciter,
    dialect,
    targetRepeats,
    rangeStart,
    rangeEnd,
    playbackUnit,
    correctionMode,
    autoAdvanceOnMastery,
    autoRepeatFailedAyah,
    micSensitivity,
    noiseGateLevel,
    analysisSpeed,
    hapticFeedbackEnabled,
    quickCorrectionPopupEnabled,
  ]);

  useEffect(() => {
    let active = true;
    setIsLoadingSurah(true);
    loadFullQuran()
      .then((surahs) => {
        if (!active) return;
        const found = surahs.find((s) => s.number === selectedSurah);
        if (found && found.ayahs.length > 0) {
          setSurahData({
            number: found.number,
            name: found.name,
            numberOfAyahs: found.numberOfAyahs ?? found.ayahs.length,
            ayahs: found.ayahs,
          });
          setRangeStart((r) => Math.max(1, Math.min(r, found.numberOfAyahs ?? found.ayahs.length)));
          setRangeEnd((r) => Math.max(1, Math.min(r, found.numberOfAyahs ?? found.ayahs.length)));
          setSelectedAyah((a) => Math.max(1, Math.min(a, found.numberOfAyahs ?? found.ayahs.length)));
          setIsLoadingSurah(false);
        } else {
          return getSurahDetailsWithTafseer(selectedSurah).then((detail) => {
            if (active) {
              setSurahData(detail);
              setIsLoadingSurah(false);
            }
          });
        }
      })
      .catch(() => {
        if (active) {
          getSurahDetailsWithTafseer(selectedSurah).then((detail) => {
            if (active) {
              setSurahData(detail);
              setIsLoadingSurah(false);
            }
          });
        }
      });
    return () => {
      active = false;
    };
  }, [selectedSurah]);

  useEffect(() => {
    if (unitType !== 'page') return;
    let active = true;
    setIsLoadingPage(true);
    getPageAyahs(selectedPage)
      .then((groups) => {
        if (active) {
          setPageGroups(groups);
          setIsLoadingPage(false);
        }
      })
      .catch(() => {
        if (active) setIsLoadingPage(false);
      });
    return () => {
      active = false;
    };
  }, [unitType, selectedPage]);

  const pageMeta = useMemo(() => getPageMetadata(selectedPage), [selectedPage]);

  const flattenedPageAyahs = useMemo<FlattenedPageAyah[]>(() => {
    const items: FlattenedPageAyah[] = [];
    let offset = 0;
    for (const group of pageGroups) {
      for (const ayah of group.ayahs) {
        const words = ayah.text.trim().split(/\s+/).filter(Boolean);
        items.push({
          surahNumber: group.surahNumber,
          surahName: group.surahName,
          numberInSurah: ayah.numberInSurah,
          text: ayah.text,
          wordOffset: offset,
        });
        offset += words.length;
      }
    }
    return items;
  }, [pageGroups]);

  const currentAyahText =
    surahData?.ayahs?.find((a) => a.numberInSurah === selectedAyah)?.text || '';

  const targetRecitationText =
    unitType === 'page'
      ? flattenedPageAyahs
          .map((a) => a.text)
          .join(' ')
          .trim()
      : currentAyahText;

  const targetWords = useMemo(
    () => (targetRecitationText ? targetRecitationText.split(/\s+/).filter(Boolean) : []),
    [targetRecitationText]
  );

  const ayahChunks = useMemo(() => splitAyahIntoChunks(currentAyahText, 5), [currentAyahText]);
  const tajweedRules = useMemo(() => extractAyahTajweedRules(currentAyahText), [currentAyahText]);

  const stopAllAudio = useCallback(() => {
    if (autoNextTimeoutRef.current) {
      clearTimeout(autoNextTimeoutRef.current);
      autoNextTimeoutRef.current = null;
    }
    soundService.stopAudio();
    if (reciterAudioRef.current) {
      try {
        reciterAudioRef.current.pause();
        reciterAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      reciterAudioRef.current = null;
    }
    if (sheikhVoiceAudioRef.current) {
      try {
        sheikhVoiceAudioRef.current.pause();
      } catch {
        // ignore
      }
      sheikhVoiceAudioRef.current = null;
    }
    if (userAudioRef.current) {
      try {
        userAudioRef.current.pause();
        userAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      userAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingSheikhRecitation(false);
    setIsPlayingUserRecording(false);
    setIsSheikhSpeaking(false);
    setActivePagePlayIdx(-1);
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (recorderRef.current) {
        recorderRef.current.abort();
        recorderRef.current = null;
      }
    };
  }, [stopAllAudio]);

  const speakSheikhGuidance = useCallback(
    async (text: string, skipIfRecording = true) => {
      setSheikhMessage(text);
      if (skipIfRecording && uploadStatus === 'recording') return;
      setIsSheikhSpeaking(true);
      const audioSrc = await fetchSheikhVoiceAudio(text, dialect);
      if (!mountedRef.current) return;
      if (audioSrc) {
        try {
          if (sheikhVoiceAudioRef.current) sheikhVoiceAudioRef.current.pause();
          const audio = new Audio(audioSrc);
          sheikhVoiceAudioRef.current = audio;
          audio.onended = () => {
            if (mountedRef.current) setIsSheikhSpeaking(false);
          };
          audio.onerror = () => {
            if (mountedRef.current) setIsSheikhSpeaking(false);
          };
          await audio.play();
          return;
        } catch {
          // fallback to browser speech synthesis below
        }
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setTimeout(() => {
          if (mountedRef.current) setIsSheikhSpeaking(false);
        }, 2000);
        return;
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = dialect === 'egyptian' ? 'ar-EG' : 'ar-SA';
      utter.rate = 0.94;
      utter.pitch = 0.9;
      utter.onend = () => {
        if (mountedRef.current) setIsSheikhSpeaking(false);
      };
      utter.onerror = () => {
        if (mountedRef.current) setIsSheikhSpeaking(false);
      };
      window.speechSynthesis.speak(utter);
    },
    [dialect, uploadStatus]
  );

  const playPageFromIndex = useCallback(
    (startIndex = 0) => {
      if (uploadStatus === 'recording' || flattenedPageAyahs.length === 0) return;
      if (startIndex >= flattenedPageAyahs.length) {
        stopAllAudio();
        setSheikhMessage('اكتملت تلاوة الصفحة الكاملة. يمكنك الآن التسميع بالمايك أو رفع ملف تلاوتك.');
        return;
      }

      const item = flattenedPageAyahs[startIndex];
      const reciter = SHEIKH_RECITERS.find((r) => r.id === selectedReciter) || SHEIKH_RECITERS[0];
      const surahStr = String(item.surahNumber).padStart(3, '0');
      const ayahStr = String(item.numberInSurah).padStart(3, '0');
      const url = `https://everyayah.com/data/${reciter.folder}/${surahStr}${ayahStr}.mp3`;

      if (reciterAudioRef.current) {
        try {
          reciterAudioRef.current.pause();
        } catch {
          // ignore
        }
      }

      const audio = new Audio(url);
      audio.playbackRate = playbackSpeed;
      reciterAudioRef.current = audio;
      setIsPlayingSheikhRecitation(true);
      setIsRecitationPaused(false);
      setActivePagePlayIdx(startIndex);

      audio.play().catch(() => {
        if (mountedRef.current) {
          setIsPlayingSheikhRecitation(false);
          setActivePagePlayIdx(-1);
          setErrorMessage('تعذر تشغيل تلاوة الصفحة؛ تحقق من اتصال الإنترنت أو أعد المحاولة.');
        }
      });

      audio.onended = () => {
        if (mountedRef.current) {
          playPageFromIndex(startIndex + 1);
        }
      };
    },
    [uploadStatus, flattenedPageAyahs, selectedReciter, playbackSpeed, stopAllAudio]
  );

  const startReciterPlayback = useCallback(
    (resumePaused = false, specificAyah?: number) => {
      if (uploadStatus === 'recording') return;
      if (resumePaused && reciterAudioRef.current && isRecitationPaused) {
        setIsRecitationPaused(false);
        setIsPlayingSheikhRecitation(true);
        reciterAudioRef.current.play().catch(() => setIsPlayingSheikhRecitation(false));
        return;
      }

      if (unitType === 'page' && specificAyah === undefined) {
        stopAllAudio();
        playPageFromIndex(0);
        return;
      }

      const targetAyah = specificAyah ?? selectedAyah;
      soundService.stopAudio();
      stopAllAudio();
      setIsRecitationPaused(false);

      const reciter = SHEIKH_RECITERS.find((r) => r.id === selectedReciter) || SHEIKH_RECITERS[0];
      const surahStr = String(selectedSurah).padStart(3, '0');
      const ayahStr = String(targetAyah).padStart(3, '0');
      const url = `https://everyayah.com/data/${reciter.folder}/${surahStr}${ayahStr}.mp3`;

      const audio = new Audio(url);
      audio.playbackRate = playbackSpeed;
      reciterAudioRef.current = audio;

      audio.onloadedmetadata = () => {
        if (playbackUnit === 'chunked' && ayahChunks.length > 1 && audio.duration > 0) {
          const totalChunks = ayahChunks.length;
          const chunkDuration = audio.duration / totalChunks;
          const startSec = Math.max(0, activeChunkIndex * chunkDuration - 0.15);
          const endSec = Math.min(audio.duration, (activeChunkIndex + 1) * chunkDuration + 0.15);
          audio.currentTime = startSec;
          audio.ontimeupdate = () => {
            if (audio.currentTime >= endSec) {
              audio.pause();
              audio.onended?.(new Event('ended'));
            }
          };
        }
      };

      setIsPlayingSheikhRecitation(true);
      audio.play().catch(() => {
        if (mountedRef.current) {
          setIsPlayingSheikhRecitation(false);
          setErrorMessage('تعذر تشغيل تلاوة القارئ حالياً؛ تحقق من اتصال الإنترنت أو أعد المحاولة.');
        }
      });

      audio.onended = () => {
        if (!mountedRef.current) return;
        setIsPlayingSheikhRecitation(false);
        if (playbackUnit === 'chunked' && activeChunkIndex < ayahChunks.length - 1) {
          setActiveChunkIndex((prev) => prev + 1);
          autoNextTimeoutRef.current = setTimeout(() => {
            startReciterPlayback(false, targetAyah);
          }, 700);
        } else {
          setActiveChunkIndex(0);
          setCurrentRepeat((prev) => {
            const nextCount = prev + 1;
            if (targetRepeats === 0 || nextCount < targetRepeats) {
              autoNextTimeoutRef.current = setTimeout(() => {
                startReciterPlayback(false, targetAyah);
              }, 850);
              return nextCount;
            }
            setSheikhMessage(
              dialect === 'egyptian'
                ? 'ما شاء الله، سمعت الآية جيداً.. اضغط الميكروفون الآن وسمّع بصوتك.'
                : 'أحسنت الاستماع، اضغط على زر الميكروفون الآن ورتّل الآية الكريمة.'
            );
            return nextCount;
          });
        }
      };
    },
    [
      uploadStatus,
      unitType,
      playPageFromIndex,
      selectedAyah,
      isRecitationPaused,
      stopAllAudio,
      selectedReciter,
      selectedSurah,
      playbackUnit,
      ayahChunks.length,
      activeChunkIndex,
      targetRepeats,
      dialect,
      playbackSpeed,
    ]
  );

  const pauseOrStopRecitation = useCallback(() => {
    if (autoNextTimeoutRef.current) {
      clearTimeout(autoNextTimeoutRef.current);
      autoNextTimeoutRef.current = null;
    }
    if (reciterAudioRef.current && !reciterAudioRef.current.paused) {
      reciterAudioRef.current.pause();
      setIsPlayingSheikhRecitation(false);
      setIsRecitationPaused(true);
    } else {
      stopAllAudio();
      setIsRecitationPaused(false);
    }
  }, [stopAllAudio]);

  const resetUnitFeedback = useCallback(() => {
    setCurrentRepeat(0);
    setActiveChunkIndex(0);
    setEvaluationResult(null);
    setSelectedWordDetail(null);
    setErrorMessage(null);
    setUploadStatus('idle');
    setRecordedPlaybackUrl(null);
    setUploadedFileName(null);
    setIsPlayingUserRecording(false);
    setQuizRevealed(false);
    setQuizHintsRevealed(0);
    setIsRecitationPaused(false);
    setActivePagePlayIdx(-1);
  }, []);

  const navigateToPage = useCallback(
    (pageNumber: number) => {
      const clamped = Math.max(1, Math.min(604, pageNumber));
      stopAllAudio();
      resetUnitFeedback();
      setSelectedPage(clamped);
      const meta = getPageMetadata(clamped);
      setSelectedSurah(meta.surahNumber);
    },
    [stopAllAudio, resetUnitFeedback]
  );

  const navigateToAyah = useCallback(
    (ayahNumber: number) => {
      const maxAyahs = surahData?.numberOfAyahs || 1;
      const clamped = Math.max(1, Math.min(maxAyahs, ayahNumber));
      stopAllAudio();
      resetUnitFeedback();
      setSelectedAyah(clamped);
    },
    [surahData, stopAllAudio, resetUnitFeedback]
  );

  const handlePreviousUnit = useCallback(() => {
    if (unitType === 'page') {
      if (selectedPage > 1) navigateToPage(selectedPage - 1);
      return;
    }
    const minRange = Math.max(1, Math.min(rangeStart, rangeEnd));
    if (selectedAyah > minRange || selectedAyah > 1) {
      navigateToAyah(selectedAyah - 1);
    }
  }, [unitType, selectedPage, navigateToPage, selectedAyah, rangeStart, rangeEnd, navigateToAyah]);

  const handleNextUnit = useCallback(() => {
    if (unitType === 'page') {
      if (selectedPage < 604) navigateToPage(selectedPage + 1);
      return;
    }
    const maxAyahs = surahData?.numberOfAyahs || 1;
    const maxRange = Math.min(maxAyahs, Math.max(rangeStart, rangeEnd));
    if (selectedAyah < maxRange || selectedAyah < maxAyahs) {
      navigateToAyah(selectedAyah + 1);
    }
  }, [unitType, selectedPage, navigateToPage, selectedAyah, rangeStart, rangeEnd, surahData, navigateToAyah]);

  const evaluateClip = useCallback(
    async (clip: RecordedAudioClip, ayahNum: number, expectedText: string, pageNum?: number) => {
      const evalUnitType: 'ayah' | 'page' = pageNum ? 'page' : 'ayah';
      const evalMode: 'memorization_test' | 'talqeen' | 'recitation' =
        activeTab === 'quiz'
          ? 'memorization_test'
          : activeTab === 'talqeen'
          ? 'talqeen'
          : 'recitation';

      setUploadStatus('uploading');
      setErrorMessage(null);
      setRecordedPlaybackUrl(clip.playbackDataUrl || null);

      try {
        setUploadStatus('analyzing');
        const evalResult = await submitRecitationForAnalysis({
          clip,
          expectedText,
          surahName:
            evalUnitType === 'page'
              ? `صفحة ${pageNum} (${pageMeta.surahName})`
              : surahData?.name || `سورة ${selectedSurah}`,
          surahNumber: evalUnitType === 'page' ? pageMeta.surahNumber : selectedSurah,
          ayahNumber: ayahNum,
          pageNumber: pageNum,
          unitType: evalUnitType,
          dialect,
          mode: evalMode,
          trainingMode: correctionMode === 'training',
          analysisSpeed,
          adjacentAyahs: evalUnitType === 'page' ? [] : surahData?.ayahs || [],
        });

        if (!mountedRef.current) return;
        setUploadStatus('completed');
        setLastRetryPayload(null);
        setEvaluationResult(evalResult);

        const wrongItems = evalResult.wordResults.filter(
          (w) => w.status === 'error' || w.status === 'missing'
        );
        const correctItems = evalResult.wordResults.filter((w) => w.status === 'correct');
        const isMastered =
          evalResult.status === 'perfect' || (evalResult.score >= 80 && wrongItems.length === 0);

        setAyahsReviewed((prev) => (prev.includes(ayahNum) ? prev : [...prev, ayahNum]));
        setCorrectWordsCount((prev) => prev + correctItems.length);
        setErrorWordsCount((prev) => prev + wrongItems.length);
        if (wrongItems.length > 0) {
          setForgottenWords((prev) =>
            Array.from(new Set([...prev, ...wrongItems.map((w) => w.expectedWord)])).slice(0, 30)
          );
          setAyahsNeedingPractice((prev) => (prev.includes(ayahNum) ? prev : [...prev, ayahNum]));
        }

        userStatsTracker.recordSheikhRecitation(
          selectedSurah,
          ayahNum,
          correctItems.length,
          isMastered
        );

        const key = `${selectedSurah}:${ayahNum}`;
        const surahNameLabel = surahData?.name || `سورة ${selectedSurah}`;
        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(now.getDate()).padStart(2, '0')}`;

        if (isMastered) {
          soundService.playSuccessCelebration();
          if (activeTab === 'quiz') setQuizRevealed(true);
          const nextReview = new Date();
          nextReview.setDate(nextReview.getDate() + 3);

          setPersistedState((prev) => {
            const alreadyMastered = !!prev.masteredAyahs[key];
            const prevStage = prev.masteredAyahs[key]?.reviewStage || 0;
            const prevDay = prev.dailyMemorizedHistory[todayIso] || {
              date: todayIso,
              masteredCount: 0,
              attemptsCount: 0,
              correctWords: 0,
              avgScore: 0,
            };
            const nextAttempts = prevDay.attemptsCount + 1;
            const nextAvg = Math.round(
              (prevDay.avgScore * prevDay.attemptsCount + evalResult.score) / nextAttempts
            );
            const nextState: SheikhPersistentState = {
              ...prev,
              dailyMemorizedHistory: {
                ...prev.dailyMemorizedHistory,
                [todayIso]: {
                  date: todayIso,
                  masteredCount: prevDay.masteredCount + (alreadyMastered ? 0 : 1),
                  attemptsCount: nextAttempts,
                  correctWords: prevDay.correctWords + correctItems.length,
                  avgScore: nextAvg,
                },
              },
              masteredAyahs: {
                ...prev.masteredAyahs,
                [key]: {
                  surahNumber: selectedSurah,
                  ayahNumber: ayahNum,
                  surahName: surahNameLabel,
                  masteredDate: prev.masteredAyahs[key]?.masteredDate || todayIso,
                  nextReviewDate: nextReview.toISOString().split('T')[0],
                  reviewStage: prevStage + 1,
                  bestScore: Math.max(prev.masteredAyahs[key]?.bestScore || 0, evalResult.score),
                },
              },
              pendingRetries: prev.pendingRetries.filter(
                (p) => p.surahNumber !== selectedSurah || p.ayahNumber !== ayahNum
              ),
              repetitionCount: prev.repetitionCount + 1,
              testsPassed: prev.testsPassed + (activeTab === 'quiz' ? 1 : 0),
            };
            saveSheikhPersistentState(nextState);
            return nextState;
          });

          const msg =
            evalResult.sheikhScript ||
            (dialect === 'egyptian'
              ? `ما شاء الله تبارك الله! تلاوة متقنة بنسبة ${evalResult.score}%.`
              : `أحسنت القراءة يا بني، إتقان بنسبة ${evalResult.score}%.`);
          speakSheikhGuidance(msg, false);

          const maxRange = Math.min(
            surahData?.numberOfAyahs || 1,
            Math.max(rangeStart, rangeEnd)
          );
          if (autoAdvanceOnMastery && ayahNum < maxRange) {
            autoNextTimeoutRef.current = setTimeout(() => {
              if (mountedRef.current) navigateToAyah(ayahNum + 1);
            }, 2600);
          }
        } else {
          if (hapticFeedbackEnabled) triggerMistakeVibration();
          if (correctionMode === 'instant' && wrongItems.length > 0) {
            soundService.playRecitationTick();
          }
          if (quickCorrectionPopupEnabled && wrongItems.length > 0) {
            setQuickPopupWords(wrongItems);
          }

          setPersistedState((prev) => {
            const existingWeak = prev.weakAyahErrors[key];
            const prevDay = prev.dailyMemorizedHistory[todayIso] || {
              date: todayIso,
              masteredCount: 0,
              attemptsCount: 0,
              correctWords: 0,
              avgScore: 0,
            };
            const nextAttempts = prevDay.attemptsCount + 1;
            const nextAvg = Math.round(
              (prevDay.avgScore * prevDay.attemptsCount + evalResult.score) / nextAttempts
            );
            const mergedWeakWords = Array.from(
              new Set([
                ...(existingWeak?.weakWords || []),
                ...wrongItems.map((w) => w.expectedWord),
              ])
            ).slice(0, 10);

            const nextState: SheikhPersistentState = {
              ...prev,
              dailyMemorizedHistory: {
                ...prev.dailyMemorizedHistory,
                [todayIso]: {
                  date: todayIso,
                  masteredCount: prevDay.masteredCount,
                  attemptsCount: nextAttempts,
                  correctWords: prevDay.correctWords + correctItems.length,
                  avgScore: nextAvg,
                },
              },
              weakAyahErrors: {
                ...prev.weakAyahErrors,
                [key]: {
                  key,
                  surahNumber: selectedSurah,
                  ayahNumber: ayahNum,
                  surahName: surahNameLabel,
                  errorCount: (existingWeak?.errorCount || 0) + Math.max(1, wrongItems.length),
                  lastErrorIso: new Date().toISOString(),
                  weakWords: mergedWeakWords,
                },
              },
              pendingRetries: prev.pendingRetries.filter(
                (p) => p.surahNumber !== selectedSurah || p.ayahNumber !== ayahNum
              ),
              repetitionCount: prev.repetitionCount + 1,
            };
            saveSheikhPersistentState(nextState);
            return nextState;
          });

          const msg =
            evalResult.sheikhScript ||
            (dialect === 'egyptian'
              ? 'محاولة طيبة يا بني، انتبه للكلمات المحددة بالأحمر وأعد التلاوة.'
              : 'جهد مبارك يا بني، راجع الكلمات المحددة بالأحمر ثم أعد التلاوة.');
          speakSheikhGuidance(msg, false);

          if (
            autoRepeatFailedAyah &&
            correctionMode === 'instant' &&
            !quickCorrectionPopupEnabled
          ) {
            autoNextTimeoutRef.current = setTimeout(() => {
              if (mountedRef.current && statusRef.current !== 'recording') {
                startReciterPlayback(false, ayahNum);
              }
            }, 2400);
          }
        }
      } catch (err: any) {
        if (!mountedRef.current) return;
        const message =
          err?.message || 'تعذر إرسال التلاوة للتحليل. تحقق من الإنترنت وحاول مجدداً.';
        setUploadStatus('failed');
        setErrorMessage(message);
        setLastRetryPayload({
          clip,
          ayahNumber: ayahNum,
          pageNumber: pageNum,
          expectedText,
        });

        setPersistedState((prev) => {
          const rest = prev.pendingRetries.filter(
            (p) => p.surahNumber !== selectedSurah || p.ayahNumber !== ayahNum
          );
          const nextState: SheikhPersistentState = {
            ...prev,
            pendingRetries: [
              {
                surahNumber: selectedSurah,
                ayahNumber: ayahNum,
                pageNumber: pageNum,
                unitType: (pageNum ? 'page' : 'ayah') as 'page' | 'ayah',
                expectedText,
                mode: evalMode,
                createdAtIso: new Date().toISOString(),
                lastError: message,
              },
              ...rest,
            ].slice(0, 10),
          };
          saveSheikhPersistentState(nextState);
          return nextState;
        });
      }
    },
    [
      activeTab,
      surahData,
      pageMeta,
      selectedSurah,
      dialect,
      correctionMode,
      analysisSpeed,
      hapticFeedbackEnabled,
      quickCorrectionPopupEnabled,
      rangeStart,
      rangeEnd,
      autoAdvanceOnMastery,
      autoRepeatFailedAyah,
      navigateToAyah,
      speakSheikhGuidance,
      startReciterPlayback,
    ]
  );

  const togglePlayUserRecording = useCallback(() => {
    if (!recordedPlaybackUrl) return;
    if (isPlayingUserRecording && userAudioRef.current) {
      userAudioRef.current.pause();
      setIsPlayingUserRecording(false);
      return;
    }
    stopAllAudio();
    try {
      const audio = new Audio(recordedPlaybackUrl);
      userAudioRef.current = audio;
      audio.onended = () => {
        if (mountedRef.current) setIsPlayingUserRecording(false);
      };
      audio.onerror = () => {
        if (mountedRef.current) setIsPlayingUserRecording(false);
      };
      setIsPlayingUserRecording(true);
      audio.play().catch(() => {
        if (mountedRef.current) setIsPlayingUserRecording(false);
      });
    } catch {
      setIsPlayingUserRecording(false);
    }
  }, [recordedPlaybackUrl, isPlayingUserRecording, stopAllAudio]);

  const evaluateUploadedDocument = useCallback(
    async (
      upload: PreparedStudyUpload,
      ayahNum: number,
      expectedText: string,
      pageNum?: number
    ) => {
      const evalUnitType: 'ayah' | 'page' = pageNum ? 'page' : 'ayah';
      const evalMode: 'memorization_test' | 'talqeen' | 'recitation' =
        activeTab === 'quiz'
          ? 'memorization_test'
          : activeTab === 'talqeen'
          ? 'talqeen'
          : 'recitation';

      setUploadStatus('uploading');
      setUploadProgressPercent(25);
      setUploadSuccessMessage(null);
      setErrorMessage(null);
      setRecordedPlaybackUrl(upload.kind === 'audio' ? upload.previewDataUrl || null : null);

      try {
        setUploadStatus('analyzing');
        setUploadProgressPercent(55);
        const evalResult = await submitDocumentForAnalysis(
          {
            upload,
            expectedText,
            surahName:
              evalUnitType === 'page'
                ? `صفحة ${pageNum} (${pageMeta.surahName})`
                : surahData?.name || `سورة ${selectedSurah}`,
            surahNumber: evalUnitType === 'page' ? pageMeta.surahNumber : selectedSurah,
            ayahNumber: ayahNum,
            pageNumber: pageNum,
            unitType: evalUnitType,
            dialect,
            mode: evalMode,
            analysisSpeed,
          },
          (pct) => {
            if (mountedRef.current) setUploadProgressPercent(pct);
          }
        );

        if (!mountedRef.current) return;
        setUploadProgressPercent(100);
        setUploadStatus('completed');
        setLastRetryPayload(null);
        setEvaluationResult(evalResult);
        setUploadSuccessMessage(
          `تم رفع وتحليل الملف «${upload.fileName}» بنجاح (${Math.max(1, Math.round(upload.byteLength / 1024))} كيلوبايت).`
        );

        const msg =
          evalResult.sheikhScript ||
          evalResult.mistakeSummary ||
          `تم استلام وقراءة الملف «${upload.fileName}» بنجاح.`;
        speakSheikhGuidance(msg, false);
      } catch (err: any) {
        if (!mountedRef.current) return;
        setUploadProgressPercent(0);
        setUploadStatus('failed');
        setErrorMessage(err?.message || 'تعذر رفع أو تحليل الملف المختار.');
        setLastRetryPayload({
          documentUpload: upload,
          ayahNumber: ayahNum,
          pageNumber: pageNum,
          expectedText,
        });
      }
    },
    [activeTab, pageMeta, surahData, selectedSurah, dialect, analysisSpeed, speakSheikhGuidance]
  );

  const handleFileUploadChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      if (!targetRecitationText.trim()) {
        setErrorMessage('انتظر تحميل النص القرآني قبل تحليل الملف المختار.');
        return;
      }

      stopAllAudio();
      setErrorMessage(null);
      setUploadSuccessMessage(null);
      setEvaluationResult(null);
      setSelectedWordDetail(null);
      setQuickPopupWords(null);
      setLastRetryPayload(null);
      setUploadedFileName(file.name);
      setUploadStatus('preparing');
      setUploadProgressPercent(12);

      try {
        const prepared = await prepareUploadedStudyFile(file, { noiseGateLevel });
        if (!mountedRef.current) return;

        if (prepared.kind === 'audio' && prepared.audioClip) {
          if (!prepared.audioClip.hasSpeechEnergy) {
            setUploadStatus('failed');
            setUploadProgressPercent(0);
            setErrorMessage('الملف الصوتي صامت أو لا يحتوي على صوت واضح للتحليل.');
            return;
          }
          setUploadProgressPercent(45);
          await evaluateClip(
            prepared.audioClip,
            selectedAyah,
            targetRecitationText,
            unitType === 'page' ? selectedPage : undefined
          );
          if (mountedRef.current) {
            setUploadProgressPercent(100);
            setUploadSuccessMessage(`تم رفع وتحليل الملف الصوتي «${file.name}» بنجاح ✓`);
          }
          return;
        }

        await evaluateUploadedDocument(
          prepared,
          selectedAyah,
          targetRecitationText,
          unitType === 'page' ? selectedPage : undefined
        );
      } catch (err: any) {
        if (!mountedRef.current) return;
        setUploadProgressPercent(0);
        setUploadStatus('failed');
        setErrorMessage(err?.message || 'تعذر قراءة أو رفع الملف المختار.');
      }
    },
    [
      targetRecitationText,
      stopAllAudio,
      noiseGateLevel,
      evaluateClip,
      evaluateUploadedDocument,
      selectedAyah,
      unitType,
      selectedPage,
    ]
  );

  const startMicRecording = useCallback(async () => {
    if (!targetRecitationText.trim()) {
      setErrorMessage('انتظر تحميل النص القرآني أولاً.');
      return;
    }

    stopAllAudio();
    setErrorMessage(null);
    setEvaluationResult(null);
    setSelectedWordDetail(null);
    setQuickPopupWords(null);
    setLastRetryPayload(null);
    setRecordedPlaybackUrl(null);
    setUploadedFileName(null);
    setRecordingSeconds(0);
    setMicLevel(0);
    setUploadStatus('requesting_permission');

    const recorder = new QuranMicRecorder();
    recorderRef.current = recorder;

    try {
      await recorder.start(
        (lvl) => {
          if (mountedRef.current) setMicLevel(lvl);
        },
        { sensitivity: micSensitivity, noiseGateLevel }
      );
      if (!mountedRef.current) {
        recorder.abort();
        return;
      }
      setUploadStatus('recording');
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      const startedAt = Date.now();
      recordingTimerRef.current = setInterval(() => {
        if (mountedRef.current) {
          setRecordingSeconds(Math.floor((Date.now() - startedAt) / 1000));
        }
      }, 250);
    } catch (err: any) {
      recorderRef.current = null;
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      setUploadStatus('failed');
      const errName = err?.name || '';
      setErrorMessage(
        errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
          ? 'تم رفض إذن الميكروفون. يرجى تفعيل صلاحية الميكروفون من إعدادات المتصفح أو التطبيق.'
          : errName === 'NotFoundError'
          ? 'لم يتم العثور على ميكروفون متصل بهذا الجهاز.'
          : err?.message || 'تعذر بدء التسجيل الصوتي عبر الميكروفون.'
      );
    }
  }, [targetRecitationText, stopAllAudio, micSensitivity, noiseGateLevel]);

  const stopMicAndEvaluate = useCallback(async () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setMicLevel(0);
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) {
      setUploadStatus('idle');
      return;
    }

    setUploadStatus('preparing');
    try {
      const clip = await recorder.stopAndFinalize();
      if (!mountedRef.current) return;
      if (!clip.audioBase64 || clip.byteLength < 800) {
        setUploadStatus('failed');
        setErrorMessage('التسجيل الصوتي قصير جداً أو فارغ. اضغط على «ابدأ التسميع» ورتّل بوضوح.');
        return;
      }
      if (!clip.hasSpeechEnergy) {
        setUploadStatus('failed');
        setErrorMessage('لم يُلتقط صوت مسموع في التسجيل. تأكد من فتح الميكروفون والقرب منه ثم أعد المحاولة.');
        return;
      }
      await evaluateClip(
        clip,
        selectedAyah,
        targetRecitationText,
        unitType === 'page' ? selectedPage : undefined
      );
    } catch (err: any) {
      if (!mountedRef.current) return;
      setUploadStatus('failed');
      setErrorMessage(err?.message || 'حدث خطأ أثناء تجهيز الملف الصوتي للتحليل.');
    }
  }, [evaluateClip, selectedAyah, targetRecitationText, unitType, selectedPage]);

  const handleRetryLastUpload = useCallback(() => {
    if (!lastRetryPayload) return;
    if (lastRetryPayload.documentUpload) {
      evaluateUploadedDocument(
        lastRetryPayload.documentUpload,
        lastRetryPayload.ayahNumber,
        lastRetryPayload.expectedText,
        lastRetryPayload.pageNumber
      );
    } else if (lastRetryPayload.clip) {
      evaluateClip(
        lastRetryPayload.clip,
        lastRetryPayload.ayahNumber,
        lastRetryPayload.expectedText,
        lastRetryPayload.pageNumber
      );
    }
  }, [lastRetryPayload, evaluateClip, evaluateUploadedDocument]);

  const buildSessionReport = useCallback((): SheikhSessionReport => {
    const total = correctWordsCount + errorWordsCount;
    const mastery = total > 0 ? Math.round((correctWordsCount / total) * 100) : evaluationResult?.score || 0;
    return {
      id: `sess_${Date.now()}`,
      dateIso: new Date().toISOString(),
      surahNumber: selectedSurah,
      surahName: surahData?.name || `سورة ${selectedSurah}`,
      ayahsReviewed,
      correctWordsCount,
      errorWordsCount,
      forgottenWords,
      ayahsNeedingPractice,
      masteryPercent: mastery,
      durationSeconds: Math.max(1, Math.round((Date.now() - sessionStartMs) / 1000)),
    };
  }, [
    correctWordsCount,
    errorWordsCount,
    evaluationResult,
    selectedSurah,
    surahData,
    ayahsReviewed,
    forgottenWords,
    ayahsNeedingPractice,
    sessionStartMs,
  ]);

  const openSessionReport = () => {
    const report = buildSessionReport();
    if (report.ayahsReviewed.length > 0) {
      setPersistedState((prev) => {
        const nextState: SheikhPersistentState = {
          ...prev,
          sessionHistory: [report, ...prev.sessionHistory.filter((s) => s.id !== report.id)].slice(
            0,
            15
          ),
        };
        saveSheikhPersistentState(nextState);
        return nextState;
      });
    }
    setShowReportModal(true);
  };

  const getWordEvaluation = (index: number, word: string): WordEvaluationItem => {
    if (evaluationResult?.wordResults?.length) {
      const found = evaluationResult.wordResults.find((w) => w.positionIndex === index);
      if (found) return found;
    }
    return { positionIndex: index, expectedWord: word, status: 'pending' };
  };

  const isRecording = uploadStatus === 'recording';
  const isBusy =
    uploadStatus === 'requesting_permission' ||
    uploadStatus === 'preparing' ||
    uploadStatus === 'uploading' ||
    uploadStatus === 'analyzing';

  const masteredKeys = Object.keys(persistedState.masteredAyahs);
  const weakErrorsSorted = Object.values(persistedState.weakAyahErrors).sort(
    (a, b) => b.errorCount - a.errorCount
  );
  const surahMasteredCount = masteredKeys.filter((k) => k.startsWith(`${selectedSurah}:`)).length;
  const surahTotalAyahs = surahData?.numberOfAyahs || 1;
  const surahMasteryPercent = Math.min(100, Math.round((surahMasteredCount / surahTotalAyahs) * 100));

  const sessionTotalWords = correctWordsCount + errorWordsCount;
  const sessionMasteryPercent =
    sessionTotalWords > 0
      ? Math.round((correctWordsCount / sessionTotalWords) * 100)
      : evaluationResult?.score || 0;

  const dashboardMetrics = useMemo(
    () => computeDashboardMetrics(persistedState, QURAN_SURAHS_DATA),
    [persistedState]
  );

  const headerSubtitle =
    unitType === 'page'
      ? `صفحة ${selectedPage} من 604 · ${pageMeta.surahName} · الجزء ${pageMeta.juzNumber}`
      : surahData?.name
      ? `سورة ${surahData.name} · الآية ${selectedAyah}`
      : t.sheikhSubtitle;

  return (
    <div className="flex flex-col h-full bg-[#FAF8F5] text-[#172A28]" dir={isRtl ? 'rtl' : 'ltr'}>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf,text/plain,.txt,image/*,.jpg,.jpeg,.png,.webp,.gif,audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac,.3gp,.amr"
        className="hidden"
        onChange={handleFileUploadChange}
      />

      {/* Header */}
      <div className="bg-gradient-to-r from-[#0E3E34] via-[#145548] to-[#0E3E34] text-white px-4 pt-3.5 pb-3 shrink-0 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C5A059]/20 border border-[#C5A059]/45 flex items-center justify-center text-[#E6CA85] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black font-cairo truncate">
                {t.sheikhTitle}
              </h2>
              <p className="text-[11px] text-white/85 truncate">{headerSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openSessionReport}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#C5A059] text-[#104B40] hover:bg-[#d8b673] text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="عرض تقرير الجلسة ومؤشر الإتقان"
            >
              <FileChartColumn className="w-3.5 h-3.5" />
              <span>التقرير</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  if (recorderRef.current) recorderRef.current.abort();
                  onClose();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.closeBtn}
              </button>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mt-3 pt-2.5 border-t border-white/10 text-xs font-bold">
          {[
            { id: 'talqeen' as const, label: 'التلقين', Icon: BookOpen },
            { id: 'recitation' as const, label: 'التسميع والرفع', Icon: Mic },
            { id: 'quiz' as const, label: 'اختبار الحفظ', Icon: Award },
            { id: 'dashboard' as const, label: 'لوحة الحفظ', Icon: ChartColumn },
            { id: 'settings' as const, label: 'الإعدادات والتجويد', Icon: SlidersVertical },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (!isRecording) setActiveTab(id);
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-[#C5A059] text-[#104B40] shadow-xs font-black'
                  : 'bg-white/10 text-white/90 hover:bg-white/20'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
        {activeTab !== 'dashboard' && activeTab !== 'settings' && (
          <div className="moazen-widget rounded-2xl p-3.5 border shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center p-1 rounded-xl bg-white/75 border border-emerald-950/10 text-xs font-bold">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => {
                    stopAllAudio();
                    resetUnitFeedback();
                    setUnitType('ayah');
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    unitType === 'ayah'
                      ? 'bg-[#104B40] text-white font-black'
                      : 'text-[#4B5B58] hover:text-[#104B40]'
                  }`}
                >
                  تسميع بالآية
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => {
                    stopAllAudio();
                    resetUnitFeedback();
                    setUnitType('page');
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    unitType === 'page'
                      ? 'bg-[#104B40] text-white font-black'
                      : 'text-[#4B5B58] hover:text-[#104B40]'
                  }`}
                >
                  صفحة مصحف كاملة (1–604)
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSettingsDrawer((prev) => !prev)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-white/75 border border-emerald-950/12 text-[#104B40] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:border-[#C5A059]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#B38632]" />
                <span>خيارات القارئ والسرعة</span>
                {showSettingsDrawer ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {unitType === 'ayah' ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="اختر السورة"
                    value={selectedSurah}
                    disabled={isRecording}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      const found = QURAN_SURAHS_DATA.find((s) => s.number === num);
                      stopAllAudio();
                      resetUnitFeedback();
                      setSelectedSurah(num);
                      setSelectedAyah(1);
                      setRangeStart(1);
                      setRangeEnd(found?.numberOfAyahs || 7);
                    }}
                    className="min-h-[40px] text-xs font-bold bg-white/80 border border-emerald-950/15 rounded-xl px-2.5 py-1.5 text-[#104B40] focus:outline-none cursor-pointer"
                  >
                    {QURAN_SURAHS_DATA.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. سورة {s.name} ({s.numberOfAyahs})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="اختر الآية"
                    value={selectedAyah}
                    disabled={isRecording}
                    onChange={(e) => navigateToAyah(Number(e.target.value))}
                    className="min-h-[40px] text-xs font-bold bg-white/80 border border-emerald-950/15 rounded-xl px-2.5 py-1.5 text-[#104B40] focus:outline-none cursor-pointer tabular-nums"
                  >
                    {Array.from({ length: surahData?.numberOfAyahs || 1 }, (_, i) => i + 1).map(
                      (num) => {
                        const mastered = !!persistedState.masteredAyahs[`${selectedSurah}:${num}`];
                        return (
                          <option key={num} value={num}>
                            الآية {num} {mastered ? '✓' : ''}
                          </option>
                        );
                      }
                    )}
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAyahPicker((prev) => !prev)}
                    disabled={isRecording}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      showAyahPicker
                        ? 'bg-[#104B40] text-white border-[#104B40]'
                        : 'bg-white/80 text-[#104B40] border-emerald-950/15 hover:border-[#C5A059]'
                    }`}
                  >
                    <Grid3x3 className="w-3.5 h-3.5" />
                    <span>فهرس الآيات</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePreviousUnit}
                    disabled={selectedAyah <= 1 || isRecording}
                    className="min-h-[40px] px-2.5 rounded-xl bg-white/80 border border-emerald-950/15 hover:bg-white disabled:opacity-35 cursor-pointer text-xs font-bold text-[#104B40] flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>السابقة</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextUnit}
                    disabled={!surahData || selectedAyah >= (surahData.numberOfAyahs || 1) || isRecording}
                    className="min-h-[40px] px-2.5 rounded-xl bg-[#104B40] hover:bg-[#0c3a31] disabled:opacity-35 cursor-pointer text-xs font-bold text-white flex items-center gap-1"
                  >
                    <span>التالية</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="الانتقال إلى سورة في المصحف"
                    value={pageMeta.surahNumber}
                    disabled={isRecording}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      const found = QURAN_SURAHS.find((s) => s.number === num);
                      if (found) navigateToPage(found.startPage);
                    }}
                    className="min-h-[40px] text-xs font-bold bg-white/80 border border-emerald-950/15 rounded-xl px-2.5 py-1.5 text-[#104B40] focus:outline-none cursor-pointer"
                  >
                    {QURAN_SURAHS_DATA.map((s) => (
                      <option key={s.number} value={s.number}>
                        سورة {s.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 bg-white/80 border border-emerald-950/15 rounded-xl px-2 py-1">
                    <span className="text-[11px] font-bold text-[#4B5B58]">صفحة</span>
                    <input
                      aria-label="رقم الصفحة من 1 إلى 604"
                      type="number"
                      min={1}
                      max={604}
                      disabled={isRecording}
                      value={selectedPage}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isNaN(val)) navigateToPage(val);
                      }}
                      className="w-14 text-center font-black text-xs text-[#104B40] bg-transparent focus:outline-none tabular-nums"
                    />
                    <span className="text-[11px] font-bold text-[#5C6D6A] tabular-nums">/ 604</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowJuzPicker((prev) => !prev)}
                    disabled={isRecording}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      showJuzPicker
                        ? 'bg-[#104B40] text-white border-[#104B40]'
                        : 'bg-white/80 text-[#104B40] border-emerald-950/15 hover:border-[#C5A059]'
                    }`}
                  >
                    <Grid3x3 className="w-3.5 h-3.5" />
                    <span>فهرس الأجزاء والصفحات</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePreviousUnit}
                    disabled={selectedPage <= 1 || isRecording}
                    className="min-h-[40px] px-2.5 rounded-xl bg-white/80 border border-emerald-950/15 hover:bg-white disabled:opacity-35 cursor-pointer text-xs font-bold text-[#104B40] flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>الصفحة السابقة</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextUnit}
                    disabled={selectedPage >= 604 || isRecording}
                    className="min-h-[40px] px-2.5 rounded-xl bg-[#104B40] hover:bg-[#0c3a31] disabled:opacity-35 cursor-pointer text-xs font-bold text-white flex items-center gap-1"
                  >
                    <span>الصفحة التالية</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {unitType === 'ayah' && showAyahPicker && surahData && (
              <div className="p-2.5 rounded-xl bg-white/75 border border-emerald-950/10 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#4B5B58]">
                  <span>اختر آية من سورة {surahData.name}:</span>
                  <span className="tabular-nums">{surahData.numberOfAyahs} آية</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {surahData.ayahs.map((a) => {
                    const key = `${selectedSurah}:${a.numberInSurah}`;
                    const mastered = !!persistedState.masteredAyahs[key];
                    const weak = !!persistedState.weakAyahErrors[key];
                    const isCurrent = a.numberInSurah === selectedAyah;
                    return (
                      <button
                        key={a.numberInSurah}
                        type="button"
                        onClick={() => {
                          navigateToAyah(a.numberInSurah);
                          setShowAyahPicker(false);
                        }}
                        className={`min-w-[40px] h-9 px-2 rounded-lg text-xs font-black tabular-nums cursor-pointer border transition-colors ${
                          isCurrent
                            ? 'bg-[#C5A059] text-[#104B40] border-[#104B40]'
                            : mastered
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                            : weak
                            ? 'bg-rose-50 text-rose-900 border-rose-300'
                            : 'bg-white text-[#172A28] border-emerald-950/15 hover:border-[#C5A059]'
                        }`}
                      >
                        {a.numberInSurah}
                        {mastered ? ' ✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {unitType === 'page' && showJuzPicker && (
              <div className="p-2.5 rounded-xl bg-white/75 border border-emerald-950/10 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#4B5B58]">
                  <span>الانتقال السريع إلى بدايات الأجزاء الثلاثين:</span>
                  <span className="tabular-nums">صفحة {selectedPage} / 604</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-40 overflow-y-auto">
                  {JUZ_LIST.map((juz) => {
                    const isCurrent = pageMeta.juzNumber === juz.number;
                    return (
                      <button
                        key={juz.number}
                        type="button"
                        onClick={() => {
                          navigateToPage(juz.startPage);
                          setShowJuzPicker(false);
                        }}
                        className={`p-2 rounded-lg text-[11px] font-bold border text-right cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-[#104B40] text-white border-[#104B40]'
                            : 'bg-white text-[#172A28] border-emerald-950/12 hover:border-[#C5A059]'
                        }`}
                      >
                        <span className="block font-black">الجزء {juz.number}</span>
                        <span
                          className={`text-[10px] tabular-nums ${
                            isCurrent ? 'text-white/80' : 'text-[#5C6D6A]'
                          }`}
                        >
                          ص {juz.startPage}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {showSettingsDrawer && (
              <div className="pt-2.5 border-t border-emerald-950/10 space-y-2.5 text-xs animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#4B5B58]">القارئ:</span>
                    <select
                      value={selectedReciter}
                      onChange={(e) => {
                        stopAllAudio();
                        setSelectedReciter(e.target.value);
                      }}
                      className="text-xs font-bold bg-white/85 border border-emerald-950/15 rounded-xl px-2.5 py-1.5 text-[#104B40] focus:outline-none cursor-pointer"
                    >
                      {SHEIKH_RECITERS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1 bg-white/75 p-1 rounded-xl border border-emerald-950/12">
                    <button
                      type="button"
                      onClick={() => {
                        setDialect('egyptian');
                        speakSheikhGuidance('أهلاً بك يا بني، رتّل بتؤدة وسأتابع معك كلمة بكلمة.');
                      }}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        dialect === 'egyptian'
                          ? 'bg-[#C5A059] text-[#104B40]'
                          : 'text-[#4B5B58]'
                      }`}
                    >
                      لهجة مصرية
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDialect('fusha');
                        speakSheikhGuidance('مرحباً بك يا بني، رتّل كلام الله بخشوع وسأصحح لك بدقة.');
                      }}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        dialect === 'fusha' ? 'bg-[#C5A059] text-[#104B40]' : 'text-[#4B5B58]'
                      }`}
                    >
                      فصحى وقورة
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5 bg-white/75 p-1 rounded-xl border border-emerald-950/12">
                    {[0.75, 1, 1.25].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setPlaybackSpeed(sp)}
                        className={`px-2 py-1 rounded-lg font-bold text-[11px] cursor-pointer tabular-nums ${
                          playbackSpeed === sp
                            ? 'bg-[#C5A059] text-[#104B40]'
                            : 'text-[#4B5B58]'
                        }`}
                      >
                        {sp === 1 ? '1x' : `${sp}x`}
                      </button>
                    ))}
                  </div>
                </div>

                {unitType === 'ayah' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#4B5B58]">نطاق التسميع:</span>
                      <input
                        aria-label="بداية النطاق"
                        type="number"
                        min={1}
                        max={surahData?.numberOfAyahs || 1}
                        value={rangeStart}
                        onChange={(e) => {
                          const val = Math.max(
                            1,
                            Math.min(surahData?.numberOfAyahs || 1, Number(e.target.value) || 1)
                          );
                          setRangeStart(val);
                          if (selectedAyah < val) navigateToAyah(val);
                        }}
                        className="w-14 text-center font-bold bg-white/85 border border-emerald-950/15 rounded-lg py-1 text-[#104B40]"
                      />
                      <span className="text-gray-400">←</span>
                      <input
                        aria-label="نهاية النطاق"
                        type="number"
                        min={1}
                        max={surahData?.numberOfAyahs || 1}
                        value={rangeEnd}
                        onChange={(e) => {
                          const val = Math.max(
                            rangeStart,
                            Math.min(surahData?.numberOfAyahs || 1, Number(e.target.value) || 1)
                          );
                          setRangeEnd(val);
                        }}
                        className="w-14 text-center font-bold bg-white/85 border border-emerald-950/15 rounded-lg py-1 text-[#104B40]"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setPlaybackUnit((prev) => (prev === 'full' ? 'chunked' : 'full'));
                          setActiveChunkIndex(0);
                        }}
                        className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                          playbackUnit === 'chunked'
                            ? 'bg-[#104B40] text-white border-[#104B40]'
                            : 'bg-white/80 text-[#104B40] border-emerald-950/15'
                        }`}
                      >
                        {playbackUnit === 'chunked' ? 'تقطيع للمقاطع ✓' : 'آية كاملة'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setCorrectionMode((prev) => (prev === 'instant' ? 'training' : 'instant'))
                        }
                        className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                          correctionMode === 'training'
                            ? 'bg-[#104B40] text-white border-[#104B40]'
                            : 'bg-white/80 text-[#104B40] border-emerald-950/15'
                        }`}
                      >
                        {correctionMode === 'training' ? 'تدريب بلا مقاطعة ✓' : 'تصحيح فوري'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setAutoAdvanceOnMastery((prev) => !prev)}
                        className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                          autoAdvanceOnMastery
                            ? 'bg-white/80 text-[#104B40] border-emerald-950/15'
                            : 'bg-[#104B40] text-white border-[#104B40]'
                        }`}
                      >
                        {autoAdvanceOnMastery ? 'تقدم تلقائي' : 'تقدم يدوي ✓'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                  <span className="font-bold text-[#4B5B58]">تكرار الآية:</span>
                  {[1, 2, 3, 5, 0].map((rep) => (
                    <button
                      key={rep}
                      type="button"
                      onClick={() => setTargetRepeats(rep)}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        targetRepeats === rep
                          ? 'bg-[#C5A059] text-[#104B40]'
                          : 'bg-white/80 text-[#4B5B58] border border-emerald-950/12'
                      }`}
                    >
                      {rep === 0 ? 'مستمر' : `${rep}×`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Upload / Recording Status Bar */}
        {activeTab !== 'dashboard' &&
          activeTab !== 'settings' &&
          (uploadStatus !== 'idle' || uploadedFileName || uploadSuccessMessage) && (
            <div
              className={`rounded-2xl px-3.5 py-2.5 border space-y-2 text-xs font-bold ${
                uploadStatus === 'recording'
                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                  : uploadStatus === 'failed'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : uploadStatus === 'completed'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : isBusy
                  ? 'bg-sky-50 border-sky-300 text-sky-900'
                  : 'moazen-widget text-[#172A28]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {uploadStatus === 'recording' ? (
                    <Mic className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : uploadStatus === 'completed' ? (
                    <CircleCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : uploadStatus === 'failed' ? (
                    <CircleAlert className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : isBusy ? (
                    <RefreshCw className="w-4 h-4 text-sky-600 animate-spin shrink-0" />
                  ) : (
                    <FileAudio className="w-4 h-4 text-[#104B40] shrink-0" />
                  )}
                  <span className="truncate">
                    {uploadSuccessMessage && uploadStatus === 'completed'
                      ? uploadSuccessMessage
                      : uploadedFileName
                      ? `${UPLOAD_STATUS_LABELS[uploadStatus]} (${uploadedFileName})`
                      : UPLOAD_STATUS_LABELS[uploadStatus]}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isBusy && uploadProgressPercent > 0 && (
                    <span className="text-[10px] font-mono tabular-nums text-sky-800">
                      {uploadProgressPercent}%
                    </span>
                  )}
                  {isRecording && (
                    <>
                      <div className="flex items-end gap-0.5 h-4">
                        {[0.2, 0.45, 0.7, 0.9].map((threshold, idx) => (
                          <span
                            key={idx}
                            className={`w-1 rounded-full transition-all ${
                              micLevel >= threshold ? 'bg-rose-600 h-4' : 'bg-rose-200 h-1.5'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[11px] tabular-nums">{recordingSeconds}ث</span>
                    </>
                  )}

                  {lastRetryPayload && uploadStatus === 'failed' && (
                    <button
                      type="button"
                      onClick={handleRetryLastUpload}
                      className="px-2.5 py-1 rounded-lg bg-[#104B40] text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>إعادة المحاولة</span>
                    </button>
                  )}
                </div>
              </div>

              {isBusy && (
                <div className="w-full h-1.5 rounded-full bg-sky-200/70 overflow-hidden">
                  <div
                    className="h-full bg-[#104B40] transition-all duration-300"
                    style={{ width: `${Math.max(12, Math.min(100, uploadProgressPercent || 35))}%` }}
                  />
                </div>
              )}
            </div>
          )}

        {/* Error Banner */}
        {errorMessage && (
          <div className="bg-rose-50 border border-rose-300 rounded-2xl p-3 space-y-2.5 text-xs text-rose-900 animate-fadeIn">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <WifiOff className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold leading-relaxed">{errorMessage}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    {lastRetryPayload && (
                      <button
                        type="button"
                        onClick={handleRetryLastUpload}
                        className="px-3 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>إعادة إرسال التسجيل المحفوظ</span>
                      </button>
                    )}
                    {(getApiBaseConfigInfo().isStandaloneApk ||
                      (serverHealth && !serverHealth.reachable)) && (
                      <button
                        type="button"
                        onClick={() => setShowServerSetup((prev) => !prev)}
                        className="px-3 py-1 rounded-lg bg-[#104B40] hover:bg-[#0c3a31] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>ربط خادم الشيخ الذكي</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-600 hover:text-rose-900 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {showServerSetup && (
              <div className="pt-2.5 border-t border-rose-200 space-y-2 text-[11px]">
                <label className="block font-bold text-[#104B40]">
                  رابط خادم الشيخ الذكي (مثال: https://your-server.example.com):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    value={serverBaseInput}
                    onChange={(e) => setServerBaseInput(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 bg-white border border-rose-300 rounded-xl px-2.5 py-1.5 text-xs text-[#172A28] focus:outline-none focus:border-[#104B40]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveServerBase}
                    disabled={checkingServer}
                    className="px-3 py-1.5 rounded-xl bg-[#104B40] text-white font-black text-[11px] shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {checkingServer ? 'جاري الفحص...' : 'حفظ وفحص'}
                  </button>
                </div>
                {serverHealth && (
                  <p
                    className={`font-bold ${
                      serverHealth.reachable && serverHealth.configured
                        ? 'text-emerald-800'
                        : 'text-amber-900'
                    }`}
                  >
                    {serverHealth.message}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Sheikh Guidance Banner */}
        {(sheikhMessage || isSheikhSpeaking) && (
          <div className="moazen-widget border border-[#104B40]/20 rounded-2xl p-3.5 flex items-start gap-3 shadow-xs">
            <div className="w-9 h-9 rounded-full bg-[#104B40] text-amber-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#104B40]">توجيه شيخي المعلم:</span>
                <span className="text-[10px] text-[#5C6D6A] font-bold">
                  {dialect === 'egyptian' ? 'مصري محبب' : 'فصحى متقنة'}
                </span>
              </div>
              <p className="text-xs text-[#172A28] mt-1 font-medium leading-relaxed">
                {sheikhMessage}
              </p>
            </div>
          </div>
        )}

        {/* Talqeen & Recitation View */}
        {(activeTab === 'talqeen' || activeTab === 'recitation') && (
          <div className="space-y-4">
            <div className="moazen-widget rounded-3xl p-4 sm:p-6 border shadow-sm relative overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-950/10 text-xs">
                <div className="flex items-center gap-2 text-[#104B40] font-bold flex-wrap">
                  {unitType === 'page' ? (
                    <>
                      <span className="font-black">صفحة {selectedPage}</span>
                      <span aria-hidden="true" className="text-emerald-950/25">
                        ·
                      </span>
                      <span>سورة {pageMeta.surahName}</span>
                      <span aria-hidden="true" className="text-emerald-950/25">
                        ·
                      </span>
                      <span className="text-[#4B5B58]">الجزء {pageMeta.juzNumber}</span>
                    </>
                  ) : (
                    <>
                      <span className="font-black">سورة {surahData?.name}</span>
                      <span aria-hidden="true" className="text-emerald-950/25">
                        ·
                      </span>
                      <span className="tabular-nums">الآية {selectedAyah}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsHiddenMode((prev) => !prev)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      isHiddenMode
                        ? 'bg-[#C5A059] text-[#104B40] border-[#104B40]'
                        : 'bg-white/75 text-[#104B40] border-emerald-950/15 hover:border-[#C5A059]'
                    }`}
                  >
                    {isHiddenMode ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isHiddenMode
                        ? unitType === 'page'
                          ? 'إظهار الصفحة'
                          : 'إظهار الآية'
                        : 'إخفاء غيباً'}
                    </span>
                  </button>
                  <span className="text-[11px] text-[#104B40] font-black tabular-nums">
                    {evaluationResult
                      ? `الدقة: ${evaluationResult.score}%`
                      : `الإتقان: ${surahMasteryPercent}%`}
                  </span>
                </div>
              </div>

              {/* Quran Display Area */}
              <div className="my-5">
                {(unitType === 'ayah' && isLoadingSurah) ||
                (unitType === 'page' && isLoadingPage) ? (
                  <div className="py-10 text-center text-[#5C6D6A] text-xs font-bold animate-pulse">
                    {unitType === 'page'
                      ? `جاري تحميل صفحة ${selectedPage} من المصحف العثماني...`
                      : 'جاري تحميل الآية الكريمة من المصحف العثماني...'}
                  </div>
                ) : isHiddenMode ? (
                  <div className="py-8 px-4 rounded-2xl bg-white/70 border border-dashed border-[#C5A059] text-center space-y-2.5">
                    <p className="text-xs font-black text-[#104B40]">
                      وضع التسميع غيباً — النص مخفي مؤقتاً لاختبار الحفظ
                    </p>
                    <p className="text-[11px] text-[#5C6D6A]">
                      {unitType === 'page'
                        ? `رتّل الصفحة رقم ${selectedPage} كاملة أو ارفع تسجيلك الصوتي للتحليل`
                        : `رتّل الآية ${selectedAyah} من سورة ${surahData?.name} ثم أوقف التسجيل للتحليل`}
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsHiddenMode(false)}
                      className="px-3 py-1.5 rounded-xl bg-[#104B40] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>كشف النص للمراجعة</span>
                    </button>
                  </div>
                ) : unitType === 'page' ? (
                  <div className="space-y-4 text-right max-h-[380px] overflow-y-auto px-1 sm:px-2">
                    {pageGroups.map((group) => (
                      <div key={`${selectedPage}-${group.surahNumber}`} className="space-y-2.5">
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#104B40]/10 border border-[#104B40]/15 text-xs font-black text-[#104B40]">
                          <span>سورة {group.surahName}</span>
                          <span className="text-[10px] text-[#4B5B58] tabular-nums">
                            {group.ayahs.length} آيات في هذه الصفحة
                          </span>
                        </div>

                        <div className="font-quran text-xl sm:text-2xl leading-[2.3] flex flex-wrap gap-x-1.5 gap-y-2 items-baseline">
                          {group.ayahs.map((ayah) => {
                            const flatEntry = flattenedPageAyahs.find(
                              (f) =>
                                f.surahNumber === group.surahNumber &&
                                f.numberInSurah === ayah.numberInSurah
                            );
                            const baseOffset = flatEntry?.wordOffset || 0;
                            const isPlayingThis =
                              activePagePlayIdx >= 0 &&
                              flattenedPageAyahs[activePagePlayIdx]?.surahNumber ===
                                group.surahNumber &&
                              flattenedPageAyahs[activePagePlayIdx]?.numberInSurah ===
                                ayah.numberInSurah;
                            const words = ayah.text.trim().split(/\s+/).filter(Boolean);

                            return (
                              <React.Fragment key={`${group.surahNumber}:${ayah.numberInSurah}`}>
                                {words.map((word, wIdx) => {
                                  const globalIdx = baseOffset + wIdx;
                                  const evalWord = getWordEvaluation(globalIdx, word);
                                  const badgeStyle =
                                    evalWord.status === 'correct'
                                      ? 'bg-emerald-100 text-emerald-950 font-bold border border-emerald-300'
                                      : evalWord.status === 'error' ||
                                        evalWord.status === 'missing'
                                      ? 'bg-rose-100 text-rose-950 font-bold border border-rose-400 underline decoration-rose-500 decoration-wavy'
                                      : evalWord.status === 'uncertain'
                                      ? 'bg-amber-100 text-amber-900 font-bold border border-amber-300'
                                      : isPlayingThis
                                      ? 'bg-[#C5A059]/25 text-[#104B40]'
                                      : 'text-[#172A28] hover:bg-white/70 border border-transparent';

                                  return (
                                    <span
                                      key={globalIdx}
                                      onClick={() => setSelectedWordDetail(evalWord)}
                                      className={`px-1.5 py-0.5 rounded-lg transition-colors cursor-pointer ${badgeStyle}`}
                                    >
                                      {word}
                                    </span>
                                  );
                                })}
                                <span
                                  onClick={() => {
                                    const idx = flattenedPageAyahs.findIndex(
                                      (f) =>
                                        f.surahNumber === group.surahNumber &&
                                        f.numberInSurah === ayah.numberInSurah
                                    );
                                    if (idx >= 0 && !isRecording) playPageFromIndex(idx);
                                  }}
                                  title="استماع بدءاً من هذه الآية"
                                  className="inline-flex items-center justify-center px-1.5 text-sm font-sans font-black text-[#B38632] cursor-pointer hover:text-[#104B40]"
                                >
                                  ﴿{ayah.numberInSurah}﴾
                                </span>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-center gap-x-2 gap-y-3 font-quran text-2xl sm:text-3xl leading-loose text-center py-2">
                    {targetWords.map((word, idx) => {
                      const evalWord = getWordEvaluation(idx, word);
                      const statusStyle =
                        evalWord.status === 'correct'
                          ? 'bg-emerald-100 text-emerald-950 font-bold border border-emerald-300'
                          : evalWord.status === 'error' || evalWord.status === 'missing'
                          ? 'bg-rose-100 text-rose-950 font-bold border border-rose-400 underline decoration-rose-500 decoration-wavy'
                          : evalWord.status === 'uncertain'
                          ? 'bg-amber-100 text-amber-900 font-bold border border-amber-300'
                          : 'text-[#172A28] hover:bg-white/70 border border-transparent';
                      const isSelected = selectedWordDetail?.positionIndex === idx;

                      return (
                        <span
                          key={idx}
                          onClick={() => setSelectedWordDetail(evalWord)}
                          className={`px-2 py-0.5 rounded-xl transition-all cursor-pointer relative ${statusStyle} ${
                            isSelected ? 'ring-2 ring-[#C5A059]' : ''
                          }`}
                          title="اضغط لعرض حالة الكلمة أو نطقها"
                        >
                          {word}
                          {(evalWord.status === 'error' || evalWord.status === 'missing') && (
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-600 mr-1 align-super" />
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Ayah Chunks */}
              {unitType === 'ayah' && playbackUnit === 'chunked' && ayahChunks.length > 1 && (
                <div className="mb-4 p-2.5 bg-white/75 rounded-2xl border border-emerald-950/10 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#104B40]">
                    <span className="flex items-center gap-1">
                      <Scissors className="w-3.5 h-3.5 text-[#C5A059]" />
                      <span>مقاطع الآية ({ayahChunks.length}):</span>
                    </span>
                    <span className="text-[#5C6D6A]">المقطع {activeChunkIndex + 1}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ayahChunks.map((chunk, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setActiveChunkIndex(idx);
                          if (!isRecording) startReciterPlayback(false);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-xs font-quran transition-all cursor-pointer ${
                          activeChunkIndex === idx
                            ? 'bg-[#104B40] text-white font-bold shadow-2xs'
                            : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {chunk}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Word Details */}
              {selectedWordDetail && (
                <div className="mb-4 p-3 rounded-2xl bg-white/80 border border-[#C5A059]/40 text-xs space-y-2 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#104B40]">
                      تفاصيل الكلمة:{' '}
                      <span className="font-quran text-base">
                        {selectedWordDetail.expectedWord}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedWordDetail(null)}
                      className="text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {selectedWordDetail.spokenWord && (
                    <p className="text-gray-700">
                      ما نُطِق:{' '}
                      <strong className="text-rose-800">{selectedWordDetail.spokenWord}</strong>
                    </p>
                  )}
                  {selectedWordDetail.correctionNote && (
                    <p className="text-gray-600">{selectedWordDetail.correctionNote}</p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => speakSheikhGuidance(selectedWordDetail.expectedWord, false)}
                      className="px-3 py-1.5 rounded-xl bg-[#104B40] text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>سماع النطق الصحيح</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startReciterPlayback(false)}
                      className="px-3 py-1.5 rounded-xl bg-[#C5A059] text-[#104B40] font-black text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>تشغيل تلاوة الشيخ</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Evaluation Result Summary */}
              {evaluationResult && (
                <div
                  className={`mb-4 p-3.5 rounded-2xl border text-xs space-y-2 animate-fadeIn ${
                    evaluationResult.status === 'perfect'
                      ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                      : evaluationResult.status === 'not_recited'
                      ? 'bg-rose-50/90 border-rose-300 text-rose-950'
                      : 'bg-amber-50/90 border-amber-300 text-amber-950'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-black">
                      {evaluationResult.status === 'perfect' ? (
                        <CircleCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <CircleAlert className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span>
                        {evaluationResult.status === 'perfect'
                          ? `ما شاء الله! تلاوة متقنة (${evaluationResult.score}%)`
                          : evaluationResult.status === 'not_recited'
                          ? 'لم يتم رصد تلاوة مطابقة للنص القرآني'
                          : `نسبة الضبط: ${evaluationResult.score}% — راجع الملاحظات`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] font-bold text-[#104B40]">
                      {evaluationResult.acceptedQiraatVariant && <span>وجه قراءة مقبول ·</span>}
                      {evaluationResult.paceStyle && (
                        <span>
                          السرعة:{' '}
                          {evaluationResult.paceStyle === 'tahqiq'
                            ? 'تحقيق'
                            : evaluationResult.paceStyle === 'tadwir'
                            ? 'تدوير'
                            : evaluationResult.paceStyle === 'hadr'
                            ? 'حدر'
                            : 'متأنٍ'}
                        </span>
                      )}
                    </div>
                  </div>

                  {evaluationResult.transcribedText && (
                    <p className="text-[11px] text-gray-800 bg-white/85 rounded-xl px-2.5 py-1.5 border border-black/5">
                      <strong className="text-[#104B40]">ما سُمِع منك:</strong>{' '}
                      <span className="font-quran text-sm">
                        {evaluationResult.transcribedText}
                      </span>
                    </p>
                  )}

                  {evaluationResult.jumpedToOtherAyah && evaluationResult.jumpedAyahNote && (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-800 bg-rose-100/80 rounded-xl px-2.5 py-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{evaluationResult.jumpedAyahNote}</span>
                    </div>
                  )}

                  {evaluationResult.mistakeSummary && (
                    <p className="text-xs leading-relaxed font-medium">
                      {evaluationResult.mistakeSummary}
                    </p>
                  )}

                  {evaluationResult.correctionHint && (
                    <p className="text-[11px] text-[#104B40] font-bold">
                      التوجيه: {evaluationResult.correctionHint}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {recordedPlaybackUrl && (
                      <button
                        type="button"
                        onClick={togglePlayUserRecording}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border ${
                          isPlayingUserRecording
                            ? 'bg-rose-600 text-white border-rose-700'
                            : 'bg-white text-[#104B40] border-[#104B40]/30 hover:bg-[#FAF8F5]'
                        }`}
                      >
                        {isPlayingUserRecording ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{isPlayingUserRecording ? 'إيقاف الصوت' : 'سماع تلاوتك'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={startMicRecording}
                      className="px-3 py-1.5 rounded-xl bg-[#C5A059] text-[#104B40] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة التسميع</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Control Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-emerald-950/10">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() =>
                    isPlayingSheikhRecitation
                      ? pauseOrStopRecitation()
                      : startReciterPlayback(isRecitationPaused)
                  }
                  className={`min-h-[48px] py-3 px-3 rounded-2xl flex items-center justify-center gap-2 font-black text-xs shadow-sm transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-40 ${
                    isPlayingSheikhRecitation
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-[#104B40] hover:bg-[#0c3a31] text-white'
                  }`}
                >
                  {isPlayingSheikhRecitation ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" />
                      <span>إيقاف التلقين مؤقتاً</span>
                    </>
                  ) : isRecitationPaused ? (
                    <>
                      <Play className="w-4 h-4 shrink-0" />
                      <span>استئناف التلقين</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>{unitType === 'page' ? 'استماع للصفحة' : 'استمع للتلقين'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={isRecording ? stopMicAndEvaluate : startMicRecording}
                  className={`min-h-[48px] py-3 px-3 rounded-2xl flex items-center justify-center gap-2 font-black text-xs shadow-sm transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
                    isRecording
                      ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                      : 'bg-[#C5A059] hover:bg-[#b08e4d] text-[#104B40]'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <MicOff className="w-4 h-4 shrink-0" />
                      <span>إيقاف وفحص ({recordingSeconds}ث)</span>
                    </>
                  ) : isBusy ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                      <span>
                        {uploadStatus === 'analyzing' ? 'جاري التحليل...' : 'جاري الرفع...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>تسميع بالمايك</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isRecording || isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[48px] py-3 px-3 rounded-2xl flex items-center justify-center gap-2 font-black text-xs bg-white/85 hover:bg-white text-[#104B40] border border-[#104B40]/25 shadow-xs transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-45"
                  title="رفع ملف (PDF أو TXT أو صورة أو تسجيل صوتي) لتحليله بالشيخ الذكي"
                >
                  <Upload className="w-4 h-4 shrink-0 text-[#104B40]" />
                  <span>رفع ملف للتحليل</span>
                </button>
              </div>
            </div>

            {unitType === 'ayah' && tajweedRules.length > 0 && (
              <div className="moazen-widget rounded-2xl p-4 border shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#104B40]">
                  <Layers className="w-4 h-4 text-[#C5A059]" />
                  <span>ملاحظات تجويدية للآية الحالية</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tajweedRules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-white/70 border border-emerald-950/10 text-xs space-y-1"
                    >
                      <div className="font-bold text-[#104B40] flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#C5A059]" />
                        <span>{rule.ruleName}</span>
                      </div>
                      <p className="text-[11px] text-[#4B5B58] leading-relaxed">
                        {rule.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quiz Mode */}
        {activeTab === 'quiz' && (
          <div className="space-y-4">
            <div className="moazen-widget rounded-3xl p-5 sm:p-6 border shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-emerald-950/10">
                <h3 className="text-sm font-black text-[#104B40] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#C5A059]" />
                  <span>اختبار الحفظ من الذاكرة</span>
                </h3>
                <span className="text-xs font-bold text-[#4B5B58]">
                  {unitType === 'page'
                    ? `صفحة ${selectedPage}`
                    : `سورة ${surahData?.name} · الآية ${selectedAyah}`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-bold">
                {[
                  {
                    id: 'hide' as const,
                    label: unitType === 'page' ? 'إخفاء الصفحة كاملة' : 'إخفاء الآية كاملة',
                  },
                  { id: 'complete' as const, label: 'إكمال البداية' },
                  {
                    id: 'random' as const,
                    label: unitType === 'page' ? 'صفحة عشوائية' : 'آية عشوائية',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setQuizSubMode(opt.id);
                      setQuizRevealed(false);
                      setQuizHintsRevealed(0);
                      setEvaluationResult(null);
                      if (opt.id === 'random') {
                        if (unitType === 'page') {
                          navigateToPage(1 + Math.floor(Math.random() * 604));
                        } else if (surahData) {
                          const min = Math.max(1, Math.min(rangeStart, rangeEnd));
                          const max = Math.min(
                            surahData.numberOfAyahs,
                            Math.max(rangeStart, rangeEnd)
                          );
                          const rnd = min + Math.floor(Math.random() * Math.max(1, max - min + 1));
                          setSelectedAyah(rnd);
                        }
                      }
                    }}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      quizSubMode === opt.id
                        ? 'border-[#104B40] bg-[#104B40] text-white shadow-xs'
                        : 'border-emerald-950/15 bg-white/75 text-[#4B5B58]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="p-6 bg-white/75 rounded-2xl border border-emerald-950/12 text-center min-h-[150px] flex flex-col items-center justify-center space-y-3">
                {quizRevealed ? (
                  <div className="flex flex-wrap justify-center gap-x-2 gap-y-2 font-quran text-2xl leading-loose">
                    {targetWords.map((word, idx) => {
                      const ev = getWordEvaluation(idx, word);
                      return (
                        <span
                          key={idx}
                          className={`px-2 py-0.5 rounded-xl ${
                            ev.status === 'correct'
                              ? 'bg-emerald-100 text-emerald-950 font-bold'
                              : ev.status === 'error' || ev.status === 'missing'
                              ? 'bg-rose-100 text-rose-950 font-bold'
                              : 'text-[#104B40]'
                          }`}
                        >
                          {word}
                        </span>
                      );
                    })}
                  </div>
                ) : quizSubMode === 'complete' ? (
                  <div className="font-quran text-2xl text-[#104B40] leading-loose">
                    {targetWords
                      .slice(
                        0,
                        Math.min(
                          targetWords.length,
                          Math.max(2, Math.floor(targetWords.length * 0.4) + quizHintsRevealed)
                        )
                      )
                      .join(' ')}{' '}
                    <span className="px-3 py-1 bg-amber-100 text-amber-800 rounded-lg text-base border border-dashed border-amber-400">
                      (أكمل التلاوة غيباً...)
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#4B5B58] font-bold">
                      {unitType === 'page'
                        ? `النص مخفي: سمّع الصفحة (${selectedPage}) غيباً أو ارفع ملف التلاوة`
                        : `النص مخفي: سمّع الآية رقم (${selectedAyah}) من سورة ${surahData?.name} غيباً`}
                    </p>
                    {quizHintsRevealed > 0 && (
                      <p className="font-quran text-2xl text-[#104B40]">
                        {targetWords.slice(0, quizHintsRevealed).join(' ')}{' '}
                        <span className="text-amber-700 text-base">...</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setQuizHintsRevealed((prev) => Math.min(targetWords.length, prev + 2))
                    }
                    disabled={quizRevealed || quizHintsRevealed >= targetWords.length}
                    className="px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>تلميح ({quizHintsRevealed})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizRevealed((prev) => !prev)}
                    className="px-3 py-2.5 rounded-xl bg-white/80 hover:bg-white border border-emerald-950/15 text-xs font-bold text-[#172A28] flex items-center gap-1 cursor-pointer"
                  >
                    {quizRevealed ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    <span>{quizRevealed ? 'إخفاء' : 'كشف النص'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={isRecording ? stopMicAndEvaluate : startMicRecording}
                    className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer ${
                      isRecording
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-[#104B40] text-white hover:bg-[#0c3a31]'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>
                      {isRecording
                        ? `إيقاف وفحص (${recordingSeconds}ث)`
                        : isBusy
                        ? 'جاري الفحص...'
                        : 'سمّع بالمايك'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isRecording || isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#104B40]/25 text-[#104B40] text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>رفع ملف</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextUnit}
                    className="px-3.5 py-2.5 rounded-xl bg-[#C5A059] text-[#104B40] hover:bg-[#b08e4d] text-xs font-black cursor-pointer"
                  >
                    التالي ➔
                  </button>
                </div>
              </div>

              {evaluationResult && (
                <div className="p-3.5 rounded-2xl bg-white/80 border border-emerald-950/12 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-black text-[#104B40]">
                    <span>نتيجة اختبار الحفظ: {evaluationResult.score}%</span>
                    <span>
                      {evaluationResult.status === 'perfect'
                        ? '✓ إتقان ممتاز'
                        : 'راجع المواضع ثم أعد الفحص'}
                    </span>
                  </div>
                  <p className="text-[#4B5B58]">{evaluationResult.mistakeSummary}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Dashboard */}
        {activeTab === 'dashboard' && (
          <SheikhProgressDashboard
            metrics={dashboardMetrics}
            totalRepetitions={persistedState.repetitionCount}
            selectedSurahNumber={selectedSurah}
            onSelectSurahToPractice={(surahNum) => {
              const found = QURAN_SURAHS_DATA.find((s) => s.number === surahNum);
              stopAllAudio();
              resetUnitFeedback();
              setUnitType('ayah');
              setSelectedSurah(surahNum);
              setSelectedAyah(1);
              setRangeStart(1);
              setRangeEnd(found?.numberOfAyahs || 7);
              setActiveTab('talqeen');
            }}
          />
        )}

        {/* Settings & Tajweed Guide */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            {/* Compact Smart Sheikh Server Connection Panel */}
            <div className="moazen-widget rounded-2xl p-4 border shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-950/10">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#C5A059] shrink-0" />
                  <h3 className="text-xs sm:text-sm font-black text-[#104B40] truncate">
                    حالة واتصال خادم الشيخ الذكي
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ${
                    checkingServer
                      ? 'bg-sky-100 text-sky-900'
                      : serverHealth?.reachable && serverHealth.configured
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {checkingServer
                    ? 'جاري الفحص...'
                    : serverHealth?.reachable && serverHealth.configured
                    ? 'متصل وجاهز ✓'
                    : serverHealth?.reason === 'unconfigured_apk'
                    ? 'غير مضبوط'
                    : 'غير متصل'}
                </span>
              </div>

              {serverHealth && (
                <p className="text-[11px] font-bold text-[#4B5B58] leading-relaxed">
                  {serverHealth.message}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  dir="ltr"
                  aria-label="رابط خادم الشيخ الذكي"
                  value={serverBaseInput}
                  onChange={(e) => setServerBaseInput(e.target.value)}
                  placeholder="https://your-server.example.com (اختياري على الويب)"
                  className="flex-1 min-w-[180px] bg-white/85 border border-emerald-950/15 rounded-xl px-3 py-2 text-xs text-[#172A28] focus:outline-none focus:border-[#C5A059]"
                />
                <button
                  type="button"
                  onClick={handleSaveServerBase}
                  disabled={checkingServer}
                  className="px-3.5 py-2 rounded-xl bg-[#104B40] hover:bg-[#0c3a31] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  حفظ وفحص الاتصال
                </button>
              </div>
            </div>

            <SheikhVoiceSettingsPanel
              micSensitivity={micSensitivity}
              noiseGateLevel={noiseGateLevel}
              analysisSpeed={analysisSpeed}
              hapticFeedbackEnabled={hapticFeedbackEnabled}
              quickCorrectionPopupEnabled={quickCorrectionPopupEnabled}
              autoAdvanceOnMastery={autoAdvanceOnMastery}
              autoRepeatFailedAyah={autoRepeatFailedAyah}
              onChangeSensitivity={setMicSensitivity}
              onChangeNoiseGate={setNoiseGateLevel}
              onChangeAnalysisSpeed={setAnalysisSpeed}
              onToggleHaptic={() => setHapticFeedbackEnabled((prev) => !prev)}
              onToggleQuickPopup={() => setQuickCorrectionPopupEnabled((prev) => !prev)}
              onToggleAutoAdvance={() => setAutoAdvanceOnMastery((prev) => !prev)}
              onToggleAutoRepeatFailed={() => setAutoRepeatFailedAyah((prev) => !prev)}
              onStopBackgroundAudio={stopAllAudio}
            />

            {(weakErrorsSorted.length > 0 || masteredKeys.length > 0) && (
              <div className="moazen-widget rounded-2xl p-4 border shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-emerald-950/10">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#104B40]" />
                    <h3 className="text-xs sm:text-sm font-black text-[#104B40]">
                      المراجعة المتباعدة وسجل الأخطاء المتكررة ({masteredKeys.length} آية متقنة)
                    </h3>
                  </div>
                </div>

                {weakErrorsSorted.length > 0 && (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {weakErrorsSorted.slice(0, 6).map((item) => (
                      <div
                        key={item.key}
                        onClick={() => {
                          setUnitType('ayah');
                          setSelectedSurah(item.surahNumber);
                          setSelectedAyah(item.ayahNumber);
                          setActiveTab('recitation');
                        }}
                        className="p-2.5 bg-rose-50/85 hover:bg-rose-100/80 rounded-xl border border-rose-200 flex items-center justify-between cursor-pointer text-xs"
                      >
                        <div>
                          <span className="font-black text-[#172A28] block">
                            {item.surahName} · الآية {item.ayahNumber}
                          </span>
                          <span className="text-[11px] text-rose-800 block">
                            تثبيت: {item.weakWords.join(' ، ')}
                          </span>
                        </div>
                        <span className="text-[10px] bg-rose-600 text-white px-2.5 py-1 rounded-lg font-black">
                          مراجعة الآن
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {masteredKeys.length > 0 && (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {Object.entries(persistedState.masteredAyahs)
                      .slice(0, 8)
                      .map(([key, item]) => (
                        <div
                          key={key}
                          onClick={() => {
                            setUnitType('ayah');
                            setSelectedSurah(item.surahNumber);
                            setSelectedAyah(item.ayahNumber);
                            setActiveTab('recitation');
                          }}
                          className="p-2.5 bg-white/75 hover:bg-white rounded-xl border border-emerald-950/10 flex items-center justify-between cursor-pointer text-xs"
                        >
                          <span className="font-bold text-[#172A28]">
                            {item.surahName} · الآية {item.ayahNumber}
                          </span>
                          <span className="text-[10px] text-[#104B40] font-bold">
                            مراجعة: {item.nextReviewDate}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            <div className="moazen-widget rounded-2xl p-4 border shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-emerald-950/10">
                <Layers className="w-4 h-4 text-[#C5A059]" />
                <h3 className="text-xs sm:text-sm font-black text-[#104B40]">
                  دليل أحكام التجويد ومخارج الحروف المبسّط
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 bg-white/75 border border-emerald-950/10 rounded-xl space-y-1">
                  <span className="font-black text-[#104B40] block">النون الساكنة والتنوين</span>
                  <p className="text-[11px] text-[#4B5B58] leading-relaxed">
                    الإظهار (حروف الحلق)، الإدغام (يرملون)، الإقلاب (الباء)، والإخفاء بغنة حركتين.
                  </p>
                </div>
                <div className="p-3 bg-white/75 border border-emerald-950/10 rounded-xl space-y-1">
                  <span className="font-black text-[#104B40] block">حروف القلقلة (قطب جد)</span>
                  <p className="text-[11px] text-[#4B5B58] leading-relaxed">
                    اهتزاز الحرف الساكن أو الموقوف عليه: كبرى للمشدد، وسطى للساكن الموقوف، وصغرى وسط الكلمة.
                  </p>
                </div>
                <div className="p-3 bg-white/75 border border-emerald-950/10 rounded-xl space-y-1">
                  <span className="font-black text-[#104B40] block">أحكام المدود</span>
                  <p className="text-[11px] text-[#4B5B58] leading-relaxed">
                    الطبيعي حركتان، والفرعي بسبب الهمز أو السكون من 4 إلى 6 حركات.
                  </p>
                </div>
                <div className="p-3 bg-white/75 border border-emerald-950/10 rounded-xl space-y-1">
                  <span className="font-black text-[#104B40] block">مخارج الحروف الخمسة</span>
                  <p className="text-[11px] text-[#4B5B58] leading-relaxed">
                    الجوف، الحلق، اللسان، الشفتان، والخيشوم للغنة.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Stats */}
        <div className="moazen-widget rounded-2xl p-3 border shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#4B5B58]">
          <div className="flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#C5A059]" />
            <span>المتقنة:</span>
            <span className="text-[#104B40] font-black">{masteredKeys.length} آية</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-600" />
            <span>المحاولات:</span>
            <span className="text-[#104B40] font-black">{persistedState.repetitionCount}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CircleCheck className="w-4 h-4 text-emerald-700" />
            <span>إتقان الجلسة:</span>
            <span className="text-[#104B40] font-black">{sessionMasteryPercent}%</span>
          </div>
        </div>
      </div>

      {/* Session Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-70 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="moazen-widget w-full max-w-md rounded-3xl p-5 shadow-2xl border border-[#C5A059]/40 space-y-4 text-right">
            <div className="flex items-center justify-between border-b border-emerald-950/10 pb-3">
              <div className="flex items-center gap-2">
                <FileChartColumn className="w-5 h-5 text-[#104B40]" />
                <h3 className="text-base font-black text-[#104B40]">تقرير جلسة الحفظ والتسميع</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1.5 rounded-full hover:bg-black/5 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const report = buildSessionReport();
              return (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="p-3 rounded-2xl bg-white/75 border border-emerald-950/12">
                      <span className="text-[#5C6D6A] block">نسبة الإتقان</span>
                      <strong className="text-xl font-black text-[#104B40]">
                        {report.masteryPercent}%
                      </strong>
                    </div>
                    <div className="p-3 rounded-2xl bg-white/75 border border-emerald-950/12">
                      <span className="text-[#5C6D6A] block">الوقت المستغرق</span>
                      <strong className="text-xl font-black text-[#104B40]">
                        {report.durationSeconds} ثانية
                      </strong>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-800 block">الكلمات الصحيحة</span>
                      <strong className="text-xl font-black text-emerald-700">
                        {report.correctWordsCount}
                      </strong>
                    </div>
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                      <span className="text-rose-800 block">الأخطاء المرصودة</span>
                      <strong className="text-xl font-black text-rose-700">
                        {report.errorWordsCount}
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-white/75 border border-emerald-950/12 space-y-1">
                    <span className="font-black text-[#104B40] block">
                      المواضع المُسمَّعة في الجلسة ({report.ayahsReviewed.length}):
                    </span>
                    <p className="text-[#4B5B58]">
                      {report.ayahsReviewed.length > 0
                        ? report.ayahsReviewed.map((n) => `موضع ${n}`).join(' ، ')
                        : 'لم تُسمّع مواضع بعد في هذه الجلسة.'}
                    </p>
                  </div>

                  {report.forgottenWords.length > 0 && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                      <span className="font-black text-rose-900 block">
                        كلمات تحتاج مراجعة وتكرار:
                      </span>
                      <p className="font-quran text-base text-rose-950">
                        {report.forgottenWords.join(' ، ')}
                      </p>
                    </div>
                  )}

                  {report.ayahsNeedingPractice.length > 0 && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                      <span className="font-black text-amber-900 block">
                        مواضع يُنصح بإعادة حفظها:
                      </span>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {report.ayahsNeedingPractice.map((ayahNum) => (
                          <button
                            key={ayahNum}
                            type="button"
                            onClick={() => {
                              navigateToAyah(ayahNum);
                              setActiveTab('recitation');
                              setShowReportModal(false);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px] cursor-pointer"
                          >
                            مراجعة الآية {ayahNum}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => setShowReportModal(false)}
              className="w-full py-3 rounded-2xl bg-[#104B40] text-white font-black text-xs cursor-pointer"
            >
              إغلاق التقرير ومواصلة الحفظ
            </button>
          </div>
        </div>
      )}

      {/* Quick Correction Popup */}
      {quickPopupWords && quickPopupWords.length > 0 && (
        <QuickCorrectionModal
          wrongWords={quickPopupWords}
          surahName={
            unitType === 'page'
              ? `صفحة ${selectedPage} (${pageMeta.surahName})`
              : surahData?.name || `سورة ${selectedSurah}`
          }
          ayahNumber={unitType === 'page' ? selectedPage : selectedAyah}
          score={evaluationResult?.score || 0}
          onSpeakWord={(w) => speakSheikhGuidance(w, false)}
          onReRecordDirectly={() => {
            setQuickPopupWords(null);
            startMicRecording();
          }}
          onClose={() => setQuickPopupWords(null)}
        />
      )}
    </div>
  );
};
