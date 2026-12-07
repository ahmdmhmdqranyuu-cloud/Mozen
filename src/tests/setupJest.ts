import '@testing-library/jest-dom';

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

if (typeof navigator !== 'undefined' && !navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: jest.fn().mockResolvedValue(undefined),
      readText: jest.fn().mockResolvedValue(''),
    },
  });
}

export interface MockAudioInstance {
  src: string;
  volume: number;
  loop: boolean;
  preload: string;
  paused: boolean;
  ended: boolean;
  currentTime: number;
  duration: number;
  play: jest.Mock<Promise<void>, []>;
  pause: jest.Mock<void, []>;
  load: jest.Mock<void, []>;
  onended: ((this: GlobalEventHandlers, ev: Event) => unknown) | null;
  onerror: ((ev: Event | string) => unknown) | null;
  onloadeddata: ((ev: Event) => unknown) | null;
  onloadedmetadata: ((ev: Event) => unknown) | null;
  triggerEnded: () => void;
  triggerLoaded: () => void;
  triggerError: (errMsg?: string) => void;
}

export const createdAudioInstances: MockAudioInstance[] = [];

class FakeAudio implements MockAudioInstance {
  public src: string;
  public volume = 1;
  public loop = false;
  public preload = 'auto';
  public paused = true;
  public ended = false;
  public currentTime = 0;
  public duration = 120;
  public onended: ((this: GlobalEventHandlers, ev: Event) => unknown) | null = null;
  public onerror: ((ev: Event | string) => unknown) | null = null;
  public onloadeddata: ((ev: Event) => unknown) | null = null;
  public onloadedmetadata: ((ev: Event) => unknown) | null = null;

  public play = jest.fn(async () => {
    this.paused = false;
    this.ended = false;
    if (this.onloadeddata) {
      this.onloadeddata(new Event('loadeddata'));
    }
  });

  public pause = jest.fn(() => {
    this.paused = true;
  });

  public load = jest.fn(() => {});

  constructor(src: string = '') {
    this.src = src;
    createdAudioInstances.push(this);
  }

  public triggerLoaded() {
    if (this.onloadeddata) {
      this.onloadeddata(new Event('loadeddata'));
    }
  }

  public triggerEnded() {
    this.paused = true;
    this.ended = true;
    if (this.onended) {
      this.onended.call(this as unknown as GlobalEventHandlers, new Event('ended'));
    }
  }

  public triggerError(errMsg: string = 'Simulated decode error') {
    this.paused = true;
    if (this.onerror) {
      this.onerror(errMsg);
    }
  }
}

(globalThis as unknown as { Audio: typeof FakeAudio }).Audio = FakeAudio;
