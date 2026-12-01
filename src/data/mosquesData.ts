export interface IslamicEventItem {
  id: string;
  title: string;
  hijriDate: string;
  gregorianDate: string;
  description: string;
}

export interface MosqueItem {
  id: string;
  name: string;
  distanceKm: number;
  address: string;
  features: string[];
  rating: number;
  hasJumua: boolean;
  hasWomenSection: boolean;
  latitude?: number;
  longitude?: number;
}

export interface QiblaOfflineResult {
  angle: number;
  distanceKm: number;
  compassDirection: string;
  isAccurateOffline: boolean;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface MapCacheStats {
  tileCount: number;
  estimatedSizeBytes: number;
  maxTiles: number;
  isOfflineAvailable: boolean;
}

export const ISLAMIC_EVENTS: IslamicEventItem[] = [
  {
    "id": "mawlid",
    "title": "المولد النبوي الشريف",
    "hijriDate": "12 ربيع الأول",
    "gregorianDate": "4 سبتمبر 2026 م",
    "description": "ذكرى مولد رسول الله وخاتم الأنبياء محمد ﷺ، يوم استبشار ورحمة للعالمين، يستحب فيه الصيام وكثرة الصلاة على النبي وسماع سيرته العطرة."
  },
  {
    "id": "israa",
    "title": "ذكرى الإسراء والمعراج",
    "hijriDate": "27 رجب",
    "gregorianDate": "15 يناير 2027 م",
    "description": "ذكرى المعجزة الكبرى برحلة النبي ﷺ من المسجد الحرام إلى المسجد الأقصى وعروجه إلى السماوات العلى وفرض الصلوات الخمس."
  },
  {
    "id": "nisf-shaban",
    "title": "ليلة النصف من شعبان",
    "hijriDate": "15 شعبان",
    "gregorianDate": "2 فبراير 2027 م",
    "description": "ليلة مباركة تُرفع فيها الأعمال إلى الله تعالى، ويستحب قيام ليلها وصيام نهارها وكثرة الاستغفار والتصالح."
  },
  {
    "id": "ramadan",
    "title": "أول أيام شهر رمضان المبارك",
    "hijriDate": "1 رمضان",
    "gregorianDate": "18 فبراير 2027 م",
    "description": "شهر الصيام والقرآن والبركات، تفتح فيه أبواب الجنان وتغلق أبواب النيران وتصفد الشياطين."
  },
  {
    "id": "laylat-al-qadr",
    "title": "ليلة القدر المباركة",
    "hijriDate": "27 رمضان",
    "gregorianDate": "16 مارس 2027 م",
    "description": "خير من ألف شهر، تنزل فيها الملائكة والروح بإذن ربهم من كل أمر، سلام هي حتى مطلع الفجر."
  },
  {
    "id": "eid-fitr",
    "title": "عيد الفطر المبارك",
    "hijriDate": "1 شوال",
    "gregorianDate": "20 مارس 2027 م",
    "description": "يوم الجائزة والفرحة بإتمام صيام شهر رمضان المبارك، وإخراج زكاة الفطر وصلة الأرحام."
  },
  {
    "id": "arafah",
    "title": "يوم عرفة المبارك",
    "hijriDate": "9 ذو الحجة",
    "gregorianDate": "27 مايو 2027 م",
    "description": "خير أيام الدنيا، وصيامه لغير الحاج يكفر ذنوب سنة ماضية وسنة باقية، وهو ركن الحج الأعظم."
  },
  {
    "id": "eid-adha",
    "title": "عيد الأضحى المبارك",
    "hijriDate": "10 ذو الحجة",
    "gregorianDate": "28 مايو 2027 م",
    "description": "يوم النحر الأكبر، شعيرة ذبح الأضاحي وإطعام الفقراء والمساكين وتكبيرات العيد."
  },
  {
    "id": "hijri-new-year",
    "title": "رأس السنة الهجرية 1448 هـ",
    "hijriDate": "1 محرم",
    "gregorianDate": "17 يونيو 2027 م",
    "description": "ذكرى الهجرة النبوية المباركة من مكة إلى المدينة المنورة وتأسيس الدولة الإسلامية."
  },
  {
    "id": "ashura",
    "title": "يوم عاشوراء",
    "hijriDate": "10 محرم",
    "gregorianDate": "26 يونيو 2027 م",
    "description": "اليوم الذي نجى الله فيه موسى عليه السلام وقومه من فرعون، وصيامه يكفر سنة ماضية."
  }
];

export const NEARBY_MOSQUES: MosqueItem[] = [
  {
    "id": "m-1",
    "name": "مسجد الإمام الحسين",
    "distanceKm": 0.8,
    "address": "حي الحسين - القاهرة القديمة",
    "features": [
      "خطبة الجمعة",
      "مصلى نساء",
      "مكتبة إسلامية",
      "مواقف سيارات"
    ],
    "rating": 4.9,
    "hasJumua": true,
    "hasWomenSection": true
  },
  {
    "id": "m-2",
    "name": "الجامع الأزهر الشريف",
    "distanceKm": 1.2,
    "address": "شارع الأزهر - الدرب الأحمر، القاهرة",
    "features": [
      "دروس علم يومية",
      "خطبة الجمعة",
      "مصلى واسع",
      "مأذنة تاريخية"
    ],
    "rating": 5,
    "hasJumua": true,
    "hasWomenSection": true
  },
  {
    "id": "m-3",
    "name": "مسجد السيدة زينب",
    "distanceKm": 2.1,
    "address": "ميدان السيدة زينب - القاهرة",
    "features": [
      "خطبة الجمعة",
      "مأدبة إفطار",
      "مصلى نساء",
      "دار مناسبات"
    ],
    "rating": 4.8,
    "hasJumua": true,
    "hasWomenSection": true
  },
  {
    "id": "m-4",
    "name": "مسجد عمرو بن العاص",
    "distanceKm": 3.4,
    "address": "مصر القديمة - الفسطاط",
    "features": [
      "أول مسجد في إفريقيا",
      "خطبة الجمعة",
      "ساحات خارجية واسعة",
      "مصلى نساء"
    ],
    "rating": 4.9,
    "hasJumua": true,
    "hasWomenSection": true
  },
  {
    "id": "m-5",
    "name": "مسجد الفتاح العليم",
    "distanceKm": 5.8,
    "address": "الطريق الدائري الأوسطي",
    "features": [
      "مساحة شاسعة",
      "تكييف مركزي",
      "مواقف خاصة",
      "مصلى نساء متطور"
    ],
    "rating": 4.9,
    "hasJumua": true,
    "hasWomenSection": true
  },
  {
    "id": "m-6",
    "name": "مسجد الرفاعي والسلطان حسن",
    "distanceKm": 2.9,
    "address": "ميدان القلعة - القاهرة",
    "features": [
      "عمارة إسلامية تاريخية",
      "خطبة الجمعة",
      "مزار سياحي إسلامي"
    ],
    "rating": 4.9,
    "hasJumua": true,
    "hasWomenSection": true
  }
];

export const KAABA_COORDINATES = {
  "latitude": 21.422487,
  "longitude": 39.826206,
  "name": "الكعبة المشرفة - المسجد الحرام",
  "city": "مكة المكرمة"
};

const CACHED_MOSQUES_KEY = 'moazen_cached_mosques_v2';
const MAP_TILES_CACHE = 'moazen-map-tiles-v1';
const MAX_TILES_CACHE = 500;

class OfflineGeoService {
  private isOnlineState: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private networkListeners = new Set<(online: boolean) => void>();
  private mosqueListeners = new Set<(mosques: MosqueItem[]) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnlineState = true;
        this.notifyNetworkListeners();
        this.autoSyncWhenOnline();
      });
      window.addEventListener('offline', () => {
        this.isOnlineState = false;
        this.notifyNetworkListeners();
      });
      this.initMosqueCache();
    }
  }

  isOnline(): boolean {
    return this.isOnlineState;
  }

  subscribeNetwork(cb: (online: boolean) => void): () => void {
    this.networkListeners.add(cb);
    cb(this.isOnlineState);
    return () => {
      this.networkListeners.delete(cb);
    };
  }

  subscribeMosques(cb: (mosques: MosqueItem[]) => void): () => void {
    this.mosqueListeners.add(cb);
    return () => {
      this.mosqueListeners.delete(cb);
    };
  }

  private notifyNetworkListeners(): void {
    this.networkListeners.forEach((cb) => cb(this.isOnlineState));
  }

  private notifyMosqueListeners(mosques: MosqueItem[]): void {
    this.mosqueListeners.forEach((cb) => cb(mosques));
  }

  calculateQiblaOffline(lat: number, lng: number): QiblaOfflineResult {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const toDeg = (rad: number) => (rad * 180) / Math.PI;
    const phi = toRad(lat);
    const phiK = toRad(KAABA_COORDINATES.latitude);
    const deltaL = toRad(KAABA_COORDINATES.longitude - lng);

    const y = Math.sin(deltaL);
    const x = Math.cos(phi) * Math.tan(phiK) - Math.sin(phi) * Math.cos(deltaL);
    let qiblaAngle = toDeg(Math.atan2(y, x));
    qiblaAngle = (qiblaAngle + 360) % 360;

    const dLat = phiK - phi;
    const dLng = deltaL;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(phi) * Math.cos(phiK) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distanceKm = Math.round(6371 * c);

    let compassDirection = 'شمال';
    if (qiblaAngle >= 22.5 && qiblaAngle < 67.5) compassDirection = 'شمال شرق';
    else if (qiblaAngle >= 67.5 && qiblaAngle < 112.5) compassDirection = 'شرق';
    else if (qiblaAngle >= 112.5 && qiblaAngle < 157.5) compassDirection = 'جنوب شرق';
    else if (qiblaAngle >= 157.5 && qiblaAngle < 202.5) compassDirection = 'جنوب';
    else if (qiblaAngle >= 202.5 && qiblaAngle < 247.5) compassDirection = 'جنوب غرب';
    else if (qiblaAngle >= 247.5 && qiblaAngle < 292.5) compassDirection = 'غرب';
    else if (qiblaAngle >= 292.5 && qiblaAngle < 337.5) compassDirection = 'شمال غرب';

    return {
      angle: Math.round(qiblaAngle * 10) / 10,
      distanceKm,
      compassDirection,
      isAccurateOffline: true,
    };
  }

  generateGeodesicArc(lat: number, lng: number, steps: number = 25): GeoPoint[] {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const toDeg = (rad: number) => (rad * 180) / Math.PI;
    const phi1 = toRad(lat);
    const lam1 = toRad(lng);
    const phi2 = toRad(KAABA_COORDINATES.latitude);
    const lam2 = toRad(KAABA_COORDINATES.longitude);
    const d =
      2 *
      Math.asin(
        Math.sqrt(
          Math.sin((phi2 - phi1) / 2) ** 2 +
            Math.cos(phi1) * Math.cos(phi2) * Math.sin((lam2 - lam1) / 2) ** 2
        )
      );
    if (d === 0) return [{ latitude: lat, longitude: lng }];
    const points: GeoPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const A = Math.sin((1 - f) * d) / Math.sin(d);
      const B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(phi1) * Math.cos(lam1) + B * Math.cos(phi2) * Math.cos(lam2);
      const y = A * Math.cos(phi1) * Math.sin(lam1) + B * Math.cos(phi2) * Math.sin(lam2);
      const z = A * Math.sin(phi1) + B * Math.sin(phi2);
      const latI = toDeg(Math.atan2(z, Math.sqrt(x ** 2 + y ** 2)));
      const lngI = toDeg(Math.atan2(y, x));
      points.push({ latitude: latI, longitude: lngI });
    }
    return points;
  }

  initMosqueCache(): void {
    try {
      if (!localStorage.getItem(CACHED_MOSQUES_KEY)) {
        localStorage.setItem(CACHED_MOSQUES_KEY, JSON.stringify(NEARBY_MOSQUES));
      }
    } catch {
      // ignore
    }
  }

  getCachedMosques(): MosqueItem[] {
    try {
      const raw = localStorage.getItem(CACHED_MOSQUES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return NEARBY_MOSQUES;
  }

  saveCachedMosques(mosques: MosqueItem[]): void {
    try {
      localStorage.setItem(CACHED_MOSQUES_KEY, JSON.stringify(mosques));
      this.notifyMosqueListeners(mosques);
    } catch {
      // ignore
    }
  }

  autoSyncWhenOnline(): void {
    if (!this.isOnlineState) return;
    try {
      const existing = this.getCachedMosques();
      const map = new Map<string, MosqueItem>();
      NEARBY_MOSQUES.forEach((m) => map.set(m.id, m));
      existing.forEach((m) => map.set(m.id, m));
      this.saveCachedMosques(Array.from(map.values()));
    } catch {
      // ignore
    }
  }

  async getMapCacheStats(): Promise<MapCacheStats> {
    if (typeof caches === 'undefined') {
      return { tileCount: 0, estimatedSizeBytes: 0, maxTiles: MAX_TILES_CACHE, isOfflineAvailable: true };
    }
    try {
      const cache = await caches.open(MAP_TILES_CACHE);
      const tileCount = (await cache.keys()).length;
      return {
        tileCount,
        estimatedSizeBytes: tileCount * 25 * 1024,
        maxTiles: MAX_TILES_CACHE,
        isOfflineAvailable: tileCount > 0,
      };
    } catch {
      return { tileCount: 0, estimatedSizeBytes: 0, maxTiles: MAX_TILES_CACHE, isOfflineAvailable: true };
    }
  }

  async clearMapTileCache(): Promise<boolean> {
    if (typeof caches === 'undefined') return true;
    try {
      return await caches.delete(MAP_TILES_CACHE);
    } catch {
      return false;
    }
  }

  generateOfflineTileDataUrl(z: number, _x: number, _y: number, dark: boolean = false): string {
    const bg = dark ? '#0c221a' : '#f4f1ea';
    const stroke = dark ? '#14382c' : '#e6e0d3';
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="${bg}"/>
        <path d="M0,0 L256,256 M256,0 L0,256 M0,128 L256,128 M128,0 L128,256" stroke="${stroke}" stroke-width="0.75" stroke-dasharray="4,4"/>
        <circle cx="128" cy="128" r="4" fill="${stroke}"/>
        <text x="128" y="142" font-family="sans-serif" font-size="9" fill="${dark ? '#3d7260' : '#a89f91'}" text-anchor="middle" direction="rtl">
          خريطة محفوظة z${z}
        </text>
      </svg>
    `.trim();
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }
}

export const offlineGeoManager = new OfflineGeoService();
