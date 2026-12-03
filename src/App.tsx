import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  FileSpreadsheet,
  Info,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  Settings,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { IntegrationGuideSection } from './components/IntegrationGuideSection';
import { RoomSchedulePanel } from './components/RoomSchedulePanel';
import { buildDemoBookings } from './data/mockSchedule';
import { ROOMS, type ConnectionState, type RawBooking } from './types/meeting';
import {
  formatClockTime,
  formatIndonesianDate,
  formatIndonesianFullDate,
  getLocalDateString,
  getRoomLiveStatus,
  getTimezoneLabel,
  processBookings,
  shiftDateString,
} from './utils/schedule';
import { fetchGoogleSheetCsv, parseGoogleSheetCsv } from './utils/sheets';

const STORAGE_KEY_SHEET_URL = 'meeting_room_google_sheets_url_v1';
const POLL_INTERVAL_MS = 10_000;

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [sheetUrl, setSheetUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_SHEET_URL) || '';
    } catch {
      return '';
    }
  });

  const [rawSheetBookings, setRawSheetBookings] = useState<RawBooking[]>([]);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>(() =>
    sheetUrl ? 'syncing' : 'demo'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasLoadedSheetOnce, setHasLoadedSheetOnce] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [isLobbyMode, setIsLobbyMode] = useState(false);
  const wasNativeFullscreenRef = useRef(false);

  // Filter Tanggal (Default: Hari Ini) & Pencarian
  const [showAllDates, setShowAllDates] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateString(new Date()));
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);

  // Jam real-time per detik
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Pantau perubahan status Fullscreen & tombol Esc untuk Mode Monitor Lobi
  useEffect(() => {
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      if (wasNativeFullscreenRef.current && !active) {
        setIsLobbyMode(false);
      }
      wasNativeFullscreenRef.current = active;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isLobbyMode && !isModalOpen) {
        setIsLobbyMode(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isLobbyMode, isModalOpen]);

  const handleToggleFullscreen = async () => {
    const nextLobbyMode = !isLobbyMode;
    setIsLobbyMode(nextLobbyMode);

    try {
      if (nextLobbyMode) {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        }
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Tetap aktifkan tampilan Mode Monitor Lobi meskipun requestFullscreen diblokir iframe
    }
  };

  const syncFromGoogleSheets = useCallback(
    async (
      targetUrl: string,
      isManual = false
    ): Promise<{ ok: boolean; error?: string; rowCount?: number }> => {
      if (!targetUrl) {
        setConnectionState('demo');
        setSyncError(null);
        setParseWarnings([]);
        setLastUpdated(new Date());
        return { ok: true, rowCount: 0 };
      }

      setIsSyncing(true);
      try {
        const { csv, displayMode } = await fetchGoogleSheetCsv(targetUrl);
        const parsed = parseGoogleSheetCsv(csv);
        setRawSheetBookings(parsed.bookings);
        setParseWarnings(parsed.warnings);
        setConnectionState('connected');
        setSyncError(null);
        const updatedTime = new Date();
        setLastUpdated(updatedTime);
        setHasLoadedSheetOnce(true);
        if (isManual) {
          const uniqueCount = new Set(parsed.bookings.map((b) => b.sourceKey ?? b.id)).size;
          const skippedInfo =
            parsed.warnings.length > 0 ? ` · ${parsed.warnings.length} baris dilewati` : '';
          const publishNote =
            displayMode === 'publish'
              ? ' (Catatan: tautan Publikasikan ke Web dapat tertunda cache Google 1–5 menit; gunakan tautan Bagikan standar untuk pembaruan instan).'
              : '';
          setSyncNotice(
            `Berhasil disinkronkan pada ${formatClockTime(updatedTime)} (${uniqueCount} agenda dimuat${skippedInfo}).${publishNote}`
          );
        }
        return { ok: true, rowCount: parsed.bookings.length };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal menyinkronkan data dari Google Sheets.';
        setConnectionState('error');
        setSyncError(message);
        setHasLoadedSheetOnce(true);
        return { ok: false, error: message };
      } finally {
        setIsSyncing(false);
      }
    },
    []
  );

  // Auto-hide toast notifikasi sinkronisasi manual setelah 6 detik
  useEffect(() => {
    if (!syncNotice) return;
    const timeout = window.setTimeout(() => setSyncNotice(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [syncNotice]);

  useEffect(() => {
    if (!sheetUrl) {
      setConnectionState('demo');
      setSyncError(null);
      setParseWarnings([]);
      setHasLoadedSheetOnce(false);
      return;
    }

    syncFromGoogleSheets(sheetUrl);

    const poller = window.setInterval(() => {
      syncFromGoogleSheets(sheetUrl);
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFromGoogleSheets(sheetUrl);
      }
    };
    const handleFocus = () => {
      syncFromGoogleSheets(sheetUrl);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(poller);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [sheetUrl, syncFromGoogleSheets]);

  const handleConnectSheet = async (newUrl: string) => {
    const result = await syncFromGoogleSheets(newUrl, true);
    if (result.ok) {
      try {
        localStorage.setItem(STORAGE_KEY_SHEET_URL, newUrl);
      } catch {
        // Abaikan jika penyimpanan lokal dibatasi
      }
      setSheetUrl(newUrl);
    }
    return result;
  };

  const handleDisconnectSheet = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_SHEET_URL);
    } catch {
      // Abaikan
    }
    setSheetUrl('');
    setRawSheetBookings([]);
    setParseWarnings([]);
    setSyncError(null);
    setConnectionState('demo');
    setLastUpdated(new Date());
  };

  const handleManualSync = () => {
    if (sheetUrl) {
      syncFromGoogleSheets(sheetUrl, true);
    } else {
      const updatedTime = new Date();
      setNow(updatedTime);
      setLastUpdated(updatedTime);
      setSyncNotice('Saat ini menggunakan data contoh. Hubungkan Google Sheets melalui tombol Pengaturan.');
    }
  };

  const todayStr = getLocalDateString(now);

  const activeRawBookings = useMemo(() => {
    if (sheetUrl) return rawSheetBookings;
    return buildDemoBookings(now);
  }, [sheetUrl, rawSheetBookings, todayStr]); // eslint-disable-line react-hooks/exhaustive-deps

  const processedBookings = useMemo(
    () => processBookings(activeRawBookings, now),
    [activeRawBookings, now]
  );

  // Ringkasan statistik atas
  const summaryStats = useMemo(() => {
    const todayBookings = processedBookings.filter((b) => b.date === todayStr);
    const uniqueTodayTotal = new Set(todayBookings.map((b) => b.sourceKey ?? b.id)).size;
    const ongoingBookings = todayBookings.filter((b) => b.timeStatus === 'Sedang Berlangsung');
    const nextUpcoming = todayBookings.find((b) => b.timeStatus === 'Akan Datang') ?? null;
    const conflictCount = processedBookings.filter((b) => b.hasConflict).length;

    const r1TodayCount = todayBookings.filter(
      (b) => b.room === 'Ruang Rapat Serbaguna 1'
    ).length;
    const r2TodayCount = todayBookings.filter(
      (b) => b.room === 'Ruang Rapat Serbaguna 2'
    ).length;

    const availableRoomsCount = ROOMS.filter(
      (r) => !getRoomLiveStatus(r.name, processedBookings, now).isOccupied
    ).length;

    return {
      todayTotal: uniqueTodayTotal,
      r1TodayCount,
      r2TodayCount,
      ongoingCount: ongoingBookings.length,
      nextUpcoming,
      conflictCount,
      availableRoomsCount,
    };
  }, [processedBookings, todayStr, now]);

  // Filter agenda untuk ditampilkan di masing-masing kolom ruangan
  const filteredBookings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return processedBookings.filter((item) => {
      if (!showAllDates && item.date !== selectedDate) return false;
      if (onlyConflicts && !item.hasConflict) return false;
      if (hideCompleted && !item.hasConflict && item.timeStatus === 'Selesai') return false;

      if (query) {
        const matchActivity = item.activity.toLowerCase().includes(query);
        const matchDepartment = item.department.toLowerCase().includes(query);
        if (!matchActivity && !matchDepartment) return false;
      }

      return true;
    });
  }, [processedBookings, showAllDates, selectedDate, onlyConflicts, hideCompleted, searchQuery]);

  const selectedDateLabel = showAllDates
    ? 'semua tanggal'
    : selectedDate === todayStr
    ? `hari ini (${formatIndonesianDate(selectedDate)})`
    : formatIndonesianDate(selectedDate);

  const tzLabel = getTimezoneLabel(now);
  const isViewingToday = !showAllDates && selectedDate === todayStr;

  return (
    <div
      className={`flex flex-col bg-gradient-to-b from-slate-100 via-[#F1F5F9] to-sky-50/40 text-slate-900 ${
        isLobbyMode ? 'min-h-screen md:h-screen md:overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* HEADER UTAMA (Top Bar Biru PLN dengan Aksen Kuning) */}
      <header className="shrink-0 border-b-4 border-[#FACC15] bg-gradient-to-r from-[#005B8F] via-[#0284C7] to-[#0891B2] text-white shadow-md">
        <div
          className={`mx-auto flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between ${
            isLobbyMode
              ? 'w-full px-6 py-3.5 lg:px-8'
              : 'max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8'
          }`}
        >
          {/* Sisi Kiri Header: Logo PLN + Badge + Judul */}
          <div className="flex items-center gap-4">
            <div
              className={`flex shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-md ring-2 ring-white/40 transition-transform duration-150 hover:scale-105 ${
                isLobbyMode ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-14 w-14'
              }`}
            >
              <img
                src="/assets/aistudio/Logo_PLN_67ac91e8.png"
                alt="Logo PT PLN (Persero) UIT JBB"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span
                className={`inline-block rounded-md bg-[#FACC15] tracking-wider text-slate-950 uppercase shadow-xs ${
                  isLobbyMode
                    ? 'px-3 py-0.5 text-xs font-black sm:text-sm'
                    : 'px-2.5 py-0.5 text-[11px] font-bold'
                }`}
              >
                PT PLN (PERSERO) UIT JBB
              </span>
              <h1
                className={`mt-1 tracking-tight text-white drop-shadow-2xs ${
                  isLobbyMode
                    ? 'text-xl font-extrabold sm:text-2xl xl:text-3xl'
                    : 'text-xl font-bold sm:text-2xl'
                }`}
              >
                Dashboard Jadwal Ruang Rapat Serbaguna
              </h1>
            </div>
          </div>

          {/* Sisi Kanan Header: Status Lobi (saat Lobby Mode) + Kotak Jam Digital + Fullscreen + Pengaturan */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            {isLobbyMode && (
              <div className="hidden rounded-xl border border-white/30 bg-white/15 px-4 py-3 text-right backdrop-blur-xs md:block">
                <div className="flex items-center justify-end gap-2 text-sm font-extrabold text-white">
                  {connectionState === 'connected' ? (
                    <>
                      <Wifi className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                      <span>Terhubung · Auto-Sync</span>
                    </>
                  ) : connectionState === 'error' ? (
                    <>
                      <WifiOff className="h-4 w-4 text-red-300" aria-hidden="true" />
                      <span>Gangguan Koneksi</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="h-4 w-4 text-[#FEF08A]" aria-hidden="true" />
                      <span>Mode Data Contoh</span>
                    </>
                  )}
                </div>
                <div className="mt-0.5 font-mono text-xs font-bold tabular-nums text-sky-100">
                  Pembaruan: {formatClockTime(lastUpdated)}
                </div>
              </div>
            )}

            <div
              className={`rounded-xl border border-white/30 bg-slate-950/30 text-left backdrop-blur-xs sm:text-right ${
                isLobbyMode ? 'px-6 py-2.5' : 'px-5 py-2.5'
              }`}
            >
              <div
                className={`text-sky-100 ${
                  isLobbyMode ? 'text-sm font-extrabold sm:text-base' : 'text-xs font-medium'
                }`}
              >
                {formatIndonesianFullDate(now)}
              </div>
              <div
                className={`mt-1 font-mono tracking-tight tabular-nums text-[#FEF08A] ${
                  isLobbyMode
                    ? 'text-2xl font-extrabold sm:text-3xl xl:text-4xl'
                    : 'text-lg font-bold sm:text-xl'
                }`}
              >
                {formatClockTime(now)} {tzLabel}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleFullscreen}
                title={isLobbyMode ? 'Keluar Mode Monitor Lobi (Esc)' : 'Mode Monitor Lobi (Layar Penuh)'}
                aria-label={isLobbyMode ? 'Keluar Mode Monitor Lobi' : 'Aktifkan Mode Monitor Lobi'}
                className={`inline-flex items-center justify-center rounded-xl border border-white/30 bg-white/15 text-white hover:bg-white/25 active:scale-95 transition-all whitespace-nowrap ${
                  isLobbyMode ? 'h-12 gap-2 px-4 text-sm font-extrabold' : 'h-11 w-11'
                }`}
              >
                {isLobbyMode ? (
                  <>
                    <Minimize2 className="h-5 w-5" aria-hidden="true" />
                    <span>Keluar Mode Lobi</span>
                  </>
                ) : (
                  <Maximize2 className="h-5 w-5" aria-hidden="true" />
                )}
              </button>

              {!isLobbyMode && (
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  title="Pengaturan Google Sheets"
                  aria-label="Buka Pengaturan Google Sheets"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FACC15]/60 bg-white text-[#0369A1] shadow-sm hover:bg-sky-50 active:scale-95 transition-all"
                >
                  <Settings className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto flex w-full flex-1 flex-col ${
          isLobbyMode
            ? 'min-h-0 gap-4 px-5 py-4 lg:px-8 lg:py-5'
            : 'max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8'
        }`}
      >
        {/* BAR RINGKASAN & FILTER (Disembunyikan di Mode Monitor Lobi agar jadwal maksimal) */}
        {!isLobbyMode && (
          <section aria-label="Ringkasan dan filter jadwal" className="space-y-4">
            {/* 2 Kartu Statistik Ringkas Berwarna & Interaktif */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Kartu 1: Total Rapat Hari Ini (Klik untuk tampilkan Hari Ini) */}
            <button
              type="button"
              onClick={() => {
                setShowAllDates(false);
                setSelectedDate(todayStr);
                setOnlyConflicts(false);
              }}
              className="group flex items-center justify-between rounded-2xl border border-sky-200 bg-gradient-to-br from-white via-white to-sky-50 px-5 py-4 text-left shadow-sm hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md active:translate-y-0 transition-all"
            >
              <div>
                <p className="text-xs font-bold text-[#0369A1] uppercase tracking-wide">
                  Total Rapat Hari Ini
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {summaryStats.todayTotal}
                  </span>
                  <span className="text-xs text-slate-600">
                    Serbaguna 1 ({summaryStats.r1TodayCount}) · Serbaguna 2 ({summaryStats.r2TodayCount})
                  </span>
                </div>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0284C7] to-[#06B6D4] text-white shadow-sm group-hover:scale-105 transition-transform">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </div>
            </button>

            {/* Kartu 2: Sedang Berlangsung / Berikutnya (Klik untuk fokus agenda aktif/mendatang) */}
            <button
              type="button"
              onClick={() => {
                setShowAllDates(false);
                setSelectedDate(todayStr);
                setHideCompleted((prev) => !prev);
              }}
              className="group flex items-center justify-between rounded-2xl border border-amber-200 bg-gradient-to-br from-white via-white to-amber-50/80 px-5 py-4 text-left shadow-sm hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md active:translate-y-0 transition-all"
            >
              <div className="min-w-0 pr-3">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wide">
                  Sedang Berlangsung / Berikutnya
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {summaryStats.ongoingCount} Aktif
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    · {summaryStats.availableRoomsCount}/2 Ruang Tersedia
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-600">
                  {summaryStats.nextUpcoming
                    ? `Berikutnya: ${summaryStats.nextUpcoming.startTime} (${summaryStats.nextUpcoming.room.replace('Ruang Rapat ', '')})`
                    : 'Tidak ada jadwal berikutnya hari ini'}
                </p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm group-hover:scale-105 transition-transform">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
            </button>
          </div>

            {/* Bar Kontrol Filter Tanggal & Sinkronkan Sekarang */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Navigasi Tanggal Sebelumnya / Date Picker / Berikutnya */}
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllDates(false);
                      setSelectedDate((prev) => shiftDateString(prev, -1));
                    }}
                    title="Tanggal Sebelumnya"
                    aria-label="Tanggal Sebelumnya"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedDate(e.target.value);
                        setShowAllDates(false);
                      }
                    }}
                    aria-label="Pilih tanggal jadwal"
                    className="mx-1 bg-transparent px-2 font-mono text-xs font-semibold tabular-nums text-slate-800 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setShowAllDates(false);
                      setSelectedDate((prev) => shiftDateString(prev, 1));
                    }}
                    title="Tanggal Berikutnya"
                    aria-label="Tanggal Berikutnya"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowAllDates(false);
                    setSelectedDate(todayStr);
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isViewingToday
                      ? 'bg-[#0284C7] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Hari Ini
                </button>

                <button
                  type="button"
                  onClick={() => setShowAllDates((prev) => !prev)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    showAllDates
                      ? 'bg-[#0369A1] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Semua Tanggal
                </button>

                <button
                  type="button"
                  onClick={() => setHideCompleted((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    hideCompleted
                      ? 'border-[#0284C7] bg-sky-50 text-[#0369A1]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Sembunyikan Selesai
                </button>

                {summaryStats.conflictCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyConflicts((prev) => !prev);
                      if (!onlyConflicts) setShowAllDates(true);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      onlyConflicts
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Jadwal Bentrok ({summaryStats.conflictCount})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-60 sm:flex-none">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari agenda atau bidang..."
                    aria-label="Cari agenda atau bidang"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:bg-white focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Hapus pencarian"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={isSyncing}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Notifikasi Sinkronisasi Manual */}
        {syncNotice && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs font-medium text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{syncNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              aria-label="Tutup notifikasi"
              className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Banner Panduan Singkat saat belum terhubung ke Google Sheets */}
        {!isLobbyMode && !sheetUrl && !isBannerDismissed && (
          <div className="flex flex-col gap-3 rounded-2xl border border-sky-200 bg-sky-50/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#0369A1]" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="text-sm font-bold text-slate-900">
                  Menampilkan Data Contoh — Hubungkan Google Sheets untuk Sinkronisasi Real-Time
                </p>
                <p className="mt-0.5">
                  Buka Google Sheets Anda, pilih{' '}
                  <span className="font-semibold text-slate-900">
                    File &gt; Bagikan &gt; Publikasikan ke web &gt; format CSV
                  </span>
                  , lalu klik <span className="font-semibold text-slate-900">Pengaturan Google Sheets</span> di kanan atas.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] whitespace-nowrap"
              >
                Hubungkan Google Sheets
              </button>
              <button
                type="button"
                onClick={() => setIsBannerDismissed(true)}
                aria-label="Tutup banner panduan"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-sky-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Banner Error / Peringatan CSV / Peringatan Konflik */}
        {syncError && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 text-xs text-red-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold">
                  {rawSheetBookings.length > 0
                    ? `Gagal Memperbarui Otomatis (Menampilkan Data Terakhir pukul ${formatClockTime(lastUpdated)})`
                    : 'Sinkronisasi Google Sheets Gagal'}
                </p>
                <p className="mt-0.5 text-red-800">{syncError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="shrink-0 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 whitespace-nowrap"
            >
              Periksa Pengaturan
            </button>
          </div>
        )}

        {!isLobbyMode && parseWarnings.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs text-amber-900">
            <p className="font-bold">
              Catatan Pembacaan Google Sheets ({parseWarnings.length} baris dilewati):
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {parseWarnings.slice(0, 3).map((warn, idx) => (
                <li key={idx}>{warn}</li>
              ))}
              {parseWarnings.length > 3 && (
                <li>...dan {parseWarnings.length - 3} baris lainnya memiliki format kolom belum sesuai.</li>
              )}
            </ul>
          </div>
        )}

        {!isLobbyMode &&
          !showAllDates &&
          processedBookings.length > 0 &&
          filteredBookings.length === 0 &&
          !searchQuery &&
          !onlyConflicts && (
            <div className="flex flex-col gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5 text-xs text-slate-800">
                <Info className="h-4 w-4 shrink-0 text-[#0369A1]" aria-hidden="true" />
                <span>
                  Ditemukan{' '}
                  <strong className="font-bold">
                    {new Set(processedBookings.map((b) => b.sourceKey ?? b.id)).size} agenda
                  </strong>{' '}
                  pada sumber data, namun tidak ada yang dijadwalkan untuk {selectedDateLabel}.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllDates(true)}
                className="shrink-0 rounded-xl bg-[#0284C7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1] whitespace-nowrap"
              >
                Tampilkan Semua Tanggal
              </button>
            </div>
          )}

        {summaryStats.conflictCount > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-300 bg-red-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-xs font-medium text-red-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>
                <strong className="font-bold">Peringatan Jadwal Bentrok!</strong> Ditemukan{' '}
                {summaryStats.conflictCount} agenda dengan waktu bertabrakan pada ruangan yang sama.
              </span>
            </div>
            {!isLobbyMode && (
              <button
                type="button"
                onClick={() => {
                  setShowAllDates(true);
                  setOnlyConflicts(true);
                }}
                className="shrink-0 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
              >
                Filter Jadwal Bentrok
              </button>
            )}
          </div>
        )}

        {/* LAYOUT UTAMA SIDE-BY-SIDE (2 KOLOM BERDAMPINGAN 50% / 50%) */}
        <div
          className={`grid grid-cols-1 ${
            isLobbyMode ? 'min-h-0 flex-1 gap-5 md:grid-cols-2 lg:gap-6' : 'gap-6 lg:grid-cols-2'
          }`}
        >
          {ROOMS.map((roomMeta) => {
            const roomBookings = filteredBookings.filter((b) => b.room === roomMeta.name);
            return (
              <RoomSchedulePanel
                key={roomMeta.name}
                roomMeta={roomMeta}
                roomBookings={roomBookings}
                allBookings={processedBookings}
                now={now}
                isLoadingInitial={Boolean(sheetUrl) && !hasLoadedSheetOnce && isSyncing}
                showDateColumn={showAllDates}
                selectedDateLabel={selectedDateLabel}
                isLobbyMode={isLobbyMode}
              />
            );
          })}
        </div>

        {/* Panduan Struktur Kolom (Disembunyikan otomatis pada mode Monitor Lobi) */}
        {!isLobbyMode && <IntegrationGuideSection />}
      </main>

      <GoogleSheetsModal
        isOpen={isModalOpen}
        currentUrl={sheetUrl}
        onClose={() => setIsModalOpen(false)}
        onConnect={handleConnectSheet}
        onDisconnect={handleDisconnectSheet}
      />
    </div>
  );
}
