import type { RawBooking, RoomName, SheetParseResult } from '../types/meeting';

const INDONESIAN_MONTHS: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
  dec: 12,
};

export interface ConvertedSheetUrls {
  primaryCsvUrl: string;
  fallbackCsvUrl?: string;
  displayMode: 'publish' | 'standard';
}

/**
 * Mengonversi URL Google Sheets (baik link biasa maupun Publish-to-Web)
 * menjadi endpoint CSV (/gviz/tq?tqx=out:csv, /export?format=csv, atau /pub?output=csv).
 */
export function convertGoogleSheetsUrl(rawInput: string): ConvertedSheetUrls | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.hostname !== 'docs.google.com' || !parsed.pathname.includes('/spreadsheets/')) {
    return null;
  }

  // Extract gid from query string or URL hash (#gid=...)
  let gid = parsed.searchParams.get('gid') || '';
  if (!gid && parsed.hash) {
    const hashMatch = parsed.hash.match(/gid=(\d+)/);
    if (hashMatch) {
      gid = hashMatch[1];
    }
  }

  // Case 1: Publish-to-Web link (/spreadsheets/d/e/2PACX-.../pubhtml atau /pub)
  const pubMatch = parsed.pathname.match(/\/spreadsheets(?:\/u\/\d+)?\/d\/e\/([a-zA-Z0-9_-]+)/);
  if (pubMatch) {
    const pubId = pubMatch[1];
    const params = new URLSearchParams();
    if (gid) {
      params.set('gid', gid);
      params.set('single', 'true');
    }
    params.set('output', 'csv');
    return {
      primaryCsvUrl: `https://docs.google.com/spreadsheets/d/e/${pubId}/pub?${params.toString()}`,
      displayMode: 'publish',
    };
  }

  // Case 2: Standard spreadsheet link (/spreadsheets/d/{ID}/... atau /spreadsheets/u/0/d/{ID}/...)
  const docMatch = parsed.pathname.match(/\/spreadsheets(?:\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/);
  if (docMatch) {
    const sheetId = docMatch[1];
    const gidParam = gid ? `&gid=${encodeURIComponent(gid)}` : '';
    return {
      primaryCsvUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${gidParam}`,
      fallbackCsvUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gidParam}`,
      displayMode: 'standard',
    };
  }

  return null;
}

/**
 * Parser CSV standar RFC-4180 yang mendukung tanda kutip ganda, koma/titik-koma di dalam sel,
 * dan karakter baris baru CRLF maupun LF.
 */
export function parseCsvRows(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const firstLine = cleanText.split(/\r?\n/)[0] ?? '';
  const delimiter = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ',';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell !== ''));
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function normalizeDate(raw: string): string | null {
  // Bersihkan awalan nama hari ("Kamis, 3 Desember 2026") atau bagian waktu ("2026-12-03 00:00:00")
  const withoutWeekday = raw.trim().replace(/^[a-zA-Z]+,\s*/, '');
  const text = withoutWeekday.replace(/\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm))?$/i, '').trim();
  if (!text) return null;

  // YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidDateParts(year, month, day)) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (with M/D/YYYY fallback if day > 12 in 2nd position)
  const dmyMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (isValidDateParts(year, second, first)) {
      return `${year}-${pad2(second)}-${pad2(first)}`;
    }
    if (isValidDateParts(year, first, second)) {
      return `${year}-${pad2(first)}-${pad2(second)}`;
    }
  }

  // Indonesian/English text date: "2 Desember 2026", "02-Des-2026"
  const textMatch = text.toLowerCase().match(/^(\d{1,2})[\s-]+([a-z]+)[\s-]+(\d{4})$/);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const month = INDONESIAN_MONTHS[textMatch[2]];
    const year = Number(textMatch[3]);
    if (month && isValidDateParts(year, month, day)) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  return null;
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const test = new Date(year, month - 1, day);
  return (
    test.getFullYear() === year &&
    test.getMonth() === month - 1 &&
    test.getDate() === day
  );
}

export function normalizeStartTime(raw: string): { time: string; minutes: number } | null {
  const cleaned = raw
    .trim()
    .replace(/^pukul\s+/i, '')
    .replace(/\s*(wib|wita|wit)$/i, '')
    .trim();

  // Format 12-jam AM/PM (misal "9:00 AM", "01:30:00 PM")
  const ampmMatch = cleaned.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm)$/i);
  if (ampmMatch) {
    let hours = Number(ampmMatch[1]);
    const mins = Number(ampmMatch[2]);
    const meridiem = ampmMatch[3].toLowerCase();
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (meridiem === 'pm' && hours !== 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    return {
      time: `${pad2(hours)}:${pad2(mins)}`,
      minutes: hours * 60 + mins,
    };
  }

  const match = cleaned.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;

  return {
    time: `${pad2(hours)}:${pad2(mins)}`,
    minutes: hours * 60 + mins,
  };
}

export type DurationUnitHint = 'hours' | 'minutes' | 'auto';

/**
 * Parser cerdas durasi: mendukung format menit ("60", "90 menit"),
 * jam desimal ("1.5 jam", "1,5 jam", "2 jam"), angka jam polos ("2" -> 120 menit),
 * format gabungan ("1 jam 30 menit"), serta format HH:MM / HH:MM:SS ("01:30", "02:00:00").
 */
export function parseDurationMinutes(
  raw: string,
  unitHint: DurationUnitHint = 'auto'
): number | null {
  const text = raw.trim().toLowerCase().replace(/,/g, '.');
  if (!text) return null;

  // Format HH:MM atau HH:MM:SS (misal ekspor durasi Google Sheets "01:30" atau "02:00:00")
  const colonMatch = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (colonMatch) {
    const hours = Number(colonMatch[1]);
    const mins = Number(colonMatch[2]);
    const secs = colonMatch[3] ? Number(colonMatch[3]) : 0;
    const total = Math.round(hours * 60 + mins + secs / 60);
    return total > 0 ? total : null;
  }

  // Format gabungan: "1 jam 30 menit" atau "1j 30m"
  const compoundMatch = text.match(
    /(\d+(?:\.\d+)?)\s*(?:jam|j|hr|hours?)\s*(\d+(?:\.\d+)?)\s*(?:menit|mnt|m|min|minutes?)/i
  );
  if (compoundMatch) {
    const total = Math.round(Number(compoundMatch[1]) * 60 + Number(compoundMatch[2]));
    return total > 0 ? total : null;
  }

  // Jam eksplisit: "1.5 jam", "2 jam", "1.5j"
  const hourMatch = text.match(/^(\d+(?:\.\d+)?)\s*(?:jam|j|hr|hours?)$/i);
  if (hourMatch) {
    const total = Math.round(Number(hourMatch[1]) * 60);
    return total > 0 ? total : null;
  }

  // Menit eksplisit: "90 menit", "60 mnt", "45m"
  const minMatch = text.match(/^(\d+(?:\.\d+)?)\s*(?:menit|mnt|m|min|minutes?)$/i);
  if (minMatch) {
    const total = Math.round(Number(minMatch[1]));
    return total > 0 ? total : null;
  }

  // Angka polos
  const plainNumber = Number(text);
  if (!Number.isNaN(plainNumber) && plainNumber > 0) {
    if (unitHint === 'hours') {
      return Math.round(plainNumber * 60);
    }
    if (unitHint === 'minutes') {
      return Math.round(plainNumber);
    }
    // Tanpa keterangan satuan pada header: angka <= 12 (misal 1, 1.5, 2, 3) dianggap jam; > 12 dianggap menit (30, 45, 60, 90, 120)
    if (plainNumber <= 12) {
      return Math.round(plainNumber * 60);
    }
    return Math.round(plainNumber);
  }

  return null;
}

export function normalizeRoomNames(raw: string): { rooms: RoomName[]; isCombined: boolean } {
  const val = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!val) return { rooms: [], isCombined: false };

  const hasOne = /\b1\b/.test(val);
  const hasTwo = /\b2\b/.test(val);

  // Deteksi gabungan Ruang 1 dan Ruang 2 (sekat dibuka)
  if (
    (hasOne && hasTwo) ||
    val.includes('gabung') ||
    val.includes('sekat') ||
    val.includes('keduanya') ||
    val === 'semua' ||
    val === 'all' ||
    val === 'both' ||
    val === '1&2' ||
    val === '1+2' ||
    val === '1/2' ||
    val === '1,2'
  ) {
    return {
      rooms: ['Ruang Rapat Serbaguna 1', 'Ruang Rapat Serbaguna 2'],
      isCombined: true,
    };
  }

  if (
    val === 'ruang rapat serbaguna 1' ||
    val === 'serbaguna 1' ||
    val === 'ruang 1' ||
    val === 'ruang serbaguna 1' ||
    val === 'rrs 1' ||
    val === '1' ||
    /(?:serbaguna|ruang)\s*1\b/.test(val)
  ) {
    return { rooms: ['Ruang Rapat Serbaguna 1'], isCombined: false };
  }

  if (
    val === 'ruang rapat serbaguna 2' ||
    val === 'serbaguna 2' ||
    val === 'ruang 2' ||
    val === 'ruang serbaguna 2' ||
    val === 'rrs 2' ||
    val === '2' ||
    /(?:serbaguna|ruang)\s*2\b/.test(val)
  ) {
    return { rooms: ['Ruang Rapat Serbaguna 2'], isCombined: false };
  }

  return { rooms: [], isCombined: false };
}

export function minutesToTimeString(totalMinutes: number): string {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${pad2(hours)}:${pad2(mins)}`;
}

interface ColumnMap {
  dateIdx: number;
  startTimeIdx: number;
  endTimeIdx: number | null;
  durationIdx: number | null;
  durationUnitHint: DurationUnitHint;
  roomIdx: number;
  activityIdx: number;
  departmentIdx: number;
  hasHeaderRow: boolean;
}

function parseTimeRange(raw: string): {
  start: { time: string; minutes: number };
  end: { time: string; minutes: number };
} | null {
  const parts = raw.split(/\s*(?:-|–|—|s\.?d\.?|sampai|to)\s*/i);
  if (parts.length !== 2) return null;
  const start = normalizeStartTime(parts[0]);
  const end = normalizeStartTime(parts[1]);
  if (!start || !end || end.minutes <= start.minutes) return null;
  return { start, end };
}

function matchesHeaderKeyword(normalizedCol: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(normalizedCol);
}

function detectColumns(firstRow: string[]): ColumnMap {
  const normalized = firstRow.map((cell) =>
    cell
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );

  const looksLikeHeader =
    normalized.some((h) => ['tanggal', 'tgl', 'date'].some((kw) => matchesHeaderKeyword(h, kw))) ||
    normalized.some((h) => ['jam', 'jam mulai', 'mulai', 'waktu'].some((kw) => matchesHeaderKeyword(h, kw))) ||
    normalized.some((h) =>
      ['kegiatan', 'nama kegiatan', 'agenda', 'acara', 'perihal', 'topik'].some((kw) =>
        matchesHeaderKeyword(h, kw)
      )
    ) ||
    normalized.some((h) => ['ruang', 'ruangan', 'ruang rapat', 'room'].some((kw) => matchesHeaderKeyword(h, kw)));

  if (!looksLikeHeader) {
    // Mendukung 5 kolom standar: Tanggal, Jam, Ruang Rapat, Kegiatan, Bidang / Pengguna
    if (firstRow.length <= 5) {
      return {
        dateIdx: 0,
        startTimeIdx: 1,
        endTimeIdx: null,
        durationIdx: null,
        durationUnitHint: 'auto',
        roomIdx: 2,
        activityIdx: 3,
        departmentIdx: 4,
        hasHeaderRow: false,
      };
    }
    return {
      dateIdx: 0,
      startTimeIdx: 1,
      endTimeIdx: 2,
      durationIdx: 2,
      durationUnitHint: 'auto',
      roomIdx: 3,
      activityIdx: 4,
      departmentIdx: 5,
      hasHeaderRow: false,
    };
  }

  const used = new Set<number>();

  const claimByKeywords = (keywords: string[]): number | null => {
    for (const kw of keywords) {
      const idx = normalized.findIndex((col, i) => !used.has(i) && matchesHeaderKeyword(col, kw));
      if (idx >= 0) {
        used.add(idx);
        return idx;
      }
    }
    return null;
  };

  const claimFallback = (preferred: number): number => {
    if (preferred >= 0 && preferred < normalized.length && !used.has(preferred)) {
      used.add(preferred);
      return preferred;
    }
    for (let i = 0; i < normalized.length; i++) {
      if (!used.has(i)) {
        used.add(i);
        return i;
      }
    }
    return preferred;
  };

  // Tahap 1: Cocokkan semua kolom berdasarkan kata kunci spesifik (kolom Ruang Rapat diklaim sebelum Kegiatan)
  const matchedDate = claimByKeywords(['tanggal', 'tgl', 'date']);
  const endTimeIdx = claimByKeywords(['jam selesai', 'waktu selesai', 'selesai', 'akhir', 'end time', 'end']);
  const durationIdx = claimByKeywords(['durasi', 'lama', 'duration']);
  const matchedStart = claimByKeywords(['jam mulai', 'waktu mulai', 'start time', 'mulai', 'jam', 'waktu', 'start']);
  const matchedRoom = claimByKeywords(['ruang rapat', 'ruangan', 'ruang', 'room']);
  const matchedActivity = claimByKeywords([
    'nama kegiatan',
    'kegiatan',
    'agenda',
    'acara',
    'judul',
    'perihal',
    'topik',
    'topic',
    'uraian',
    'deskripsi',
    'keterangan',
    'nama rapat',
    'rapat',
  ]);
  const matchedDepartment = claimByKeywords([
    'bidang',
    'pengguna',
    'divisi',
    'unit',
    'bagian',
    'seksi',
    'subbidang',
    'pic',
    'penanggung jawab',
    'penyelenggara',
    'pemohon',
  ]);

  const hasThirdTimingCol = endTimeIdx !== null || durationIdx !== null;

  let durationUnitHint: DurationUnitHint = 'auto';
  if (durationIdx !== null) {
    const durHeader = normalized[durationIdx] ?? '';
    if (matchesHeaderKeyword(durHeader, 'jam') || matchesHeaderKeyword(durHeader, 'hour') || matchesHeaderKeyword(durHeader, 'hours')) {
      durationUnitHint = 'hours';
    } else if (
      matchesHeaderKeyword(durHeader, 'menit') ||
      matchesHeaderKeyword(durHeader, 'mnt') ||
      matchesHeaderKeyword(durHeader, 'min') ||
      matchesHeaderKeyword(durHeader, 'minutes')
    ) {
      durationUnitHint = 'minutes';
    }
  }

  // Tahap 2: Gunakan posisi kolom standar hanya untuk kolom wajib yang belum cocok kata kunci
  const dateIdx = matchedDate ?? claimFallback(0);
  const startTimeIdx = matchedStart ?? claimFallback(1);
  const roomIdx = matchedRoom ?? claimFallback(hasThirdTimingCol ? 3 : 2);
  const activityIdx = matchedActivity ?? claimFallback(hasThirdTimingCol ? 4 : 3);
  const departmentIdx = matchedDepartment ?? claimFallback(hasThirdTimingCol ? 5 : 4);

  return {
    dateIdx,
    startTimeIdx,
    endTimeIdx,
    durationIdx,
    durationUnitHint,
    roomIdx,
    activityIdx,
    departmentIdx,
    hasHeaderRow: true,
  };
}

export function parseGoogleSheetCsv(csvText: string): SheetParseResult {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { bookings: [], warnings: ['Spreadsheet kosong atau belum memiliki baris jadwal.'], totalRowsRead: 0 };
  }

  const colMap = detectColumns(rows[0]);
  const startIndex = colMap.hasHeaderRow ? 1 : 0;
  const bookings: RawBooking[] = [];
  const warnings: string[] = [];

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 1;

    const rawDate = row[colMap.dateIdx] ?? '';
    const rawStartTime = row[colMap.startTimeIdx] ?? '';
    const rawEndTime = colMap.endTimeIdx !== null ? (row[colMap.endTimeIdx] ?? '') : '';
    const rawDuration = colMap.durationIdx !== null ? (row[colMap.durationIdx] ?? '') : '';
    const rawRoom = row[colMap.roomIdx] ?? '';
    const rawActivity = row[colMap.activityIdx] ?? '';
    const rawDepartment = row[colMap.departmentIdx] ?? '';

    const parsedDate = normalizeDate(rawDate);
    const { rooms: parsedRooms, isCombined } = normalizeRoomNames(rawRoom);

    // Deteksi apakah kolom waktu berisi rentang (misal "09:00 - 11:00")
    const rangeParsed = parseTimeRange(rawStartTime);
    const parsedStart = rangeParsed ? rangeParsed.start : normalizeStartTime(rawStartTime);

    let endMinutes: number | null = null;
    if (rangeParsed) {
      endMinutes = rangeParsed.end.minutes;
    } else if (parsedStart) {
      if (colMap.endTimeIdx !== null && rawEndTime.trim()) {
        const parsedEnd = normalizeStartTime(rawEndTime);
        if (parsedEnd && parsedEnd.minutes > parsedStart.minutes) {
          endMinutes = parsedEnd.minutes;
        }
      }
      if (endMinutes === null && colMap.durationIdx !== null && rawDuration.trim()) {
        const durMins = parseDurationMinutes(rawDuration, colMap.durationUnitHint);
        if (durMins) {
          endMinutes = parsedStart.minutes + durMins;
        }
      }
      // Jika hanya Jam Mulai yang diisi (tanpa Jam Selesai/Durasi), gunakan jendela default 60 menit untuk status & deteksi bentrok
      if (endMinutes === null) {
        endMinutes = parsedStart.minutes + 60;
      }
    }

    if (!parsedDate || !parsedStart || endMinutes === null || parsedRooms.length === 0) {
      const reasons: string[] = [];
      if (!parsedDate) reasons.push(`Tanggal ("${rawDate}")`);
      if (!parsedStart) reasons.push(`Jam ("${rawStartTime}")`);
      if (parsedRooms.length === 0) reasons.push(`Ruang Rapat ("${rawRoom}")`);
      warnings.push(`Baris ${rowNumber} dilewati karena format tidak valid: ${reasons.join(', ')}.`);
      continue;
    }

    const durationMinutes = Math.max(1, endMinutes - parsedStart.minutes);
    const sourceKey = `sheet-row-${rowNumber}-${parsedDate}-${parsedStart.time}`;

    for (const roomName of parsedRooms) {
      bookings.push({
        id: `${sourceKey}-${roomName}`,
        sourceKey,
        rowNumber,
        date: parsedDate,
        startTime: parsedStart.time,
        endTime: minutesToTimeString(endMinutes),
        startMinutes: parsedStart.minutes,
        endMinutes,
        durationMinutes,
        room: roomName,
        isCombinedRoom: isCombined,
        activity: rawActivity || 'Agenda Rapat Tanpa Judul',
        department: rawDepartment || 'Umum',
      });
    }
  }

  return {
    bookings,
    warnings,
    totalRowsRead: Math.max(0, rows.length - startIndex),
  };
}

export async function fetchGoogleSheetCsv(
  sheetUrl: string
): Promise<{ csv: string; usedUrl: string; displayMode: 'publish' | 'standard' }> {
  const converted = convertGoogleSheetsUrl(sheetUrl);
  if (!converted) {
    throw new Error(
      'Format tautan Google Sheets tidak dikenali. Gunakan tautan dari bilah alamat browser atau tautan Publikasikan ke Web.'
    );
  }

  const candidateUrls = [converted.primaryCsvUrl];
  if (converted.fallbackCsvUrl) {
    candidateUrls.push(converted.fallbackCsvUrl);
  }

  let lastError = 'Gagal mengambil data dari Google Sheets.';

  for (const candidateUrl of candidateUrls) {
    // 1. Try server-side proxy first (menghindari masalah CORS dan redirect 302 Google)
    try {
      const proxyRes = await fetch(
        `/api/sheets-csv?url=${encodeURIComponent(candidateUrl)}&_t=${Date.now()}`,
        {
          cache: 'no-store',
        }
      );
      if (proxyRes.ok) {
        const data = (await proxyRes.json()) as { csv?: string; error?: string };
        if (typeof data.csv === 'string') {
          return { csv: data.csv, usedUrl: candidateUrl, displayMode: converted.displayMode };
        }
      } else {
        const errBody = (await proxyRes.json().catch(() => null)) as { error?: string } | null;
        if (errBody?.error) {
          lastError = errBody.error;
        }
      }
    } catch {
      // Fall through to direct browser fetch if proxy route is unavailable
    }

    // 2. Fallback direct fetch
    try {
      const separator = candidateUrl.includes('?') ? '&' : '?';
      const directRes = await fetch(`${candidateUrl}${separator}_cb=${Date.now()}`, {
        cache: 'no-store',
      });
      if (directRes.ok) {
        const text = await directRes.text();
        if (!/^\s*<!doctype html/i.test(text) && !/^\s*<html/i.test(text)) {
          return { csv: text, usedUrl: candidateUrl, displayMode: converted.displayMode };
        }
        lastError =
          'Spreadsheet belum dipublikasikan ke web atau masih bersifat privat. Aktifkan akses publik terlebih dahulu.';
      }
    } catch {
      // Keep lastError
    }
  }

  throw new Error(lastError);
}
