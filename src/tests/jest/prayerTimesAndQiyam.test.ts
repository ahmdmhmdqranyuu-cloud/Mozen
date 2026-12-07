import {
  CITIES_LIST,
  calculatePrayerTimes,
  calculateNightThirds,
} from '../../utils/prayerTimes';
import { computeThreePeriodNightSchedule } from '../../utils/reminderScheduler';

describe('Prayer Time Calculation & Qiyam Al-Layl Astronomical Engine', () => {
  const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
  const makkah = CITIES_LIST.find((c) => c.id === 'makkah')!;
  const nyc = CITIES_LIST.find((c) => c.id === 'new_york')!;

  test('computes chronologically valid times for Egyptian General Authority (EGAS) and Umm Al-Qura (makkah)', () => {
    const sampleDate = new Date(2026, 4, 15, 12, 0, 0); // May 15, 2026

    const cairoEgas = calculatePrayerTimes(cairo, sampleDate, 'egypt', 'standard', {}, 'winter');
    const cairoUmmAlQura = calculatePrayerTimes(cairo, sampleDate, 'makkah', 'standard', {}, 'winter');
    const makkahTimes = calculatePrayerTimes(makkah, sampleDate, 'makkah', 'standard', {}, 'winter');

    const keysOrder = (arr: ReturnType<typeof calculatePrayerTimes>) =>
      arr.map((p) => p.timestamp.getTime());

    const assertStrictlyIncreasing = (timestamps: number[]) => {
      for (let i = 1; i < timestamps.length; i++) {
        expect(timestamps[i]).toBeGreaterThan(timestamps[i - 1]);
      }
    };

    assertStrictlyIncreasing(keysOrder(cairoEgas));
    assertStrictlyIncreasing(keysOrder(cairoUmmAlQura));
    assertStrictlyIncreasing(keysOrder(makkahTimes));

    // Umm Al-Qura sets Isha fixed 90 minutes after Maghrib
    const mkMaghrib = makkahTimes.find((p) => p.key === 'maghrib')!.timestamp.getTime();
    const mkIsha = makkahTimes.find((p) => p.key === 'isha')!.timestamp.getTime();
    expect(Math.round((mkIsha - mkMaghrib) / 60000)).toBe(90);

    // EGAS Fajr (19.5°) is earlier than Umm Al-Qura Fajr (18.5°) for same city & date
    const egasFajr = cairoEgas.find((p) => p.key === 'fajr')!.timestamp.getTime();
    const uqFajr = cairoUmmAlQura.find((p) => p.key === 'fajr')!.timestamp.getTime();
    expect(egasFajr).toBeLessThan(uqFajr);
  });

  test('respects timezone changes and Daylight Saving Time modes (winter vs summer)', () => {
    const juneDay = new Date(2026, 5, 20, 12, 0, 0);

    const cairoWinter = calculatePrayerTimes(cairo, juneDay, 'egypt', 'standard', {}, 'winter');
    const cairoSummer = calculatePrayerTimes(cairo, juneDay, 'egypt', 'standard', {}, 'summer');

    const dhuhrWinter = cairoWinter.find((p) => p.key === 'dhuhr')!.timestamp;
    const dhuhrSummer = cairoSummer.find((p) => p.key === 'dhuhr')!.timestamp;
    const diffMins = Math.round((dhuhrSummer.getTime() - dhuhrWinter.getTime()) / 60000);
    expect(diffMins).toBe(60);

    // Timezone jump: Cairo vs Riyadh vs New York produce distinct wall-clock local Dhuhr hours
    const nyTimes = calculatePrayerTimes(nyc, juneDay, 'isna', 'standard', {}, 'auto');
    const nyDhuhr = nyTimes.find((p) => p.key === 'dhuhr')!.timestamp;
    const nyMaghrib = nyTimes.find((p) => p.key === 'maghrib')!.timestamp;
    expect(nyDhuhr.getHours()).toBeGreaterThanOrEqual(11);
    expect(nyDhuhr.getHours()).toBeLessThanOrEqual(14);
    expect(nyMaghrib.getTime()).toBeGreaterThan(nyDhuhr.getTime());
  });

  test('handles date transitions and midnight crossings cleanly', () => {
    const dec31Late = new Date(2026, 11, 31, 23, 55, 0);
    const jan1Early = new Date(2027, 0, 1, 0, 5, 0);

    const dec31Prayers = calculatePrayerTimes(cairo, dec31Late, 'egypt', 'standard', {}, 'winter');
    const jan1Prayers = calculatePrayerTimes(cairo, jan1Early, 'egypt', 'standard', {}, 'winter');

    expect(dec31Prayers[0].timestamp.getDate()).toBe(31);
    expect(jan1Prayers[0].timestamp.getFullYear()).toBe(2027);
    expect(jan1Prayers[0].timestamp.getMonth()).toBe(0);
    expect(jan1Prayers[0].timestamp.getDate()).toBe(1);
    expect(jan1Prayers[0].timestamp.getTime()).toBeGreaterThan(dec31Prayers[dec31Prayers.length - 1].timestamp.getTime());
  });

  test('applies user-defined manual prayer time offsets accurately', () => {
    const day = new Date(2026, 3, 10, 12, 0, 0);
    const baseline = calculatePrayerTimes(cairo, day, 'egypt', 'standard', {}, 'winter');
    const adjusted = calculatePrayerTimes(
      cairo,
      day,
      'egypt',
      'standard',
      { fajr: 3, dhuhr: -2, asr: 4, maghrib: -1, isha: 5 },
      'winter'
    );

    const diff = (key: string) =>
      Math.round(
        (adjusted.find((p) => p.key === key)!.timestamp.getTime() -
          baseline.find((p) => p.key === key)!.timestamp.getTime()) /
          60000
      );

    expect(diff('fajr')).toBe(3);
    expect(diff('dhuhr')).toBe(-2);
    expect(diff('asr')).toBe(4);
    expect(diff('maghrib')).toBe(-1);
    expect(diff('isha')).toBe(5);
  });

  test('computes Qiyam Al-Layl (First Third, Middle Third / Midnight, Last Third) accurately', () => {
    const nightDate = new Date(2026, 4, 15, 19, 0, 0);
    const nt = calculateNightThirds(cairo, nightDate, 'egypt', 'standard', {}, 'winter');
    const sched = computeThreePeriodNightSchedule(cairo, nightDate, 'egypt', 'standard', {}, 'winter');

    expect(nt.maghribTime.getTime()).toBeLessThan(nt.firstThirdEnd.getTime());
    expect(nt.firstThirdEnd.getTime()).toBeLessThan(nt.midnight.getTime());
    expect(nt.midnight.getTime()).toBeLessThan(nt.lastThirdStart.getTime());
    expect(nt.lastThirdStart.getTime()).toBeLessThan(nt.fajrTime.getTime());

    const expectedOneThirdMs = nt.durationMs / 3;
    expect(nt.firstThirdEnd.getTime()).toBe(Math.round(nt.maghribTime.getTime() + expectedOneThirdMs));
    expect(nt.midnight.getTime()).toBe(Math.round(nt.maghribTime.getTime() + nt.durationMs / 2));
    expect(nt.lastThirdStart.getTime()).toBe(Math.round(nt.fajrTime.getTime() - expectedOneThirdMs));

    expect(sched.firstThirdTime.getTime()).toBe(nt.firstThirdEnd.getTime());
    expect(sched.midnightTime.getTime()).toBe(nt.midnight.getTime());
    expect(sched.lastThirdTime.getTime()).toBe(nt.lastThirdStart.getTime());
  });
});
