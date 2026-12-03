import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Unlink,
  X,
} from 'lucide-react';
import { convertGoogleSheetsUrl } from '../utils/sheets';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  currentUrl: string;
  onClose: () => void;
  onConnect: (sheetUrl: string) => Promise<{ ok: boolean; error?: string; rowCount?: number }>;
  onDisconnect: () => void;
}

export function GoogleSheetsModal({
  isOpen,
  currentUrl,
  onClose,
  onConnect,
  onDisconnect,
}: GoogleSheetsModalProps) {
  const [inputUrl, setInputUrl] = useState(currentUrl);
  const [isTesting, setIsTesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setInputUrl(currentUrl);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, currentUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isTesting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isTesting, onClose]);

  const convertedPreview = useMemo(() => convertGoogleSheetsUrl(inputUrl), [inputUrl]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmed = inputUrl.trim();
    if (!trimmed) {
      setErrorMsg('Harap masukkan tautan Google Sheets terlebih dahulu.');
      return;
    }

    if (!convertGoogleSheetsUrl(trimmed)) {
      setErrorMsg(
        'Tautan tidak dikenali sebagai URL Google Sheets yang valid. Pastikan tautan dimulai dengan https://docs.google.com/spreadsheets/...'
      );
      return;
    }

    setIsTesting(true);
    const result = await onConnect(trimmed);
    setIsTesting(false);

    if (!result.ok) {
      setErrorMsg(result.error || 'Gagal menghubungkan ke Google Sheets.');
      return;
    }

    setSuccessMsg(
      `Berhasil terhubung! Ditemukan ${result.rowCount ?? 0} jadwal rapat. Sinkronisasi otomatis setiap 10 detik telah aktif.`
    );
    window.setTimeout(() => {
      onClose();
    }, 900);
  };

  const handleUseDemo = () => {
    onDisconnect();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-sheets-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isTesting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header Modal */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-[#0369A1]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="modal-sheets-title" className="text-lg font-bold text-slate-900">
                Pengaturan Sumber Data Google Sheets
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Hubungkan spreadsheet jadwal untuk pembaruan otomatis setiap 10 detik.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isTesting}
            aria-label="Tutup jendela pengaturan"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form Input URL */}
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div>
            <label htmlFor="google-sheets-url" className="block text-sm font-semibold text-slate-900">
              Tautan Google Sheets (Link Biasa atau Publish-to-Web CSV)
            </label>
            <input
              id="google-sheets-url"
              type="url"
              value={inputUrl}
              onChange={(e) => {
                setInputUrl(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:bg-white focus:ring-2 focus:ring-[#0284C7]/20 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Tautan disimpan secara lokal di browser Anda (localStorage).
            </p>
          </div>

          {convertedPreview && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Endpoint CSV Terdeteksi ({convertedPreview.displayMode === 'publish' ? 'Publikasi Web' : 'Tautan Standar'})
                </span>
                <a
                  href={convertedPreview.primaryCsvUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
                >
                  Uji Unduh CSV
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <p className="mt-1.5 break-all font-mono text-[11px] text-slate-600">
                {convertedPreview.primaryCsvUrl}
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <h3 className="text-xs font-bold text-slate-900">
              Panduan Menghubungkan Google Sheets
            </h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
              <li>
                Siapkan kolom{' '}
                <span className="font-semibold text-slate-800">
                  Tanggal, Jam (atau Jam Mulai), Ruang Rapat, Kegiatan, Bidang / Pengguna
                </span>
                , serta kolom opsional <span className="font-semibold text-slate-800">Durasi</span> (misal{' '}
                <span className="font-mono">90 menit</span> atau <span className="font-mono">2 jam</span>; tidak ditampilkan di layar, tetapi dipakai otomatis menghitung status{' '}
                <span className="font-medium text-slate-800">Sedang Berlangsung / Selesai</span>). Untuk rapat dengan sekat dibuka, isi kolom Ruang Rapat dengan{' '}
                <span className="font-semibold text-slate-800">Ruang Rapat Serbaguna 1 &amp; 2</span>.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Tautan Standar (Pembaruan Instan):</span> Klik tombol{' '}
                <span className="font-medium text-slate-800">Bagikan</span> di kanan atas, ubah Akses Umum menjadi{' '}
                <span className="font-medium text-slate-800">Siapa saja yang memiliki link (Pelihat)</span>, lalu salin
                tautan browser. Perubahan di Google Sheets langsung terbaca dalam beberapa detik.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Alternatif Publikasi CSV:</span> Buka{' '}
                <span className="font-medium text-slate-800">File &gt; Bagikan &gt; Publikasikan ke web</span>,
                pilih format <span className="font-medium text-slate-800">Nilai yang dipisahkan koma (.csv)</span>, lalu salin tautannya (catatan: Google menerapkan jeda cache 1–5 menit pada tautan publikasi web).
              </li>
            </ol>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {currentUrl && (
                <button
                  type="button"
                  onClick={handleUseDemo}
                  disabled={isTesting}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
                >
                  <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                  Putuskan &amp; Data Contoh
                </button>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onClose}
                disabled={isTesting}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isTesting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Memverifikasi...
                  </>
                ) : (
                  'Simpan & Hubungkan'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
