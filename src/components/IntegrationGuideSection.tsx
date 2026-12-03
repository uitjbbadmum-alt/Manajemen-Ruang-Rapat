import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, FileSpreadsheet } from 'lucide-react';

const SAMPLE_CSV_HEADER =
  'Tanggal,Jam,Ruang Rapat,Kegiatan,Bidang / Pengguna,Durasi\n' +
  '2026-12-03,09:00,Ruang Rapat Serbaguna 1,Rapat Koordinasi Anggaran,Bidang Perencanaan & Keuangan,90 menit\n' +
  '2026-12-03,13:30,Ruang Rapat Serbaguna 2,Evaluasi Layanan Pelanggan,Bidang Pelayanan Umum,2 jam\n' +
  '2026-12-03,15:00,Ruang Rapat Serbaguna 1 & 2,Sosialisasi Keselamatan Ketenagalistrikan (Sekat Dibuka),Bidang K3L,120';

const COLUMN_SPECS = [
  {
    col: 'Kolom A',
    header: 'Tanggal',
    format: 'YYYY-MM-DD atau DD/MM/YYYY',
    example: '2026-12-03 atau 03/12/2026',
  },
  {
    col: 'Kolom B',
    header: 'Jam / Jam Mulai',
    format: 'HH:MM (format 24 jam)',
    example: '09:00 atau 13.30',
  },
  {
    col: 'Kolom C',
    header: 'Ruang Rapat',
    format: 'Ruang 1, Ruang 2, atau gabungan keduanya (sekat dibuka)',
    example: 'Ruang Rapat Serbaguna 1 & 2',
  },
  {
    col: 'Kolom D',
    header: 'Kegiatan',
    format: 'Nama agenda atau judul rapat',
    example: 'Rapat Koordinasi Triwulan',
  },
  {
    col: 'Kolom E',
    header: 'Bidang / Pengguna',
    format: 'Divisi atau penanggung jawab',
    example: 'Bidang Teknologi Informasi',
  },
  {
    col: 'Kolom F (Opsional)',
    header: 'Durasi',
    format: 'Tidak ditampilkan di layar; otomatis menghitung status Berlangsung / Selesai',
    example: '90 menit, 2 jam, 120, atau 01:30',
  },
] as const;

export function IntegrationGuideSection() {
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_CSV_HEADER);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API tidak tersedia
    }
  };

  return (
    <section
      id="panduan"
      aria-labelledby="heading-panduan"
      className="rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-[#0369A1]">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id="heading-panduan" className="text-sm font-bold text-slate-900">
              Panduan Format Kolom Google Sheets (Kolom A–F)
            </h2>
            <p className="text-xs text-slate-500">
              Urutan kolom: Tanggal, Jam, Ruang Rapat (&ldquo;1 &amp; 2&rdquo; jika sekat dibuka), Kegiatan, Bidang / Pengguna, serta Durasi (opsional untuk hitung status otomatis).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Contoh Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Salin Contoh CSV
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            {isExpanded ? (
              <>
                Tutup Detail
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                Lihat Struktur Kolom
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-slate-200 px-6 py-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th scope="col" className="py-2.5 pr-4 whitespace-nowrap">Posisi</th>
                <th scope="col" className="py-2.5 pr-4 whitespace-nowrap">Nama Header</th>
                <th scope="col" className="py-2.5 pr-4 whitespace-nowrap">Format yang Diterima</th>
                <th scope="col" className="py-2.5 whitespace-nowrap">Contoh Isian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COLUMN_SPECS.map((spec) => (
                <tr key={spec.col}>
                  <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#0369A1] whitespace-nowrap">
                    {spec.col}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                    {spec.header}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600">{spec.format}</td>
                  <td className="py-2.5 font-mono text-xs text-slate-700">{spec.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
