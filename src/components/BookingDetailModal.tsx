import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Layers,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ProcessedBooking } from '../types/meeting';
import { formatIndonesianDate } from '../utils/schedule';

interface BookingDetailModalProps {
  booking: ProcessedBooking | null;
  onClose: () => void;
  onFilterByDepartment: (department: string) => void;
}

export function BookingDetailModal({
  booking,
  onClose,
  onFilterByDepartment,
}: BookingDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!booking) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [booking, onClose]);

  const handleCopySummary = async () => {
    if (!booking) return;
    const roomText = booking.isCombinedRoom
      ? 'Ruang Rapat Serbaguna 1 & 2 (Sekat Dibuka)'
      : booking.room;
    const text = [
      `*Informasi Jadwal Ruang Rapat*`,
      `Agenda: ${booking.activity}`,
      `Tanggal: ${formatIndonesianDate(booking.date)}`,
      `Jam: ${booking.startTime}`,
      `Ruangan: ${roomText}`,
      `Bidang / Pengguna: ${booking.department}`,
      `Status: ${booking.hasConflict ? 'Jadwal Bentrok!' : booking.timeStatus}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard tidak tersedia
    }
  };

  return (
    <AnimatePresence>
      {booking && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header Modal Berwarna Sesuai Status / Ruangan */}
            <div
              className={`border-b px-6 py-5 ${
                booking.hasConflict
                  ? 'border-red-200 bg-gradient-to-r from-rose-600 to-red-500 text-white'
                  : booking.room === 'Ruang Rapat Serbaguna 1'
                  ? 'border-sky-200 bg-gradient-to-r from-[#0369A1] to-[#0284C7] text-white'
                  : 'border-indigo-200 bg-gradient-to-r from-indigo-700 to-indigo-600 text-white'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase">
                    {booking.isCombinedRoom ? (
                      <>
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        Ruang Rapat Serbaguna 1 &amp; 2 (Sekat Dibuka)
                      </>
                    ) : (
                      <>
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {booking.room}
                      </>
                    )}
                  </span>
                  <h2 id="booking-detail-title" className="mt-2 text-lg font-bold leading-snug text-white">
                    {booking.activity}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup detail rapat"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition-colors"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Detail Konten */}
            <div className="space-y-4 p-6">
              {booking.hasConflict && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-red-800">Jadwal Bentrok Terdeteksi!</p>
                    <p className="mt-0.5">
                      Bertabrakan dengan: {booking.conflictSummaries.join('; ')}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
                    Tanggal
                  </div>
                  <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {formatIndonesianDate(booking.date)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
                    Jam Mulai
                  </div>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                    {booking.startTime}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-[#0284C7]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">Bidang / Pengguna</p>
                    <p className="text-sm font-bold text-slate-900">{booking.department}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onFilterByDepartment(booking.department);
                    onClose();
                  }}
                  className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0369A1] hover:bg-sky-100 transition-colors"
                >
                  Filter Bidang Ini
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-xs">
                <span className="font-medium text-slate-600">Status Saat Ini</span>
                {booking.hasConflict ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-100 px-2.5 py-1 font-bold text-red-800">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Jadwal Bentrok!
                  </span>
                ) : booking.timeStatus === 'Sedang Berlangsung' ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 font-bold text-orange-800">
                    <Clock className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                    Sedang Berlangsung
                  </span>
                ) : booking.timeStatus === 'Akan Datang' ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 font-bold text-[#0369A1]">
                    <CalendarClock className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
                    Akan Datang
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Selesai
                  </span>
                )}
              </div>
            </div>

            {/* Footer Aksi */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Info Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    Salin Info Rapat
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#0284C7] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] transition-colors"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
