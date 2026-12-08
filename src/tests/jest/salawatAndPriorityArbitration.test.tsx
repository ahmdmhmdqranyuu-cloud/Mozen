import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { CITIES_LIST } from '../../utils/prayerTimes';
import { DEFAULT_REMINDERS_SETTINGS, ComprehensiveRemindersSettings } from '../../types/reminders';
import {
  computeSalawatWindowForDate,
  reminderScheduler,
} from '../../utils/reminderScheduler';
import {
  soundService,
  getAudioLogs,
  clearAudioLogs,
  AudioLogEventType,
} from '../../utils/audioPlayer';
import { audioPriorityCoordinator } from '../../utils/audioPriorityCoordinator';
import { createdAudioInstances } from '../setupJest';
import { SettingsModal } from '../../components/modals/SettingsModal';
import { UserProfile } from '../../types';

describe('Continuous 24h Salawat, Strict 3-Tier Audio Priority Arbitration & AudioLogTracer', () => {
  const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;

  const baseProfile: UserProfile = {
    name: 'مستخدم الاختبار',
    city: cairo,
    calculationMethod: 'egypt',
    asrJuristicMethod: 'standard',
    language: 'ar',
    lastReadSurah: 1,
    lastReadAyah: 1,
    totalTasbihCount: 0,
    bookmarks: [],
    favoriteDuas: [],
    soundEnabled: true,
    azanVoice: 'abdulbasit',
    fajrAzanVoice: 'abdulbasit_fajr',
    iqamaVoice: 'iqama_1',
    iqamaEnabled: true,
    iqamaSoundEnabled: true,
    onboardingCompleted: true,
  };

  beforeEach(() => {
    localStorage.clear();
    createdAudioInstances.length = 0;
    soundService.stopAudio(false);
    audioPriorityCoordinator.resetAll();
    clearAudioLogs();
  });

  test('schedules Salawat continuously across 24 hours without automatic Fajr Iqama stop or pause', () => {
    const win = computeSalawatWindowForDate(
      new Date(2026, 4, 15, 4, 30, 0),
      DEFAULT_REMINDERS_SETTINGS.salawat,
      cairo,
      baseProfile
    );

    expect(win.isAutoAfterFajrIqama).toBe(false);
    expect(win.startTimeStr).toBe('00:00');
    expect(win.endTimeStr).toBe('23:59');

    reminderScheduler.setUserProfile(baseProfile);
    reminderScheduler.setCity(cairo);
    reminderScheduler.updateSettings((prev: ComprehensiveRemindersSettings) => ({
      ...prev,
      salawat: {
        ...DEFAULT_REMINDERS_SETTINGS.salawat,
        enabled: true,
        repeatType: 'repeat',
        repeatInterval: 30,
        repeatUnit: 'minutes',
        startTime: '00:00',
        endTime: '23:59',
      },
    }));

    // Check right after Fajr (04:30 AM) -> Salawat MUST still schedule early morning slots (05:00..09:00) and late night slots (23:30)
    const refMidnight = new Date(2026, 4, 15, 0, 5, 0);
    const slots = reminderScheduler.calculateUpcomingSlots(refMidnight);
    const todaySalawat = slots.filter(
      (s) =>
        s.section === 'salawat' &&
        s.triggerTime.getFullYear() === 2026 &&
        s.triggerTime.getMonth() === 4 &&
        s.triggerTime.getDate() === 15
    );
    expect(todaySalawat.length).toBeGreaterThanOrEqual(45);
    expect(todaySalawat.some((s) => s.triggerTime.getHours() === 4)).toBe(true);
    expect(todaySalawat.some((s) => s.triggerTime.getHours() === 5)).toBe(true);
    expect(todaySalawat.some((s) => s.triggerTime.getHours() === 23)).toBe(true);
  });

  test('enforces strict 3-tier arbitration: Adhan/Iqama > Azkar > Salawat with pause/interrupt & resume', () => {
    // 1. Start Priority 3: Salawat
    expect(soundService.playSalawat('salawat_1', undefined, 80)).toBe(true);
    const salawatAudio1 = createdAudioInstances[createdAudioInstances.length - 1];
    expect(audioPriorityCoordinator.getActive()?.category).toBe('salawat');
    expect(soundService.isPlaying('salawat')).toBe(true);

    // 2. Incoming Priority 2: Azkar Sabah interrupts Salawat & queues Salawat resume
    expect(soundService.playAzkarSabah('azkar_sabah_1', undefined, 100)).toBe(true);
    const azkarAudio = createdAudioInstances[createdAudioInstances.length - 1];
    expect(salawatAudio1.pause).toHaveBeenCalled();
    expect(audioPriorityCoordinator.getActive()?.category).toBe('sabah');
    expect(audioPriorityCoordinator.getQueueLength()).toBe(1);

    // 3. Incoming Priority 1: Adhan immediately interrupts Azkar & saves Azkar resume (higher priority ahead of Salawat)
    expect(soundService.playAzan('abdulbasit', false, undefined, undefined, 100)).toBe(true);
    const azanAudio = createdAudioInstances[createdAudioInstances.length - 1];
    expect(azkarAudio.pause).toHaveBeenCalled();
    expect(audioPriorityCoordinator.getActive()?.category).toBe('azan');
    expect(audioPriorityCoordinator.getQueueLength()).toBe(2);

    // 4. Lower-priority Salawat triggered during Adhan CANNOT interrupt Adhan
    const duringAzanResult = soundService.playSalawat('salawat_2', undefined, 85);
    expect(duringAzanResult).toBe(true); // queued safely, never interrupts Adhan
    expect(audioPriorityCoordinator.getActive()?.category).toBe('azan');
    expect(azanAudio.pause).not.toHaveBeenCalled();

    // 5. Adhan finishes -> resumes Priority 2 (Azkar) automatically!
    azanAudio.triggerEnded();
    expect(audioPriorityCoordinator.getActive()?.category).toBe('sabah');
    const resumedAzkarAudio = createdAudioInstances[createdAudioInstances.length - 1];
    expect(resumedAzkarAudio.src).toContain('azkar_sabah');

    // 6. Azkar finishes -> resumes/drains Priority 3 (Salawat) automatically!
    resumedAzkarAudio.triggerEnded();
    expect(audioPriorityCoordinator.getActive()?.category).toBe('salawat');
    // And Salawat setting remains enabled 24 hours
    expect(reminderScheduler.getSettings().salawat.enabled).toBe(true);

    // 7. Sunset Tasbih (p=3) preempts Friday Kahf (p=2) & Salawat (p=1), and Iqama (p=4) preempts Sunset
    soundService.stopAudio(false);
    audioPriorityCoordinator.resetAll();
    expect(soundService.playFridayKahf('kahf_1_3_friday', undefined, undefined, 90)).toBe(true);
    expect(audioPriorityCoordinator.getActive()?.category).toBe('friday_kahf');
    expect(soundService.playSunsetAlert('sunrise_sunset_tasbih', undefined, undefined, 85)).toBe(true);
    expect(audioPriorityCoordinator.getActive()?.category).toBe('sunset');
    expect(soundService.playIqama('iqama_auto_default', undefined, undefined, 85)).toBe(true);
    expect(audioPriorityCoordinator.getActive()?.category).toBe('iqama');
    expect(createdAudioInstances[createdAudioInstances.length - 1].src).toContain('iqama_auto_default');
  });

  test('records all 13 structured AudioLogTracer events and exposes filter/copy/clear only in unlocked dev UI', async () => {
    // Play Salawat -> switch to Azan -> simulate load failure -> stop
    soundService.playSalawat('salawat_1', undefined, 80);
    const sAudio = createdAudioInstances[createdAudioInstances.length - 1];
    soundService.playAzan('abdulbasit', false);
    const azAudio = createdAudioInstances[createdAudioInstances.length - 1];
    // Trigger blocked Salawat while Azan plays (logs PRIORITY_DENIED + RESCHEDULED)
    soundService.playSalawat('salawat_3', undefined, 80);
    // Simulate Azan playback completion -> triggers RESUMED & RESOURCE_RELEASED
    azAudio.triggerEnded();
    // Simulate a load error on another track (logs AUDIO_LOAD_FAILED)
    soundService.playTrack('/audio/missing_bad_file.mp3', 'bad_track', 'dua_after');
    const badAudio = createdAudioInstances[createdAudioInstances.length - 1];
    badAudio.triggerError('404 Not Found');
    soundService.stopAudio(true);
    sAudio.pause();

    const logs = getAudioLogs();
    expect(logs.length).toBeGreaterThan(0);

    const requiredEvents: AudioLogEventType[] = [
      'AUDIO_LOAD_REQUESTED',
      'AUDIO_LOAD_SUCCESS',
      'AUDIO_LOAD_FAILED',
      'AUDIO_PLAY',
      'AUDIO_STOP',
      'AUDIO_SWITCH',
      'AUDIO_OVERLAP_DETECTED',
      'AUDIO_PRIORITY_GRANTED',
      'AUDIO_PRIORITY_DENIED',
      'AUDIO_INTERRUPTED',
      'AUDIO_RESUMED',
      'AUDIO_RESCHEDULED',
      'AUDIO_RESOURCE_RELEASED',
    ];
    const observedEvents = new Set(logs.map((l) => l.event));
    requiredEvents.forEach((ev) => {
      expect(observedEvents.has(ev)).toBe(true);
    });

    // Check mandatory fields on every log entry
    logs.forEach((entry) => {
      expect(typeof entry.timestamp).toBe('number');
      expect(typeof entry.audioId).toBe('string');
      expect(typeof entry.category).toBe('string');
      expect(typeof entry.priorityLevel).toBe('number');
      expect(typeof entry.playbackState).toBe('string');
      expect(typeof entry.operationId).toBe('string');
      expect(entry.errorDetails === null || typeof entry.errorDetails === 'string').toBe(true);
    });

    // Verify Developer Diagnostic UI is hidden from ordinary users until 7 taps on version badge
    localStorage.setItem('azan_user_profile', JSON.stringify(baseProfile));
    render(
      <SettingsModal
        isOpen={true}
        onClose={jest.fn()}
        user={baseProfile}
        onUpdateCity={jest.fn()}
        onUpdateCalculationMethod={jest.fn()}
        onUpdateAzanVoice={jest.fn()}
      />
    );

    fireEvent.click(screen.getByText(/حول التطبيق/i));
    expect(screen.queryByTestId('open-dev-audio-diagnostic-btn')).not.toBeInTheDocument();

    const versionTrigger = screen.getByTestId('about-version-trigger');
    for (let i = 0; i < 7; i++) {
      fireEvent.click(versionTrigger);
    }

    const openDevBtn = screen.getByTestId('open-dev-audio-diagnostic-btn');
    fireEvent.click(openDevBtn);
    expect(screen.getByTestId('audio-diagnostic-modal')).toBeInTheDocument();

    // Filter by AUDIO_LOAD_FAILED
    fireEvent.change(screen.getByLabelText('تصفية حسب نوع الحدث'), {
      target: { value: 'AUDIO_LOAD_FAILED' },
    });
    expect(screen.getAllByText('AUDIO_LOAD_FAILED').length).toBeGreaterThanOrEqual(1);

    // Copy & Clear buttons
    await act(async () => {
      fireEvent.click(screen.getByText(/نسخ السجل/i));
    });
    expect(screen.getByText(/تم النسخ/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/مسح السجل/i));
    expect(getAudioLogs().length).toBe(0);
  });
});
