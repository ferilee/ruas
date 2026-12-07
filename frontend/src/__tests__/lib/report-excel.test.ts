import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  buildQuestionStatisticsSheetData,
  buildStudentResultsSheetData,
  reportExcelFileName,
} from '@/lib/report-excel';
import type { AdminReportQuestionStatistic, AdminReportRow } from '@/types';

const statusLabel = (status: AdminReportRow['status']) => ({ completed: 'Selesai', in_progress: 'Berjalan', abandoned: 'Ditinggalkan' }[status]);

function makeStatistic(overrides: Partial<AdminReportQuestionStatistic> = {}): AdminReportQuestionStatistic {
  return {
    question_id: 21,
    question_text: 'Berapakah hasil dari 1/2 + 1/4?',
    topic_label: 'Pecahan',
    answered_count: 30,
    correct_count: 24,
    correct_percent: 80,
    average_time_seconds: 45.5,
    difficulty_label: 'Terkuasai',
    statement_statistics: null,
    ...overrides,
  };
}

function makeRow(overrides: Partial<AdminReportRow> = {}): AdminReportRow {
  return {
    attempt_id: 11,
    participant_id: 7,
    participant_code: 'SIS-007',
    participant_name: 'Budi Santoso',
    username: 'budi.santoso',
    subject_id: 3,
    subject_label: 'Matematika',
    class_id: 2,
    class_label: 'X IPA 1',
    assessment_type_id: 1,
    assessment_type_label: 'Ulangan Harian',
    topic_id: 5,
    topic_label: 'Pecahan',
    status: 'completed',
    total_questions: 10,
    answered_questions: 10,
    correct_count: 8,
    incorrect_count: 2,
    total_time_seconds: 420,
    accuracy: 80,
    violation_count: 1,
    integrity_penalty: 0,
    final_score: 85,
    started_at: '2026-06-01T01:00:00.000Z',
    completed_at: '2026-06-01T01:07:00.000Z',
    ...overrides,
  };
}

describe('report-excel: analisis per soal', () => {
  it('memakai kepala kolom yang sama seperti tabel di layar, dengan waktu dalam detik', () => {
    const sheet = buildQuestionStatisticsSheetData([makeStatistic()]);
    expect(sheet.headers).toEqual(['Soal', 'Topik', 'Dijawab', 'Benar', '% Benar', 'Waktu rata-rata (detik)', 'Kesimpulan']);
  });

  it('memetakan statistik soal menjadi baris dengan angka sebagai nilai numerik', () => {
    const sheet = buildQuestionStatisticsSheetData([
      makeStatistic(),
      makeStatistic({ question_id: 22, question_text: 'Soal kedua', answered_count: 28, correct_count: 7, correct_percent: 25, average_time_seconds: 92, difficulty_label: 'Perlu diulang' }),
    ]);
    expect(sheet.rows).toEqual([
      ['Berapakah hasil dari 1/2 + 1/4?', 'Pecahan', 30, 24, 80, 45.5, 'Terkuasai'],
      ['Soal kedua', 'Pecahan', 28, 7, 25, 92, 'Perlu diulang'],
    ]);
    const firstRow = sheet.rows[0];
    // Dijawab, Benar, % Benar, dan waktu rata-rata wajib numerik agar bisa dihitung di Excel.
    for (const index of [2, 3, 4, 5]) {
      expect(typeof firstRow[index]).toBe('number');
    }
    expect(typeof firstRow[0]).toBe('string');
    expect(typeof firstRow[6]).toBe('string');
  });

  it('menghasilkan sel bertipe angka (n) pada worksheet untuk kolom numerik', () => {
    const sheet = buildQuestionStatisticsSheetData([makeStatistic()]);
    const worksheet = XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows]);
    const cell = (row: number, column: number) => worksheet[XLSX.utils.encode_cell({ r: row, c: column })];
    expect(cell(1, 2)).toMatchObject({ t: 'n', v: 30 });
    expect(cell(1, 3)).toMatchObject({ t: 'n', v: 24 });
    expect(cell(1, 4)).toMatchObject({ t: 'n', v: 80 });
    expect(cell(1, 5)).toMatchObject({ t: 'n', v: 45.5 });
    expect(cell(1, 0).t).toBe('s');
    expect(cell(1, 6).t).toBe('s');
  });
});

describe('report-excel: hasil siswa', () => {
  it('memakai kepala kolom yang sama seperti PDF Hasil Siswa', () => {
    const sheet = buildStudentResultsSheetData([makeRow()], statusLabel);
    expect(sheet.headers).toEqual(['Siswa', 'Asesmen', 'Kelas', 'Nilai', 'Akurasi (%)', 'Anti-cheat (aktivitas)', 'Status']);
  });

  it('memetakan baris resmi siswa dengan nilai dan akurasi sebagai nilai numerik', () => {
    const sheet = buildStudentResultsSheetData([makeRow()], statusLabel);
    expect(sheet.rows).toEqual([
      ['Budi Santoso (budi.santoso)', 'Matematika · Pecahan', 'X IPA 1', 85, 80, 1, 'Selesai'],
    ]);
    const firstRow = sheet.rows[0];
    for (const index of [3, 4, 5]) {
      expect(typeof firstRow[index]).toBe('number');
    }
  });

  it('memakai label cadangan untuk topik dan kelas kosong, seperti templat cetak', () => {
    const sheet = buildStudentResultsSheetData([
      makeRow({ topic_label: null, class_label: null, status: 'in_progress' }),
    ], statusLabel);
    expect(sheet.rows[0][1]).toBe('Matematika · Semua topik');
    expect(sheet.rows[0][2]).toBe('Tanpa kelas');
    expect(sheet.rows[0][6]).toBe('Berjalan');
  });

  it('menghasilkan sel bertipe angka (n) pada worksheet untuk nilai, akurasi, dan anti-cheat', () => {
    const sheet = buildStudentResultsSheetData([makeRow()], statusLabel);
    const worksheet = XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows]);
    const cell = (row: number, column: number) => worksheet[XLSX.utils.encode_cell({ r: row, c: column })];
    expect(cell(1, 3)).toMatchObject({ t: 'n', v: 85 });
    expect(cell(1, 4)).toMatchObject({ t: 'n', v: 80 });
    expect(cell(1, 5)).toMatchObject({ t: 'n', v: 1 });
    expect(cell(1, 0).t).toBe('s');
    expect(cell(1, 6).t).toBe('s');
  });
});

describe('report-excel: nama berkas', () => {
  it('mengikuti pola judul dokumen PDF dengan akhiran .xlsx', () => {
    expect(reportExcelFileName('questions', 'SMK Negeri 1 Contoh')).toBe('Analisis per Soal — SMK Negeri 1 Contoh.xlsx');
    expect(reportExcelFileName('students', 'SMK Negeri 1 Contoh')).toBe('Hasil Siswa — SMK Negeri 1 Contoh.xlsx');
    expect(reportExcelFileName('questions', null)).toBe('Analisis per Soal.xlsx');
    expect(reportExcelFileName('students', undefined)).toBe('Hasil Siswa.xlsx');
  });
});
