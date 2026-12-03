import type { BookingTimeStatus, ProcessedBooking, RawBooking, RoomName } from '../types/meeting';

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNowMinutes(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function formatIndonesianDate(dateStr: string): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const dateObj = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
}

export function formatIndonesianDateParts(dateStr: string): {
  dayName: string;
  dateLabel: string;
} {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { dayName: '', dateLabel: dateStr };
  const dateObj = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const dayName = new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(dateObj);
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
  return { dayName, dateLabel };
}

export function formatIndonesianFullDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatClockTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function getTimezoneLabel(date: Date = new Date()): string {
  const offsetHours = -date.getTimezoneOffset() / 60;
  if (offsetHours === 7) return 'WIB';
  if (offsetHours === 8) return 'WITA';
  if (offsetHours === 9) return 'WIT';
  return 'WIB';
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  base.setDate(base.getDate() + deltaDays);
  return getLocalDateString(base);
}

export function formatDurationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return `${hours} jam`;
  return `${hours} jam ${rem} menit`;
}

/**
 * Memproses daftar pemesanan mentah:
 * 1. Mengurutkan berdasarkan tanggal & jam mulai.
 * 2. Mendeteksi jadwal bentrok pada ruangan dan tanggal yang sama jika rentang waktu saling bertumpukan.
 * 3. Menentukan status waktu real-time (Selesai, Sedang Berlangsung, Akan Datang).
 */
export function processBookings(rawBookings: RawBooking[], now: Date): ProcessedBooking[] {
  const todayStr = getLocalDateString(now);
  const nowMinutes = getNowMinutes(now);

  const sorted = [...rawBookings].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
    return a.room.localeCompare(b.room);
  });

  const conflictMap = new Map<string, { ids: string[]; summaries: string[] }>();
  for (const item of sorted) {
    conflictMap.set(item.id, { ids: [], summaries: [] });
  }

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (a.date !== b.date) break;
      if (a.room !== b.room) continue;

      const overlaps = a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;
      if (overlaps) {
        conflictMap.get(a.id)?.ids.push(b.id);
        conflictMap.get(a.id)?.summaries.push(`${b.activity} (${b.startTime}–${b.endTime})`);
        conflictMap.get(b.id)?.ids.push(a.id);
        conflictMap.get(b.id)?.summaries.push(`${a.activity} (${a.startTime}–${a.endTime})`);
      }
    }
  }

  return sorted.map((booking) => {
    let timeStatus: BookingTimeStatus;
    if (booking.date < todayStr || (booking.date === todayStr && nowMinutes >= booking.endMinutes)) {
      timeStatus = 'Selesai';
    } else if (
      booking.date === todayStr &&
      nowMinutes >= booking.startMinutes &&
      nowMinutes < booking.endMinutes
    ) {
      timeStatus = 'Sedang Berlangsung';
    } else {
      timeStatus = 'Akan Datang';
    }

    const conflictInfo = conflictMap.get(booking.id)!;

    return {
      ...booking,
      timeStatus,
      hasConflict: conflictInfo.ids.length > 0,
      conflictWithIds: conflictInfo.ids,
      conflictSummaries: conflictInfo.summaries,
    };
  });
}

export interface RoomLiveStatus {
  room: RoomName;
  isOccupied: boolean;
  activeBookings: ProcessedBooking[];
  nextBookingToday: ProcessedBooking | null;
  todayBookings: ProcessedBooking[];
  hasTodayConflict: boolean;
}

export function getRoomLiveStatus(
  room: RoomName,
  processedBookings: ProcessedBooking[],
  now: Date
): RoomLiveStatus {
  const todayStr = getLocalDateString(now);
  const nowMinutes = getNowMinutes(now);

  const todayBookings = processedBookings.filter(
    (b) => b.room === room && b.date === todayStr
  );

  const activeBookings = todayBookings.filter(
    (b) => nowMinutes >= b.startMinutes && nowMinutes < b.endMinutes
  );

  const nextBookingToday =
    todayBookings.find((b) => b.startMinutes > nowMinutes) ?? null;

  return {
    room,
    isOccupied: activeBookings.length > 0,
    activeBookings,
    nextBookingToday,
    todayBookings,
    hasTodayConflict: todayBookings.some((b) => b.hasConflict),
  };
}
