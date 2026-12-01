export interface AudioPlaybackClaim {
  id: string;
  category: string;
  priority: number;
  source: string;
  startedAt: number;
}

interface DeferredAudioTask {
  id: string;
  category: string;
  priority: number;
  execute: () => void;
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
    case 'qiyam':
    case 'qiyamFirstThird':
    case 'qiyamLastThird':
      return 3;
    case 'sabah':
    case 'morningAzkar':
    case 'massa':
    case 'eveningAzkar':
    case 'musaharati':
    case 'cannon':
    case 'iftarCannon':
    case 'dua_after':
      return 2;
    case 'salawat':
      return 1;
    default:
      return 0;
  }
}

class AudioPriorityCoordinator {
  private active: AudioPlaybackClaim | null = null;
  private deferredQueue: DeferredAudioTask[] = [];
  private stopCallbacks = new Set<(incomingPriority: number, incomingSource: string) => void>();

  public onPreempt(cb: (incomingPriority: number, incomingSource: string) => void): () => void {
    this.stopCallbacks.add(cb);
    return () => {
      this.stopCallbacks.delete(cb);
    };
  }

  public getActive(): AudioPlaybackClaim | null {
    return this.active ? { ...this.active } : null;
  }

  public getQueueLength(): number {
    return this.deferredQueue.length;
  }

  public requestStart(
    id: string,
    category: string,
    source: string,
    options?: {
      deferIfBlocked?: boolean;
      forceUserAction?: boolean;
      onExecuteDeferred?: () => void;
    }
  ): 'started' | 'queued' | 'blocked_same_or_higher' {
    const incomingPriority = getCategoryPriority(category);
    const current = this.active;

    if (current) {
      if (current.priority >= 5 && incomingPriority >= 5) {
        return 'blocked_same_or_higher';
      }
      if (!(options?.forceUserAction && current.priority < 5) && current.priority >= incomingPriority) {
        if (options?.deferIfBlocked && options?.onExecuteDeferred && incomingPriority >= 1) {
          this.enqueueDeferred({
            id,
            category,
            priority: incomingPriority,
            execute: options.onExecuteDeferred,
          });
          return 'queued';
        }
        return 'blocked_same_or_higher';
      }
      this.stopCallbacks.forEach((cb) => {
        try {
          cb(incomingPriority, source);
        } catch {
          // ignore listener error
        }
      });
    }

    this.active = {
      id,
      category,
      priority: incomingPriority,
      source,
      startedAt: Date.now(),
    };
    return 'started';
  }

  private enqueueDeferred(task: DeferredAudioTask): void {
    this.deferredQueue = this.deferredQueue.filter((item) => item.category !== task.category);
    this.deferredQueue.push(task);
    this.deferredQueue.sort((a, b) => b.priority - a.priority);
  }

  public notifyFinished(id?: string): void {
    if (!this.active) return;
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
