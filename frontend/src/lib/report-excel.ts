// Pembangun berkas Excel (.xlsx) untuk ekspor laporan, sejajar dengan
// ekspor PDF (dialog cetak) dari data laporan yang sedang tampil.
//
// Pemetaan data -> baris dibuat sebagai fungsi murni di sini agar bisa
// diuji tanpa menyentuh pembuatan berkas. Pustaka SheetJS (xlsx) HANYA
// dimuat dinamis di dalam downloadReportExcel — yaitu saat guru benar-
// benar mengeklik ekspor Excel — supaya tidak masuk chunk utama dan
// tidak membebani halaman lain.
import type { AdminReportQuestionStatistic, AdminReportRow } from '@/types';
import { reportPrintDocumentTitle, reportPrintHeading, type ReportPrintMode } from '@/lib/report-print';

export type ReportExcelCell = string | number;

export interface ReportExcelSheetData {
  headers: string[];
  rows: ReportExcelCell[][];
}

// Kolom sama seperti tabel analisis per soal di layar; waktu rata-rata
// disimpan sebagai angka detik mentah (bukan teks "1m 05d") agar bisa
// dihitung lagi di Excel, jadi kepala kolomnya menyebut detik.
export const QUESTION_STATISTICS_EXCEL_HEADERS: string[] = [
  'Soal',
  'Topik',
  'Dijawab',
  'Benar',
  '% Benar',
  'Waktu rata-rata (detik)',
  'Kesimpulan',
];

// Kolom meniru persis templat cetak PDF Hasil Siswa: Siswa, Asesmen,
// Kelas, Nilai, Akurasi, Anti-cheat, Status.
export const STUDENT_RESULTS_EXCEL_HEADERS: string[] = [
  'Siswa',
  'Asesmen',
  'Kelas',
  'Nilai',
  'Akurasi (%)',
  'Anti-cheat (aktivitas)',
  'Status',
];

export function buildQuestionStatisticsSheetData(statistics: AdminReportQuestionStatistic[]): ReportExcelSheetData {
  return {
    headers: [...QUESTION_STATISTICS_EXCEL_HEADERS],
    rows: statistics.map((stat) => [
      stat.question_text,
      stat.topic_label,
      stat.answered_count,
      stat.correct_count,
      stat.correct_percent,
      stat.average_time_seconds,
      stat.difficulty_label,
    ]),
  };
}

export function buildStudentResultsSheetData(
  officialRows: AdminReportRow[],
  statusLabel: (status: AdminReportRow['status']) => string,
): ReportExcelSheetData {
  return {
    headers: [...STUDENT_RESULTS_EXCEL_HEADERS],
    rows: officialRows.map((row) => [
      `${row.participant_name} (${row.username})`,
      `${row.subject_label} · ${row.topic_label || 'Semua topik'}`,
      row.class_label || 'Tanpa kelas',
      row.final_score,
      row.accuracy,
      row.violation_count,
      statusLabel(row.status),
    ]),
  };
}

// Pola nama berkas sama dengan judul dokumen PDF, berakhiran .xlsx.
export function reportExcelFileName(mode: ReportPrintMode, schoolName: string | null | undefined): string {
  return `${reportPrintDocumentTitle(mode, schoolName)}.xlsx`;
}

export interface ReportExcelDownloadInput {
  mode: ReportPrintMode;
  schoolName: string | null | undefined;
  questionStatistics: AdminReportQuestionStatistic[];
  // Baris resmi (satu per siswa/asesmen) persis seperti yang tercetak
  // pada PDF Hasil Siswa — pemanggil mengambilnya dari grup laporan.
  studentRows: AdminReportRow[];
  statusLabel: (status: AdminReportRow['status']) => string;
}

export async function downloadReportExcel(input: ReportExcelDownloadInput): Promise<void> {
  const XLSX = await import('xlsx');
  const sheetData = input.mode === 'questions'
    ? buildQuestionStatisticsSheetData(input.questionStatistics)
    : buildStudentResultsSheetData(input.studentRows, input.statusLabel);
  const worksheet = XLSX.utils.aoa_to_sheet([sheetData.headers, ...sheetData.rows]);
  worksheet['!cols'] = input.mode === 'questions'
    ? [{ wch: 70 }, { wch: 24 }, { wch: 9 }, { wch: 8 }, { wch: 9 }, { wch: 22 }, { wch: 14 }]
    : [{ wch: 34 }, { wch: 36 }, { wch: 16 }, { wch: 8 }, { wch: 12 }, { wch: 20 }, { wch: 14 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, reportPrintHeading(input.mode));
  XLSX.writeFile(workbook, reportExcelFileName(input.mode, input.schoolName));
}
