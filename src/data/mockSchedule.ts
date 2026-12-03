import type { RawBooking } from '../types/meeting';
import { getLocalDateString, getNowMinutes } from '../utils/schedule';
import { minutesToTimeString } from '../utils/sheets';

function addDays(base: Date, days: number): Date {
  const copy = new Date(base);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/**
 * Menghasilkan data contoh yang dinamis mengikuti tanggal dan jam saat ini,
 * agar kartu status real-time dan contoh deteksi "Jadwal Bentrok!" langsung terlihat rapi
 * sebelum pengguna menghubungkan Google Sheets mereka.
 */
export function buildDemoBookings(referenceDate: Date = new Date()): RawBooking[] {
  const today = getLocalDateString(referenceDate);
  const tomorrow = getLocalDateString(addDays(referenceDate, 1));
  const nowMins = getNowMinutes(referenceDate);

  // Tempatkan satu rapat aktif tepat pada jam saat ini di Serbaguna 1
  const activeStart = Math.max(7 * 60, Math.floor((nowMins - 20) / 15) * 15);
  const activeEnd = Math.min(22 * 60, activeStart + 90);

  // Jadwal berikutnya di Serbaguna 1 setelah rapat aktif
  const nextR1Start = Math.min(21 * 60, activeEnd + 30);
  const nextR1End = nextR1Start + 60;

  // Jadwal di Serbaguna 2: satu selesai lebih awal, satu akan datang, plus satu contoh bentrok hari ini
  const pastR2Start = Math.max(7 * 60, Math.min(9 * 60, activeStart - 120));
  const pastR2End = pastR2Start + 60;

  const upcomingR2Start = Math.min(20 * 60 + 30, Math.max(nowMins + 45, activeStart + 105));
  const upcomingR2End = upcomingR2Start + 90;

  // Contoh jadwal bentrok yang disengaja di Serbaguna 2 agar fitur peringatan bentrok langsung terlihat
  const conflictStart = upcomingR2Start + 30;
  const conflictEnd = conflictStart + 60;

  return [
    {
      id: 'demo-1',
      rowNumber: 2,
      date: today,
      startTime: minutesToTimeString(pastR2Start),
      endTime: minutesToTimeString(pastR2End),
      startMinutes: pastR2Start,
      endMinutes: pastR2End,
      durationMinutes: 60,
      room: 'Ruang Rapat Serbaguna 2',
      activity: 'Briefing Harian Tim Layanan Operasional',
      department: 'Bidang Pelayanan Umum',
    },
    {
      id: 'demo-2',
      rowNumber: 3,
      date: today,
      startTime: minutesToTimeString(activeStart),
      endTime: minutesToTimeString(activeEnd),
      startMinutes: activeStart,
      endMinutes: activeEnd,
      durationMinutes: activeEnd - activeStart,
      room: 'Ruang Rapat Serbaguna 1',
      activity: 'Rapat Koordinasi Evaluasi Anggaran Triwulan IV',
      department: 'Bidang Perencanaan & Keuangan',
    },
    {
      id: 'demo-3',
      rowNumber: 4,
      date: today,
      startTime: minutesToTimeString(nextR1Start),
      endTime: minutesToTimeString(nextR1End),
      startMinutes: nextR1Start,
      endMinutes: nextR1End,
      durationMinutes: 60,
      room: 'Ruang Rapat Serbaguna 1',
      activity: 'Pembahasan Arsitektur Sistem Kepegawaian Terpadu',
      department: 'Bidang Teknologi Informasi',
    },
    {
      id: 'demo-4',
      rowNumber: 5,
      date: today,
      startTime: minutesToTimeString(upcomingR2Start),
      endTime: minutesToTimeString(upcomingR2End),
      startMinutes: upcomingR2Start,
      endMinutes: upcomingR2End,
      durationMinutes: 90,
      room: 'Ruang Rapat Serbaguna 2',
      activity: 'Sosialisasi Standar Tata Kelola Kearsipan Digital',
      department: 'Bidang Kesekretariatan',
    },
    {
      id: 'demo-5',
      rowNumber: 6,
      date: today,
      startTime: minutesToTimeString(conflictStart),
      endTime: minutesToTimeString(conflictEnd),
      startMinutes: conflictStart,
      endMinutes: conflictEnd,
      durationMinutes: 60,
      room: 'Ruang Rapat Serbaguna 2',
      activity: 'Audiensi Mitra Pengadaan Infrastruktur Jaringan',
      department: 'Bidang Pengadaan & Aset',
    },
    {
      id: 'demo-6-r1',
      sourceKey: 'demo-6',
      rowNumber: 7,
      date: tomorrow,
      startTime: '09:00',
      endTime: '11:00',
      startMinutes: 9 * 60,
      endMinutes: 11 * 60,
      durationMinutes: 120,
      room: 'Ruang Rapat Serbaguna 1',
      isCombinedRoom: true,
      activity: 'Rapat Koordinasi Tahunan & Sosialisasi K3L (Sekat Dibuka)',
      department: 'Manajemen & Bidang K3L',
    },
    {
      id: 'demo-6-r2',
      sourceKey: 'demo-6',
      rowNumber: 7,
      date: tomorrow,
      startTime: '09:00',
      endTime: '11:00',
      startMinutes: 9 * 60,
      endMinutes: 11 * 60,
      durationMinutes: 120,
      room: 'Ruang Rapat Serbaguna 2',
      isCombinedRoom: true,
      activity: 'Rapat Koordinasi Tahunan & Sosialisasi K3L (Sekat Dibuka)',
      department: 'Manajemen & Bidang K3L',
    },
    {
      id: 'demo-7',
      rowNumber: 8,
      date: tomorrow,
      startTime: '13:30',
      endTime: '15:00',
      startMinutes: 13 * 60 + 30,
      endMinutes: 15 * 60,
      durationMinutes: 90,
      room: 'Ruang Rapat Serbaguna 2',
      activity: 'Pelatihan Internal Keamanan Informasi Pegawai',
      department: 'Bidang Sumber Daya Manusia',
    },
  ];
}
