import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  MapPin,
} from 'lucide-react';
import type { ProcessedBooking, RoomName } from '../types/meeting';
import {
  formatIndonesianDate,
  formatIndonesianDateParts,
  getNowMinutes,
  getRoomLiveStatus,
} from '../utils/schedule';

interface RoomSchedulePanelProps {
  roomMeta: {
    name: RoomName;
    shortName: string;
    location: string;
    capacity: number;
    facilities: string;
  };
  roomBookings: ProcessedBooking[];
  allBookings: ProcessedBooking[];
  now: Date;
  isLoadingInitial: boolean;
  showDateColumn: boolean;
  selectedDateLabel: string;
  isLobbyMode?: boolean;
}

interface LobbyPreset {
  headerBox: string;
  iconBox: string;
  icon: string;
  roomTitle: string;
  liveBadge: string;
  liveBadgeIcon: string;
  statusBox: string;
  activeTitle: string;
  activeTime: string;
  activeDept: string;
  availText: string;
  nextText: string;
  nextTime: string;
  subHeader: string;
  subTitle: string;
  subDesc: string;
  showSubDesc: boolean;
  countBadge: string;
  thRow: string;
  thPadY: string;
  tdPadY: string;
  padLeft: string;
  padRight: string;
  timeCell: string;
  dateCell: string;
  dateDay: string;
  dateCard: string;
  dateGap: string;
  activityCell: string;
  deptCell: string;
  badgeCls: string;
  completedBadgeCls: string;
  badgeIcon: string;
  conflictNote: string;
  inlineDept: boolean;
}

const LOBBY_DENSITY_PRESETS: LobbyPreset[] = [
  // Tier 0: Ekstra Besar (1-4 agenda)
  {
    headerBox: 'px-7 py-5',
    iconBox: 'h-14 w-14',
    icon: 'h-7 w-7',
    roomTitle: 'text-2xl font-extrabold sm:text-3xl xl:text-4xl',
    liveBadge: 'px-5 py-2 text-base font-black xl:text-lg',
    liveBadgeIcon: 'h-5 w-5',
    statusBox: 'mt-4 border-2 px-5 py-4',
    activeTitle: 'text-xl font-black leading-snug xl:text-2xl',
    activeTime: 'px-3.5 py-1 text-lg font-extrabold xl:text-xl',
    activeDept: 'text-base font-extrabold xl:text-lg',
    availText: 'text-lg font-black xl:text-xl',
    nextText: 'text-base font-extrabold xl:text-lg',
    nextTime: 'text-lg font-extrabold xl:text-xl',
    subHeader: 'px-7 py-3.5',
    subTitle: 'text-xl font-extrabold xl:text-2xl',
    subDesc: 'text-sm font-bold xl:text-base',
    showSubDesc: true,
    countBadge: 'px-4 py-1.5 text-base font-extrabold xl:text-lg',
    thRow: 'text-sm font-extrabold tracking-wide text-slate-700 uppercase xl:text-base',
    thPadY: 'py-3.5',
    tdPadY: 'py-5',
    padLeft: 'pl-7',
    padRight: 'pr-7',
    timeCell: 'text-xl font-extrabold xl:text-2xl',
    dateCell: 'text-sm font-extrabold xl:text-base',
    dateDay: 'text-base font-black xl:text-lg',
    dateCard: 'min-w-[148px] px-3.5 py-2',
    dateGap: 'pr-7',
    activityCell: 'text-lg font-black leading-snug xl:text-2xl',
    deptCell: 'mt-1 text-base font-extrabold text-slate-700 xl:text-lg',
    badgeCls: 'px-4 py-2 text-sm font-black xl:text-base',
    completedBadgeCls: 'px-4 py-2 text-sm font-extrabold xl:text-base',
    badgeIcon: 'h-5 w-5',
    conflictNote: 'mt-1 text-base font-extrabold',
    inlineDept: false,
  },
  // Tier 1: Besar (5-6 agenda)
  {
    headerBox: 'px-6 py-4',
    iconBox: 'h-12 w-12',
    icon: 'h-6 w-6',
    roomTitle: 'text-2xl font-extrabold xl:text-3xl',
    liveBadge: 'px-4 py-1.5 text-sm font-black xl:text-base',
    liveBadgeIcon: 'h-4 w-4',
    statusBox: 'mt-3 border-2 px-5 py-3',
    activeTitle: 'text-lg font-black leading-snug xl:text-xl',
    activeTime: 'px-3 py-0.5 text-base font-extrabold xl:text-lg',
    activeDept: 'text-sm font-extrabold xl:text-base',
    availText: 'text-base font-black xl:text-lg',
    nextText: 'text-sm font-extrabold xl:text-base',
    nextTime: 'text-base font-extrabold xl:text-lg',
    subHeader: 'px-6 py-3',
    subTitle: 'text-lg font-extrabold xl:text-xl',
    subDesc: 'text-xs font-bold xl:text-sm',
    showSubDesc: true,
    countBadge: 'px-3.5 py-1 text-sm font-extrabold xl:text-base',
    thRow: 'text-xs font-extrabold tracking-wide text-slate-700 uppercase xl:text-sm',
    thPadY: 'py-3',
    tdPadY: 'py-3.5',
    padLeft: 'pl-6',
    padRight: 'pr-6',
    timeCell: 'text-lg font-extrabold xl:text-xl',
    dateCell: 'text-xs font-extrabold xl:text-sm',
    dateDay: 'text-sm font-black xl:text-base',
    dateCard: 'min-w-[136px] px-3 py-1.5',
    dateGap: 'pr-6',
    activityCell: 'text-base font-black leading-snug xl:text-xl',
    deptCell: 'mt-0.5 text-sm font-extrabold text-slate-700 xl:text-base',
    badgeCls: 'px-3.5 py-1.5 text-xs font-black xl:text-sm',
    completedBadgeCls: 'px-3.5 py-1.5 text-xs font-extrabold xl:text-sm',
    badgeIcon: 'h-4 w-4',
    conflictNote: 'mt-1 text-sm font-extrabold',
    inlineDept: false,
  },
  // Tier 2: Sedang-Besar (7-9 agenda)
  {
    headerBox: 'px-6 py-3.5',
    iconBox: 'h-11 w-11',
    icon: 'h-5 w-5',
    roomTitle: 'text-xl font-extrabold xl:text-2xl',
    liveBadge: 'px-3.5 py-1.5 text-sm font-black',
    liveBadgeIcon: 'h-4 w-4',
    statusBox: 'mt-2.5 border px-4 py-2.5',
    activeTitle: 'text-base font-black leading-snug xl:text-lg',
    activeTime: 'px-2.5 py-0.5 text-sm font-extrabold xl:text-base',
    activeDept: 'text-xs font-extrabold xl:text-sm',
    availText: 'text-sm font-black xl:text-base',
    nextText: 'text-xs font-extrabold xl:text-sm',
    nextTime: 'text-sm font-extrabold xl:text-base',
    subHeader: 'px-6 py-2',
    subTitle: 'text-base font-extrabold xl:text-lg',
    subDesc: '',
    showSubDesc: false,
    countBadge: 'px-3 py-1 text-xs font-extrabold xl:text-sm',
    thRow: 'text-xs font-extrabold tracking-wide text-slate-700 uppercase',
    thPadY: 'py-2.5',
    tdPadY: 'py-2.5',
    padLeft: 'pl-6',
    padRight: 'pr-6',
    timeCell: 'text-base font-extrabold xl:text-lg',
    dateCell: 'text-xs font-bold',
    dateDay: 'text-xs font-black xl:text-sm',
    dateCard: 'min-w-[126px] px-3 py-1.5',
    dateGap: 'pr-6',
    activityCell: 'text-sm font-black leading-snug xl:text-lg',
    deptCell: 'mt-0.5 text-xs font-extrabold text-slate-700 xl:text-sm',
    badgeCls: 'px-3 py-1 text-xs font-black',
    completedBadgeCls: 'px-3 py-1 text-xs font-extrabold',
    badgeIcon: 'h-3.5 w-3.5',
    conflictNote: 'mt-0.5 text-xs font-extrabold',
    inlineDept: false,
  },
  // Tier 3: Kompak Tebal (10-12 agenda)
  {
    headerBox: 'px-5 py-3',
    iconBox: 'h-9 w-9',
    icon: 'h-5 w-5',
    roomTitle: 'text-lg font-extrabold xl:text-xl',
    liveBadge: 'px-3 py-1 text-xs font-black xl:text-sm',
    liveBadgeIcon: 'h-3.5 w-3.5',
    statusBox: 'mt-2 border px-3.5 py-2',
    activeTitle: 'text-sm font-black leading-tight xl:text-base',
    activeTime: 'px-2 py-0.5 text-xs font-extrabold xl:text-sm',
    activeDept: 'text-xs font-bold',
    availText: 'text-xs font-black xl:text-sm',
    nextText: 'text-xs font-bold',
    nextTime: 'text-xs font-extrabold xl:text-sm',
    subHeader: 'px-5 py-1.5',
    subTitle: 'text-sm font-extrabold xl:text-base',
    subDesc: '',
    showSubDesc: false,
    countBadge: 'px-2.5 py-0.5 text-xs font-extrabold',
    thRow: 'text-[11px] font-extrabold tracking-wide text-slate-700 uppercase',
    thPadY: 'py-2',
    tdPadY: 'py-1.5',
    padLeft: 'pl-5',
    padRight: 'pr-5',
    timeCell: 'text-sm font-extrabold xl:text-base',
    dateCell: 'text-[11px] font-bold',
    dateDay: 'text-xs font-black',
    dateCard: 'min-w-[116px] px-2.5 py-1',
    dateGap: 'pr-5',
    activityCell: 'text-xs font-black leading-tight xl:text-base',
    deptCell: 'mt-0.5 text-[11px] font-bold text-slate-700 xl:text-xs',
    badgeCls: 'px-2.5 py-1 text-[11px] font-black xl:text-xs',
    completedBadgeCls: 'px-2.5 py-1 text-[11px] font-extrabold xl:text-xs',
    badgeIcon: 'h-3.5 w-3.5',
    conflictNote: 'mt-0.5 text-[11px] font-extrabold',
    inlineDept: false,
  },
  // Tier 4: Padat Tebal (13-16 agenda)
  {
    headerBox: 'px-4 py-2.5',
    iconBox: 'h-8 w-8',
    icon: 'h-4 w-4',
    roomTitle: 'text-base font-extrabold xl:text-lg',
    liveBadge: 'px-2.5 py-1 text-xs font-black',
    liveBadgeIcon: 'h-3.5 w-3.5',
    statusBox: 'mt-1.5 border px-3 py-1.5',
    activeTitle: 'text-xs font-black leading-tight xl:text-sm',
    activeTime: 'px-2 py-0.5 text-xs font-extrabold',
    activeDept: 'text-[11px] font-bold',
    availText: 'text-xs font-extrabold',
    nextText: 'text-[11px] font-bold',
    nextTime: 'text-xs font-extrabold',
    subHeader: 'px-4 py-1.5',
    subTitle: 'text-xs font-extrabold xl:text-sm',
    subDesc: '',
    showSubDesc: false,
    countBadge: 'px-2 py-0.5 text-[11px] font-extrabold',
    thRow: 'text-[11px] font-extrabold tracking-wide text-slate-700 uppercase',
    thPadY: 'py-1.5',
    tdPadY: 'py-1',
    padLeft: 'pl-4',
    padRight: 'pr-4',
    timeCell: 'text-xs font-extrabold xl:text-sm',
    dateCell: 'text-[10px] font-bold',
    dateDay: 'text-[11px] font-black',
    dateCard: 'min-w-[106px] px-2 py-0.5',
    dateGap: 'pr-5',
    activityCell: 'text-xs font-black leading-tight xl:text-sm',
    deptCell: 'text-[11px] font-bold leading-tight text-slate-700',
    badgeCls: 'px-2 py-0.5 text-[11px] font-black',
    completedBadgeCls: 'px-2 py-0.5 text-[11px] font-extrabold',
    badgeIcon: 'h-3 w-3',
    conflictNote: 'text-[10px] font-extrabold leading-tight',
    inlineDept: false,
  },
  // Tier 5: Sangat Padat (17-22 agenda, bidang sejajar agar hemat tinggi baris)
  {
    headerBox: 'px-4 py-2',
    iconBox: 'h-8 w-8',
    icon: 'h-4 w-4',
    roomTitle: 'text-sm font-extrabold xl:text-base',
    liveBadge: 'px-2.5 py-0.5 text-[11px] font-black',
    liveBadgeIcon: 'h-3 w-3',
    statusBox: 'mt-1.5 border px-2.5 py-1',
    activeTitle: 'text-xs font-black leading-tight',
    activeTime: 'px-1.5 py-0.5 text-[11px] font-extrabold',
    activeDept: 'text-[10px] font-bold',
    availText: 'text-[11px] font-extrabold',
    nextText: 'text-[10px] font-bold',
    nextTime: 'text-[11px] font-extrabold',
    subHeader: 'px-4 py-1',
    subTitle: 'text-xs font-extrabold',
    subDesc: '',
    showSubDesc: false,
    countBadge: 'px-2 py-0.5 text-[10px] font-extrabold',
    thRow: 'text-[10px] font-extrabold tracking-wide text-slate-700 uppercase',
    thPadY: 'py-1',
    tdPadY: 'py-1',
    padLeft: 'pl-4',
    padRight: 'pr-4',
    timeCell: 'text-xs font-extrabold',
    dateCell: 'text-[10px] font-bold',
    dateDay: 'text-[10px] font-black',
    dateCard: 'min-w-[98px] px-2 py-0.5',
    dateGap: 'pr-4',
    activityCell: 'text-xs font-black leading-tight',
    deptCell: 'text-[11px] font-bold leading-tight text-slate-700',
    badgeCls: 'px-2 py-0.5 text-[10px] font-black',
    completedBadgeCls: 'px-2 py-0.5 text-[10px] font-extrabold',
    badgeIcon: 'h-3 w-3',
    conflictNote: 'text-[10px] font-extrabold leading-tight',
    inlineDept: true,
  },
  // Tier 6: Ekstra Padat (23+ agenda, 1 baris ringkas per agenda tanpa scroll)
  {
    headerBox: 'px-4 py-1.5',
    iconBox: 'h-7 w-7',
    icon: 'h-4 w-4',
    roomTitle: 'text-sm font-extrabold',
    liveBadge: 'px-2 py-0.5 text-[10px] font-black',
    liveBadgeIcon: 'h-3 w-3',
    statusBox: 'mt-1 border px-2.5 py-1',
    activeTitle: 'text-[11px] font-black leading-tight',
    activeTime: 'px-1.5 py-0 text-[10px] font-extrabold',
    activeDept: 'text-[10px] font-bold',
    availText: 'text-[11px] font-extrabold',
    nextText: 'text-[10px] font-bold',
    nextTime: 'text-[11px] font-extrabold',
    subHeader: 'px-4 py-1',
    subTitle: 'text-[11px] font-extrabold',
    subDesc: '',
    showSubDesc: false,
    countBadge: 'px-2 py-0 text-[10px] font-extrabold',
    thRow: 'text-[10px] font-extrabold tracking-wide text-slate-700 uppercase',
    thPadY: 'py-1',
    tdPadY: 'py-0.5',
    padLeft: 'pl-4',
    padRight: 'pr-4',
    timeCell: 'text-[11px] font-extrabold',
    dateCell: 'text-[9px] font-bold',
    dateDay: 'text-[10px] font-black',
    dateCard: 'min-w-[92px] px-1.5 py-0.5',
    dateGap: 'pr-4',
    activityCell: 'text-[11px] font-black leading-tight',
    deptCell: 'text-[10px] font-bold leading-tight text-slate-700',
    badgeCls: 'px-1.5 py-0.5 text-[10px] font-black',
    completedBadgeCls: 'px-1.5 py-0.5 text-[10px] font-extrabold',
    badgeIcon: 'h-2.5 w-2.5',
    conflictNote: 'text-[9px] font-extrabold leading-none',
    inlineDept: true,
  },
];

const MAX_LOBBY_TIER = LOBBY_DENSITY_PRESETS.length - 1;

export function RoomSchedulePanel({
  roomMeta,
  roomBookings,
  allBookings,
  now,
  isLoadingInitial,
  showDateColumn,
  selectedDateLabel,
  isLobbyMode = false,
}: RoomSchedulePanelProps) {
  const live = getRoomLiveStatus(roomMeta.name, allBookings, now);
  const primaryActive = live.activeBookings[0] ?? null;
  const nowMinutes = getNowMinutes(now);
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const [lobbyTier, setLobbyTier] = useState(0);

  const isRoomOne = roomMeta.name === 'Ruang Rapat Serbaguna 1';
  const minutesUntilNext = live.nextBookingToday
    ? live.nextBookingToday.startMinutes - nowMinutes
    : null;

  // Mulai ulang dari ukuran terbesar setiap kali jadwal berubah atau Mode Lobi diaktifkan
  useLayoutEffect(() => {
    setLobbyTier(0);
  }, [isLobbyMode, roomBookings, showDateColumn]);

  // Perkecil skala font & spasi secara bertahap sebelum layar dilukis jika jadwal melebihi tinggi kotak
  useLayoutEffect(() => {
    if (!isLobbyMode) return;
    const el = tableContainerRef.current;
    if (!el) return;

    if (el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 2 && lobbyTier < MAX_LOBBY_TIER) {
      setLobbyTier((prev) => Math.min(MAX_LOBBY_TIER, prev + 1));
    }
  }, [isLobbyMode, lobbyTier, roomBookings, showDateColumn, live.isOccupied, primaryActive?.id]);

  // Hitung ulang skala otomatis apabila ukuran layar/jendela monitor berubah
  useEffect(() => {
    if (!isLobbyMode) return;
    const el = tableContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let prevWidth = el.clientWidth;
    let prevHeight = el.clientHeight;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (Math.abs(width - prevWidth) > 4 || Math.abs(height - prevHeight) > 4) {
        prevWidth = width;
        prevHeight = height;
        setLobbyTier(0);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, [isLobbyMode]);

  const preset = LOBBY_DENSITY_PRESETS[lobbyTier];

  const handleCopyBooking = async (item: ProcessedBooking) => {
    const info = `${item.room} | ${formatIndonesianDate(item.date)} Pukul ${item.startTime} | ${item.activity} (${item.department})`;
    try {
      await navigator.clipboard.writeText(info);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API tidak tersedia
    }
  };

  return (
    <section
      aria-label={roomMeta.name}
      className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md ${
        isLobbyMode ? 'h-full min-h-0 shadow-md' : ''
      }`}
    >
      {/* Header Card Ruangan Berwarna */}
      <div
        className={`shrink-0 border-b border-slate-200 ${
          isLobbyMode ? preset.headerBox : 'px-6 py-5'
        } ${
          isRoomOne
            ? 'bg-gradient-to-r from-sky-50/90 via-white to-cyan-50/50'
            : 'bg-gradient-to-r from-teal-50/80 via-white to-indigo-50/50'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
                isLobbyMode ? preset.iconBox : 'h-11 w-11'
              } ${
                isRoomOne
                  ? 'bg-gradient-to-br from-[#0284C7] to-[#0369A1]'
                  : 'bg-gradient-to-br from-[#0891B2] to-[#0E7490]'
              }`}
            >
              <Building2 className={isLobbyMode ? preset.icon : 'h-5 w-5'} aria-hidden="true" />
            </div>
            <div>
              <h2
                className={`uppercase tracking-tight text-slate-950 ${
                  isLobbyMode ? preset.roomTitle : 'text-lg font-bold sm:text-xl'
                }`}
              >
                {roomMeta.name}
              </h2>
            </div>
          </div>

          {live.isOccupied ? (
            <span
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-xs whitespace-nowrap ${
                isLobbyMode ? preset.liveBadge : 'px-3 py-1.5 text-xs font-bold'
              }`}
            >
              <Clock className={isLobbyMode ? preset.liveBadgeIcon : 'h-3.5 w-3.5'} aria-hidden="true" />
              Sedang Digunakan
            </span>
          ) : (
            <span
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-xs whitespace-nowrap ${
                isLobbyMode ? preset.liveBadge : 'px-3 py-1.5 text-xs font-bold'
              }`}
            >
              <CheckCircle2 className={isLobbyMode ? preset.liveBadgeIcon : 'h-3.5 w-3.5'} aria-hidden="true" />
              Ruangan Tersedia
            </span>
          )}
        </div>

        {/* Ringkasan Kondisi Ruangan Saat Ini */}
        <div
          className={`rounded-xl ${isLobbyMode ? preset.statusBox : 'mt-4 border px-4 py-3'} ${
            live.isOccupied
              ? 'border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50/70'
              : 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/60'
          }`}
        >
          {live.isOccupied && primaryActive ? (
            <div className={isLobbyMode && lobbyTier >= 3 ? 'space-y-0.5' : 'space-y-1.5'}>
              {live.activeBookings.length > 1 && (
                <div
                  className={`mb-1 flex items-center gap-1.5 text-red-700 ${
                    isLobbyMode ? preset.conflictNote : 'text-xs font-bold'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Jadwal Bentrok! {live.activeBookings.length} rapat berlangsung bersamaan saat ini.
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p
                  className={`text-slate-950 ${
                    isLobbyMode ? preset.activeTitle : 'text-sm font-bold'
                  }`}
                >
                  {primaryActive.activity}
                </p>
                <span
                  className={`rounded-md bg-orange-100 font-mono tabular-nums text-orange-950 ${
                    isLobbyMode ? preset.activeTime : 'px-2.5 py-0.5 text-xs font-bold'
                  }`}
                >
                  Mulai {primaryActive.startTime}
                </span>
              </div>
              <div
                className={`flex flex-wrap items-center gap-x-2 text-slate-800 ${
                  isLobbyMode ? preset.activeDept : 'text-xs font-medium'
                }`}
              >
                <span>{primaryActive.department}</span>
                {primaryActive.isCombinedRoom && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="font-black text-[#0369A1]">Sekat Dibuka (Ruang 1 &amp; 2)</span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={
                  isLobbyMode
                    ? `${preset.availText} text-emerald-950`
                    : 'text-xs font-semibold text-emerald-900'
                }
              >
                Ruangan kosong dan siap digunakan saat ini.
              </span>
              {live.nextBookingToday ? (
                <span className={isLobbyMode ? `${preset.nextText} text-slate-800` : 'text-xs text-slate-700'}>
                  {minutesUntilNext !== null && minutesUntilNext > 0 && minutesUntilNext <= 30 ? (
                    <span
                      className={`mr-1.5 rounded bg-amber-100 text-amber-950 ${
                        isLobbyMode ? 'px-2 py-0.5 font-black' : 'px-2 py-0.5 font-semibold'
                      }`}
                    >
                      Mulai dalam {minutesUntilNext} mnt
                    </span>
                  ) : (
                    'Berikutnya: '
                  )}
                  <span
                    className={`font-mono tabular-nums text-[#0369A1] ${
                      isLobbyMode ? preset.nextTime : 'font-bold'
                    }`}
                  >
                    {live.nextBookingToday.startTime}
                  </span>{' '}
                  · {live.nextBookingToday.activity}
                </span>
              ) : (
                <span className={isLobbyMode ? `${preset.nextText} text-slate-600` : 'text-xs text-slate-500'}>
                  Tidak ada agenda tersisa hari ini
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sub-header Daftar Agenda */}
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 ${
          isLobbyMode ? preset.subHeader : 'px-6 py-3.5'
        }`}
      >
        <div>
          <h3 className={`text-slate-950 ${isLobbyMode ? preset.subTitle : 'text-sm font-bold'}`}>
            Daftar Agenda Rapat
          </h3>
          {(!isLobbyMode || preset.showSubDesc) && (
            <p className={isLobbyMode ? `${preset.subDesc} text-slate-600` : 'text-xs text-slate-500'}>
              {isLobbyMode
                ? 'Status diperbarui otomatis mengikuti jam berjalan'
                : 'Klik baris agenda untuk melihat detail · Status diperbarui otomatis'}
            </p>
          )}
        </div>
        <span
          className={`rounded-md font-mono tabular-nums text-white ${
            isLobbyMode ? preset.countBadge : 'px-2.5 py-1 text-xs font-bold'
          } ${isRoomOne ? 'bg-[#0284C7]' : 'bg-[#0891B2]'}`}
        >
          {roomBookings.length} Agenda
        </span>
      </div>

      {/* Tabel Jadwal Interaktif (Pada Mode Lobi otomatis mengecil agar muat tanpa scroll) */}
      <div
        ref={tableContainerRef}
        className={`min-h-0 flex-1 ${isLobbyMode ? 'overflow-hidden' : ''}`}
      >
        {isLoadingInitial ? (
          <div className="divide-y divide-slate-100 p-6" aria-label="Memuat agenda rapat">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-3">
                <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
                <div className="h-6 w-24 animate-pulse rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : roomBookings.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-[#0284C7]">
              <Calendar className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className={`mt-3 text-slate-900 ${isLobbyMode ? 'text-2xl font-black' : 'text-sm font-bold'}`}>
              Belum Ada Agenda Rapat
            </p>
            <p className={`mt-1 max-w-md text-slate-600 ${isLobbyMode ? 'text-base font-bold' : 'text-xs'}`}>
              Tidak ada jadwal pemesanan untuk {roomMeta.shortName} pada {selectedDateLabel}.
            </p>
          </div>
        ) : (
          <>
            {/* Tabel Desktop / Monitor Lobi */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr
                    className={`border-b border-slate-200 bg-slate-50/70 ${
                      isLobbyMode ? preset.thRow : 'text-xs font-semibold text-slate-500'
                    }`}
                  >
                    {showDateColumn && (
                      <th
                        scope="col"
                        className={`whitespace-nowrap ${
                          isLobbyMode
                            ? `${preset.thPadY} ${preset.padLeft} ${preset.dateGap}`
                            : 'py-3.5 pl-6 pr-6'
                        }`}
                      >
                        Hari/Tanggal
                      </th>
                    )}
                    <th
                      scope="col"
                      className={`pr-3 whitespace-nowrap ${
                        showDateColumn ? 'pl-1' : isLobbyMode ? preset.padLeft : 'pl-6'
                      } ${isLobbyMode ? preset.thPadY : 'py-3.5'}`}
                    >
                      Jam
                    </th>
                    <th scope="col" className={`px-3 ${isLobbyMode ? preset.thPadY : 'py-3.5'}`}>
                      Kegiatan &amp; Bidang
                    </th>
                    <th
                      scope="col"
                      className={`pl-3 text-right whitespace-nowrap ${
                        isLobbyMode ? `${preset.thPadY} ${preset.padRight}` : 'py-3.5 pr-6'
                      }`}
                    >
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roomBookings.map((item) => {
                    const isCompleted = !item.hasConflict && item.timeStatus === 'Selesai';
                    const isExpanded = !isLobbyMode && expandedBookingId === item.id;
                    const dateParts = showDateColumn ? formatIndonesianDateParts(item.date) : null;
                    const rowClass = item.hasConflict
                      ? 'bg-red-50/85 hover:bg-red-100/70'
                      : item.timeStatus === 'Sedang Berlangsung'
                      ? 'bg-sky-50/90 hover:bg-sky-100/70'
                      : isCompleted
                      ? isLobbyMode
                        ? 'opacity-80'
                        : 'opacity-60 hover:bg-slate-50 hover:opacity-95'
                      : 'hover:bg-sky-50/40';

                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          if (!isLobbyMode) {
                            setExpandedBookingId((prev) => (prev === item.id ? null : item.id));
                          }
                        }}
                        className={`${isLobbyMode ? '' : 'cursor-pointer'} transition-all ${rowClass}`}
                      >
                        {showDateColumn && dateParts && (
                          <td
                            className={`align-top whitespace-nowrap ${
                              isLobbyMode
                                ? `${preset.tdPadY} ${preset.padLeft} ${preset.dateGap}`
                                : 'py-3 pl-6 pr-6'
                            }`}
                          >
                            <div
                              className={`inline-flex flex-col rounded-lg border border-slate-200/90 bg-slate-50/95 shadow-2xs ${
                                isLobbyMode ? preset.dateCard : 'min-w-[126px] px-3 py-1.5'
                              }`}
                            >
                              <span
                                className={`leading-tight text-slate-900 ${
                                  isLobbyMode ? preset.dateDay : 'text-xs font-bold'
                                }`}
                              >
                                {dateParts.dayName || '-'}
                              </span>
                              <span
                                className={`mt-0.5 font-mono leading-tight tabular-nums text-slate-600 ${
                                  isLobbyMode ? preset.dateCell : 'text-[11px] font-medium'
                                }`}
                              >
                                {dateParts.dateLabel}
                              </span>
                            </div>
                          </td>
                        )}
                        <td
                          className={`pr-3 align-top whitespace-nowrap ${
                            showDateColumn ? 'pl-1' : isLobbyMode ? preset.padLeft : 'pl-6'
                          } ${isLobbyMode ? preset.tdPadY : 'py-3.5'}`}
                        >
                          <div
                            className={`font-mono tabular-nums ${
                              isLobbyMode ? preset.timeCell : 'text-xs font-bold'
                            } ${
                              item.timeStatus === 'Sedang Berlangsung' && !item.hasConflict
                                ? 'text-[#0369A1]'
                                : 'text-slate-950'
                            }`}
                          >
                            {item.startTime}
                          </div>
                        </td>
                        <td className={`px-3 align-top ${isLobbyMode ? preset.tdPadY : 'py-3.5'}`}>
                          {isLobbyMode && preset.inlineDept ? (
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className={`${preset.activityCell} text-slate-950`}>
                                {item.activity}
                              </span>
                              <span className={preset.deptCell}>
                                · {item.department}
                                {item.isCombinedRoom && (
                                  <span className="font-black text-[#0284C7]">
                                    {' '}
                                    · Gabungan Ruang 1 &amp; 2
                                  </span>
                                )}
                              </span>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div
                                  className={
                                    isLobbyMode
                                      ? `${preset.activityCell} text-slate-950`
                                      : 'text-sm font-semibold text-slate-900'
                                  }
                                >
                                  {item.activity}
                                </div>
                                {!isLobbyMode &&
                                  (isExpanded ? (
                                    <ChevronUp className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                                  ))}
                              </div>
                              <div
                                className={`flex flex-wrap items-center gap-x-2 ${
                                  isLobbyMode ? preset.deptCell : 'mt-0.5 text-xs text-slate-600'
                                }`}
                              >
                                <span>{item.department}</span>
                                {item.isCombinedRoom && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300">·</span>
                                    <span
                                      className={
                                        isLobbyMode
                                          ? 'font-black text-[#0284C7]'
                                          : 'font-semibold text-[#0284C7]'
                                      }
                                    >
                                      Gabungan Ruang 1 &amp; 2
                                    </span>
                                  </>
                                )}
                              </div>
                            </>
                          )}

                          {item.hasConflict && item.conflictSummaries.length > 0 && (
                            <p
                              className={`text-red-700 ${
                                isLobbyMode ? preset.conflictNote : 'mt-1 text-xs font-medium'
                              }`}
                            >
                              Bentrok dengan: {item.conflictSummaries.join('; ')}
                            </p>
                          )}

                          {isExpanded && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-2xs"
                            >
                              <div className="space-y-1 text-slate-600">
                                <div className="flex items-center gap-1.5">
                                  <MapPin className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
                                  <span>
                                    {roomMeta.location} · {roomMeta.facilities}
                                  </span>
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  Tanggal: {formatIndonesianDate(item.date)} · Pukul {item.startTime}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyBooking(item)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-[#0369A1] hover:bg-sky-100 whitespace-nowrap"
                              >
                                {copiedId === item.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                    Info Tersalin
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    Salin Info Agenda
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                        <td
                          className={`pl-3 align-top text-right whitespace-nowrap ${
                            isLobbyMode ? `${preset.tdPadY} ${preset.padRight}` : 'py-3.5 pr-6'
                          }`}
                        >
                          <BookingStatusBadge
                            booking={item}
                            isLobbyMode={isLobbyMode}
                            preset={preset}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tampilan Daftar Mobile */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {roomBookings.map((item) => {
                const isCompleted = !item.hasConflict && item.timeStatus === 'Selesai';
                const isExpanded = !isLobbyMode && expandedBookingId === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!isLobbyMode) {
                        setExpandedBookingId((prev) => (prev === item.id ? null : item.id));
                      }
                    }}
                    className={`cursor-pointer px-5 py-4 transition-colors ${
                      item.hasConflict
                        ? 'bg-red-50/75'
                        : item.timeStatus === 'Sedang Berlangsung'
                        ? 'bg-sky-50/75'
                        : isCompleted
                        ? 'opacity-65'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-mono text-xs font-bold tabular-nums text-slate-900">
                        {item.startTime}
                      </div>
                      <BookingStatusBadge booking={item} isLobbyMode={false} preset={preset} />
                    </div>
                    {showDateColumn && (
                      <div className="mt-2 inline-flex min-w-[120px] flex-col rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
                        <span className="text-xs font-bold text-slate-900">
                          {formatIndonesianDateParts(item.date).dayName}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-600">
                          {formatIndonesianDateParts(item.date).dateLabel}
                        </span>
                      </div>
                    )}
                    <p className="mt-1.5 text-sm font-semibold text-slate-900">{item.activity}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                      <span>{item.department}</span>
                      {item.isCombinedRoom && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-semibold text-[#0284C7]">
                            Gabungan Ruang 1 &amp; 2
                          </span>
                        </>
                      )}
                    </div>
                    {item.hasConflict && item.conflictSummaries.length > 0 && (
                      <p className="mt-1.5 text-xs font-medium text-red-700">
                        Bentrok dengan: {item.conflictSummaries.join('; ')}
                      </p>
                    )}

                    {isExpanded && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <span className="text-slate-600">{roomMeta.location}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyBooking(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 font-semibold text-[#0369A1]"
                        >
                          {copiedId === item.id ? 'Tersalin' : 'Salin Info'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function BookingStatusBadge({
  booking,
  isLobbyMode,
  preset,
}: {
  booking: ProcessedBooking;
  isLobbyMode: boolean;
  preset: LobbyPreset;
}) {
  const sizeCls = isLobbyMode ? preset.badgeCls : 'px-2.5 py-1 text-xs font-bold';
  const iconCls = isLobbyMode ? preset.badgeIcon : 'h-3.5 w-3.5';

  if (booking.hasConflict) {
    return (
      <div className="inline-flex flex-col items-end gap-0.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-md bg-red-600 text-white shadow-2xs whitespace-nowrap ${sizeCls}`}
        >
          <AlertTriangle className={iconCls} aria-hidden="true" />
          Jadwal Bentrok!
        </span>
        {!preset.inlineDept && (
          <span className={isLobbyMode ? 'text-[11px] font-bold text-slate-600' : 'text-[11px] text-slate-500'}>
            {booking.timeStatus}
          </span>
        )}
      </div>
    );
  }

  if (booking.timeStatus === 'Sedang Berlangsung') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-2xs whitespace-nowrap ${sizeCls}`}
      >
        <Clock className={iconCls} aria-hidden="true" />
        Sedang Berlangsung
      </span>
    );
  }

  if (booking.timeStatus === 'Akan Datang') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-100/80 text-[#0369A1] whitespace-nowrap ${sizeCls}`}
      >
        <CalendarClock className={`${iconCls} text-[#0284C7]`} aria-hidden="true" />
        Akan Datang
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 whitespace-nowrap ${
        isLobbyMode ? preset.completedBadgeCls : 'px-2.5 py-1 text-xs font-medium text-slate-600'
      }`}
    >
      <Check className={`${iconCls} text-slate-500`} aria-hidden="true" />
      Selesai
    </span>
  );
}
