import {
  RECITERS_LIST,
  SURAH_LIST,
  ReciterInfo,
  SurahAudioInfo,
  buildRecitationCandidateUrls,
} from '../data/recitersData';
import { recitationDownloadManager } from './recitationDownloadManager';
import { audioPriorityCoordinator } from './audioPriorityCoordinator';
import { userStatsTracker } from './userStatsTracker';

export interface RecitationPlayerState {
  currentSurah: SurahAudioInfo | null;
  currentReciter: ReciterInfo;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  playbackSpeed: number;
  isExpanded: boolean;
  errorMessage: string | null;
}

class RecitationPlayerService {
  private audio: HTMLAudioElement | null = null;
  private candidateUrls: string[] = [];
  private candidateIndex: number = 0;
  private listeners = new Set<(state: RecitationPlayerState) => void>();
  private lastTrackedPlaybackTime: number = 0;
  private activeToken: string | null = null;
  private state: RecitationPlayerState = {
    currentSurah: null,
    currentReciter: RECITERS_LIST[0],
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    playbackSpeed: 1,
    isExpanded: false,
    errorMessage: null,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('AUDIO_PLAYBACK_START', (ev: Event) => {
        const customEv = ev as CustomEvent<{ source?: string }>;
        if (
          (customEv.detail?.source === 'soundService' ||
            customEv.detail?.source === 'disk') &&
          this.audio &&
          !this.audio.paused
        ) {
          this.audio.pause();
          this.updateState({ isPlaying: false });
        }
      });
    }

    audioPriorityCoordinator.onPreempt((_tokenId, incomingCategory) => {
      if (incomingCategory !== 'recitation' && this.audio && !this.audio.paused) {
        this.audio.pause();
        this.updateState({ isPlaying: false });
      }
    });
  }

  getState(): RecitationPlayerState {
    return { ...this.state };
  }

  subscribe(listener: (state: RecitationPlayerState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateState(partial: Partial<RecitationPlayerState>): void {
    this.state = { ...this.state, ...partial };
    const snapshot = this.getState();
    this.listeners.forEach((cb) => cb(snapshot));
  }

  setReciter(reciter: ReciterInfo): void {
    const wasPlaying = this.state.isPlaying;
    const currentSurah = this.state.currentSurah;
    this.updateState({ currentReciter: reciter });
    if (currentSurah && wasPlaying) {
      this.playSurah(currentSurah, reciter, true);
    }
  }

  setExpanded(expanded: boolean): void {
    this.updateState({ isExpanded: expanded });
  }

  toggleExpanded(): void {
    this.updateState({ isExpanded: !this.state.isExpanded });
  }

  async playBySurahNumber(surahNumber: number, reciterKey?: string): Promise<void> {
    const surah = SURAH_LIST.find((s) => s.number === surahNumber) || SURAH_LIST[0];
    let reciter = this.state.currentReciter;
    if (reciterKey) {
      const matched = RECITERS_LIST.find(
        (r) => r.id === reciterKey || r.islamicNetworkEdition === reciterKey
      );
      if (matched) reciter = matched;
    }
    await this.playSurah(surah, reciter);
  }

  async playSurah(
    surah: SurahAudioInfo,
    reciter: ReciterInfo = this.state.currentReciter,
    forceRestart: boolean = false
  ): Promise<void> {
    if (
      !forceRestart &&
      this.state.currentSurah?.number === surah.number &&
      this.state.currentReciter.id === reciter.id &&
      this.audio
    ) {
      this.togglePlayPause();
      return;
    }

    const token = `recitation_${surah.number}_${Date.now()}`;
    if (
      audioPriorityCoordinator.requestStart(token, 'recitation', 'recitation', {
        forceUserAction: true,
      }) !== 'started'
    ) {
      return;
    }

    this.cleanupCurrentAudio();
    this.activeToken = token;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('AUDIO_PLAYBACK_START', { detail: { source: 'recitation' } })
      );
    }

    this.updateState({
      currentSurah: surah,
      currentReciter: reciter,
      isLoading: true,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      errorMessage: null,
    });

    const candidates = buildRecitationCandidateUrls(reciter, surah.number);
    const playablePrimary = await recitationDownloadManager.getPlayableUrl(
      reciter.id,
      surah.number,
      candidates[0]
    );
    this.candidateUrls = [playablePrimary, ...candidates.slice(1)];
    this.candidateIndex = 0;
    this.loadAndPlayCurrentCandidate();
  }

  private loadAndPlayCurrentCandidate(): void {
    const surah = this.state.currentSurah;
    const reciter = this.state.currentReciter;
    if (!surah || this.candidateIndex >= this.candidateUrls.length) {
      this.updateState({
        isLoading: false,
        isPlaying: false,
        errorMessage: 'تعذر تحميل التلاوة، يرجى التحقق من الاتصال بالإنترنت',
      });
      return;
    }

    const prefs = this.getSavedQuranSoundPrefs();
    const url = this.candidateUrls[this.candidateIndex];
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = url;
    audio.playbackRate = this.state.playbackSpeed;
    audio.volume = prefs.enabled ? Math.max(0, Math.min(1, prefs.volumePercent / 100)) : 0;

    this.audio = audio;

    audio.onloadedmetadata = () => {
      if (this.audio === audio) {
        this.updateState({
          duration: isFinite(audio.duration) ? audio.duration : 0,
          isLoading: false,
        });
      }
    };

    audio.oncanplay = () => {
      if (this.audio === audio) {
        this.updateState({ isLoading: false });
      }
    };

    audio.ontimeupdate = () => {
      if (this.audio !== audio) return;
      const nowTime = audio.currentTime;
      const delta = nowTime - this.lastTrackedPlaybackTime;
      if (delta >= 1 && delta <= 10) {
        this.lastTrackedPlaybackTime = nowTime;
        userStatsTracker.recordRecitationListeningSeconds(Math.floor(delta));
      } else if (delta < 0 || delta > 10) {
        this.lastTrackedPlaybackTime = nowTime;
      }
      this.updateState({
        currentTime: nowTime,
        duration: isFinite(audio.duration) ? audio.duration : this.state.duration,
      });
    };

    audio.onplay = () => {
      if (this.audio === audio) {
        this.lastTrackedPlaybackTime = audio.currentTime || 0;
        userStatsTracker.recordRecitationStarted(reciter.id, surah.number);
        this.updateState({ isPlaying: true, isLoading: false, errorMessage: null });
        this.setupMediaSession(surah, reciter);
      }
    };

    audio.onpause = () => {
      if (this.audio === audio && !audio.ended) {
        this.updateState({ isPlaying: false });
      }
    };

    audio.onended = () => {
      if (this.audio !== audio) return;
      this.updateState({ isPlaying: false, currentTime: 0 });
      const tok = this.activeToken;
      this.activeToken = null;
      if (tok) audioPriorityCoordinator.notifyFinished(tok);
      this.playNextSurah();
    };

    audio.onerror = () => {
      if (this.audio === audio) {
        this.candidateIndex += 1;
        if (this.candidateIndex < this.candidateUrls.length) {
          this.loadAndPlayCurrentCandidate();
        } else {
          const tok = this.activeToken;
          this.activeToken = null;
          if (tok) audioPriorityCoordinator.notifyFinished(tok);
          this.updateState({
            isLoading: false,
            isPlaying: false,
            errorMessage: 'تعذر تشغيل الملف الصوتي من الخادم حالياً',
          });
        }
      }
    };

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (this.audio === audio) {
            this.updateState({ isPlaying: true, isLoading: false, errorMessage: null });
          }
        })
        .catch(() => {
          if (this.audio === audio) {
            if (audio.error && this.candidateIndex + 1 < this.candidateUrls.length) {
              this.candidateIndex += 1;
              this.loadAndPlayCurrentCandidate();
            } else {
              this.updateState({ isPlaying: false, isLoading: false });
            }
          }
        });
    }
  }

  togglePlayPause(): void {
    if (!this.audio) {
      if (this.state.currentSurah) {
        this.playSurah(this.state.currentSurah, this.state.currentReciter, true);
      }
      return;
    }

    if (this.state.isPlaying && !this.audio.paused) {
      this.audio.pause();
      this.updateState({ isPlaying: false });
      const tok = this.activeToken;
      this.activeToken = null;
      if (tok) audioPriorityCoordinator.notifyFinished(tok);
    } else {
      const token = `recitation_resume_${Date.now()}`;
      if (
        audioPriorityCoordinator.requestStart(token, 'recitation', 'recitation', {
          forceUserAction: true,
        }) !== 'started'
      ) {
        return;
      }
      this.activeToken = token;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('AUDIO_PLAYBACK_START', { detail: { source: 'recitation' } })
        );
      }
      this.audio
        .play()
        .then(() => this.updateState({ isPlaying: true, errorMessage: null }))
        .catch(() => {
          if (this.state.currentSurah) {
            this.playSurah(this.state.currentSurah, this.state.currentReciter, true);
          }
        });
    }
  }

  playNextSurah(): void {
    const currentNum = this.state.currentSurah?.number || 1;
    const nextNum = currentNum < 114 ? currentNum + 1 : 1;
    const nextSurah = SURAH_LIST.find((s) => s.number === nextNum) || SURAH_LIST[0];
    this.playSurah(nextSurah, this.state.currentReciter, true);
  }

  playPreviousSurah(): void {
    const currentNum = this.state.currentSurah?.number || 1;
    if (this.audio && this.audio.currentTime > 5) {
      this.seekTo(0);
      return;
    }
    const prevNum = currentNum > 1 ? currentNum - 1 : 114;
    const prevSurah = SURAH_LIST.find((s) => s.number === prevNum) || SURAH_LIST[0];
    this.playSurah(prevSurah, this.state.currentReciter, true);
  }

  seekTo(seconds: number): void {
    if (!this.audio) return;
    const target = Math.max(0, Math.min(seconds, this.state.duration || seconds));
    this.audio.currentTime = target;
    this.updateState({ currentTime: target });
  }

  cycleSpeed(): void {
    const speeds = [1, 1.25, 1.5, 0.85];
    const nextSpeed = speeds[(speeds.indexOf(this.state.playbackSpeed) + 1) % speeds.length];
    if (this.audio) {
      this.audio.playbackRate = nextSpeed;
    }
    this.updateState({ playbackSpeed: nextSpeed });
  }

  stopAndClose(): void {
    this.cleanupCurrentAudio();
    const tok = this.activeToken;
    this.activeToken = null;
    if (tok) audioPriorityCoordinator.notifyFinished(tok);
    this.updateState({
      currentSurah: null,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      isExpanded: false,
      errorMessage: null,
    });
  }

  private cleanupCurrentAudio(): void {
    if (this.audio) {
      try {
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.ontimeupdate = null;
        this.audio.onplay = null;
        this.audio.onpause = null;
        this.audio.pause();
        this.audio.src = '';
      } catch {
        // ignore cleanup errors
      }
      this.audio = null;
    }
  }

  private getSavedQuranSoundPrefs(): { enabled: boolean; volumePercent: number } {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('azan_user_profile');
        if (raw) {
          const parsed = JSON.parse(raw);
          const masterEnabled = parsed?.soundEnabled !== false;
          const quranCfg = parsed?.appSounds?.quran;
          return {
            enabled: masterEnabled && quranCfg?.enabled !== false,
            volumePercent: Math.max(0, Math.min(100, Number(quranCfg?.volumePercent ?? 100))),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { enabled: true, volumePercent: 100 };
  }

  private setupMediaSession(surah: SurahAudioInfo, reciter: ReciterInfo): void {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `سورة ${surah.name}`,
          artist: reciter.name,
          album: 'رفيق المسلم - التلاوات القرآنية',
          artwork: [{ src: reciter.photoUrl, sizes: '256x256', type: 'image/jpeg' }],
        });
        navigator.mediaSession.setActionHandler('play', () => this.togglePlayPause());
        navigator.mediaSession.setActionHandler('pause', () => this.togglePlayPause());
        navigator.mediaSession.setActionHandler('nexttrack', () => this.playNextSurah());
        navigator.mediaSession.setActionHandler('previoustrack', () => this.playPreviousSurah());
        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (typeof details.seekTime === 'number') {
            this.seekTo(details.seekTime);
          }
        });
      } catch {
        // ignore mediaSession errors
      }
    }
  }
}

export const recitationPlayerService = new RecitationPlayerService();
