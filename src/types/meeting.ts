export type RoomName = 'Ruang Rapat Serbaguna 1' | 'Ruang Rapat Serbaguna 2';

export const ROOMS: readonly {
  name: RoomName;
  shortName: string;
  location: string;
  capacity: number;
  facilities: string;
}[] = [
  {
    name: 'Ruang Rapat Serbaguna 1',
    shortName: 'Serbaguna 1',
    location: 'Lantai 2 · Sayap Barat',
    capacity: 25,
    facilities: 'Proyektor 4K, Konferensi Video, Papan Tulis Interaktif',
  },
  {
    name: 'Ruang Rapat Serbaguna 2',
    shortName: 'Serbaguna 2',
    location: 'Lantai 2 · Sayap Timur',
    capacity: 15,
    facilities: 'Layar LED 75", Sistem Audio Ruang, Papan Tulis',
  },
] as const;

export interface RawBooking {
  id: string;
  sourceKey?: string;
  rowNumber: number;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  room: RoomName;
  isCombinedRoom?: boolean;
  activity: string;
  department: string;
}

export type BookingTimeStatus = 'Selesai' | 'Sedang Berlangsung' | 'Akan Datang';

export interface ProcessedBooking extends RawBooking {
  timeStatus: BookingTimeStatus;
  hasConflict: boolean;
  conflictWithIds: string[];
  conflictSummaries: string[];
}

export type ConnectionState = 'demo' | 'connected' | 'syncing' | 'error';

export interface SheetParseResult {
  bookings: RawBooking[];
  warnings: string[];
  totalRowsRead: number;
}
