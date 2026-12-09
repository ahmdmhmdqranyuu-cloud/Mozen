export interface AudioPlaybackClaim {
  id: string;
  category: string;
  priority: number;
  source: string;
  startedAt: number;
  onResumeAfterInterrupt?: () => void;
  wasResumedOnce?: boolean;
}

interface DeferredAudioTask {
  id: string;
  category: string;
  priority: number;
  isResumed?: boolean;
  execute: () => void;
}

export type AudioArbitrationTraceType =
  | 'PRIORITY_GRANTED'
  | 'PRIORITY_DENIED'
  | 'OVERLAP_DETECTED'
  | 'INTERRUPTED'
  | 'RESUMED'
  | 'RESCHEDULED';

export interface AudioArbitrationTrace {
  type: AudioArbitrationTraceType;
  audioId: string;
  category: string;
  priorityLevel: number;
  detail: string;
}

export function getCategoryPriority(category: string): number {
  switch (category) {
    case 'azan':
    case 'prayer_azan':
      return 5;
    case 'iqama':
      return 4;
    case 'pre_prayer':
    case 'prePrayerAlert':
    case 'duha':
    case 'duha_prayer':
    case 'sunrise':
    case 'sunrise_alert':
    case 'sunset':
    case 'sunset_alert':
    case 'qiyam':
    case 'qiyamFirstThird':
    case 'qiyamMidnight':
    case 'qiyamLastThird':
    case 'qiyamCustom':
      return 3;
    case 'sabah':
    case 'morningAzkar':
    case 'massa':
    case 'eveningAzkar':
    case 'friday_kahf':
    case 'fridayKahf':
    case 'friday_grooming':
    case 'fridayGrooming':
    case 'friday_kahf_read':
    case 'fridayKahfRead':
    case 'surah_mulk':
    case 'surahMulk':
    case 'musaharati':
    case 'cannon':
    case 'iftar':
    case 'iftarCannon':
    case 'dua_after':
    case 'ruqyah':
    case 'recitation':
    case 'azan_preview':
    case 'nasheed':
      return 2;
    case 'salawat':
      return 1;
    default:
      return 0;
  }
}

export function getPriorityTierLabel(priority: number): string {
  if (priority >= 4) return 'Priority 1 (Adhan / Iqama)';
  if (priority >= 2) return 'Priority 2 (Azkar / Reminders)';
  if (priority >= 1) return 'Priority 3 (Salawat)';
  return 'Background / General';
}

class AudioPriorityCoordinator {
  private active: AudioPlaybackClaim | null = null;
  private deferredQueue: DeferredAudioTask[] = [];
  private stopCallbacks = new Set<(incomingPriority: number, incomingSource: string) => void>();
  private arbitrationListeners = new Set<(trace: AudioArbitrationTrace) => void>();

  public onPreempt(cb: (incomingPriority: number, incomingSource: string) => void): () => void {
    this.stopCallbacks.add(cb);
    return () => {
      this.stopCallbacks.delete(cb);
    };
  }

  public onArbitrationTrace(cb: (trace: AudioArbitrationTrace) => void): () => void {
    this.arbitrationListeners.add(cb);
    return () => {
      this.arbitrationListeners.delete(cb);
    };
  }

  private emitTrace(trace: AudioArbitrationTrace): void {
    this.arbitrationListeners.forEach((listener) => {
      try {
        listener(trace);
      } catch {
        // ignore listener error
      }
    });
  }

  public getActive(): AudioPlaybackClaim | null {
    return this.active ? { ...this.active } : null;
  }

  public getQueueLength(): number {
    return this.deferredQueue.length;
  }

  public getDeferredSnapshot(): Array<{ id: string; category: string; priority: number; isResumed: boolean }> {
    return this.deferredQueue.map((item) => ({
      id: item.id,
      category: item.category,
      priority: item.priority,
      isResumed: Boolean(item.isResumed),
    }));
  }

  public requestStart(
    id: string,
    category: string,
    source: string,
    options?: {
      deferIfBlocked?: boolean;
      forceUserAction?: boolean;
      onExecuteDeferred?: () => void;
      onResumeAfterInterrupt?: () => void;
      isResumed?: boolean;
    }
  ): 'started' | 'queued' | 'blocked_same_or_higher' {
    const incomingPriority = getCategoryPriority(category);
    const current = this.active;

    if (current) {
      if (current.priority >= 5 && incomingPriority >= 5 && current.id !== id) {
        if (options?.forceUserAction && incomingPriority >= current.priority) {
          this.stopCallbacks.forEach((cb) => {
            try {
              cb(incomingPriority, source);
            } catch {
              // ignore
            }
          });
        } else {
          this.emitTrace({
            type: 'PRIORITY_DENIED',
            audioId: id,
            category,
            priorityLevel: incomingPriority,
            detail: `Blocked while active Priority-1 Azan (${current.id}) is playing`,
          });
          return 'blocked_same_or_higher';
        }
      } else if (!(options?.forceUserAction && current.priority < 5) && current.priority >= incomingPriority) {
        this.emitTrace({
          type: 'PRIORITY_DENIED',
          audioId: id,
          category,
          priorityLevel: incomingPriority,
          detail: `Blocked by ${current.category}(p=${current.priority}) >= ${category}(p=${incomingPriority})`,
        });
        if (options?.deferIfBlocked && options?.onExecuteDeferred && incomingPriority >= 1) {
          this.enqueueDeferred({
            id,
            category,
            priority: incomingPriority,
            isResumed: false,
            execute: options.onExecuteDeferred,
          });
          this.emitTrace({
            type: 'RESCHEDULED',
            audioId: id,
            category,
            priorityLevel: incomingPriority,
            detail: `Deferred ${category} cleanly until higher-priority audio finishes (queueSize=${this.deferredQueue.length})`,
          });
          return 'queued';
        }
        return 'blocked_same_or_higher';
      } else {
        // Strict Preemption: Higher priority interrupts lower priority (e.g., Azan/Iqama > Azkar > Salawat)
        this.emitTrace({
          type: 'OVERLAP_DETECTED',
          audioId: id,
          category,
          priorityLevel: incomingPriority,
          detail: `Incoming ${category}(p=${incomingPriority}) preempts active ${current.category}(p=${current.priority})`,
        });

        if (current.onResumeAfterInterrupt && !current.wasResumedOnce) {
          const resumeCallback = current.onResumeAfterInterrupt;
          this.enqueueDeferred({
            id: `${current.id}_resumed`,
            category: current.category,
            priority: current.priority,
            isResumed: true,
            execute: resumeCallback,
          });
          this.emitTrace({
            type: 'RESCHEDULED',
            audioId: current.id,
            category: current.category,
            priorityLevel: current.priority,
            detail: `Saved interrupted ${current.category} for auto-resume after ${category} finishes`,
          });
        }

        this.emitTrace({
          type: 'INTERRUPTED',
          audioId: current.id,
          category: current.category,
          priorityLevel: current.priority,
          detail: `Interrupted cleanly by higher priority ${category}(p=${incomingPriority})`,
        });

        this.stopCallbacks.forEach((cb) => {
          try {
            cb(incomingPriority, source);
          } catch {
            // ignore listener error
          }
        });
      }
    }

    this.active = {
      id,
      category,
      priority: incomingPriority,
      source,
      startedAt: Date.now(),
      onResumeAfterInterrupt: options?.onResumeAfterInterrupt,
      wasResumedOnce: Boolean(options?.isResumed),
    };

    this.emitTrace({
      type: options?.isResumed ? 'RESUMED' : 'PRIORITY_GRANTED',
      audioId: id,
      category,
      priorityLevel: incomingPriority,
      detail: `${getPriorityTierLabel(incomingPriority)} granted`,
    });

    return 'started';
  }

  private enqueueDeferred(task: DeferredAudioTask): void {
    this.deferredQueue = this.deferredQueue.filter((item) => item.category !== task.category);
    this.deferredQueue.push(task);
    this.deferredQueue.sort((a, b) => b.priority - a.priority);
  }

  public notifyFinished(id?: string): void {
    if (!this.active) {
      this.flushNextDeferred();
      return;
    }
    if (id && this.active.id !== id) return;
    this.active = null;
    this.flushNextDeferred();
  }

  public clearActive(clearQueue: boolean = false): void {
    if (clearQueue) {
      this.deferredQueue = [];
    }
    this.active = null;
  }

  public resetAll(): void {
    this.active = null;
    this.deferredQueue = [];
  }

  private flushNextDeferred(): void {
    if (this.active || this.deferredQueue.length === 0) return;
    const next = this.deferredQueue.shift();
    if (next) {
      try {
        next.execute();
      } catch {
        this.flushNextDeferred();
      }
    }
  }
}

export const audioPriorityCoordinator = new AudioPriorityCoordinator();
