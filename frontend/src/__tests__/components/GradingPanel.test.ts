import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import GradingPanel from '@/components/GradingPanel.vue';
import type { GradingQueueRow } from '@/types';

const { fetchGradingQueueMock, fetchGradingDetailMock, gradeEssayAnswerMock } = vi.hoisted(() => ({
  fetchGradingQueueMock: vi.fn(),
  fetchGradingDetailMock: vi.fn(),
  gradeEssayAnswerMock: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  fetchGradingQueue: fetchGradingQueueMock,
  fetchGradingDetail: fetchGradingDetailMock,
  gradeEssayAnswer: gradeEssayAnswerMock,
}));

function queueRow(partial: Partial<GradingQueueRow> & { attempt_id: number }): GradingQueueRow {
  return {
    participant_id: partial.attempt_id,
    participant_code: `P-${partial.attempt_id}`,
    participant_name: `Siswa ${partial.attempt_id}`,
    username: `siswa.${partial.attempt_id}`,
    subject_id: 7,
    subject_label: 'Koding dan Kecerdasan Artifisial',
    class_id: 3,
    class_label: '10 DKV A',
    assessment_type_id: 1,
    assessment_type_label: 'Asesmen Akhir Semester',
    topic_id: 11,
    topic_label: 'Berpikir Komputasional',
    status: 'completed',
    total_questions: 60,
    answered_questions: 60,
    correct_count: 40,
    incorrect_count: 20,
    total_time_seconds: 3600,
    accuracy: 67,
    violation_count: 0,
    integrity_penalty: 0,
    final_score: 70,
    started_at: '2026-12-04T01:00:00.000Z',
    completed_at: '2026-12-04T02:00:00.000Z',
    grading_pending_count: 6,
    ...partial,
  };
}

const initialQueue: GradingQueueRow[] = [
  queueRow({ attempt_id: 1, participant_name: 'Siswa Satu', class_label: '10 DKV A', grading_pending_count: 100 }),
  queueRow({ attempt_id: 2, participant_name: 'Siswa Dua', class_label: '10 DKV A', grading_pending_count: 80 }),
  queueRow({ attempt_id: 3, participant_name: 'Siswa Tiga', class_label: '10 TKJ B', grading_pending_count: 30 }),
  queueRow({ attempt_id: 4, participant_name: 'Siswa Empat', class_label: null, class_id: null, grading_pending_count: 5 }),
];

async function openClassFilter(wrapper: VueWrapper) {
  const select = wrapper.findAll('.ruas-select')
    .find((entry) => entry.get('.ruas-select-trigger').attributes('aria-label') === 'Filter kelas penilaian');
  expect(select, 'dropdown filter kelas harus tampil').toBeTruthy();
  await select!.get('.ruas-select-trigger').trigger('click');
  return select!;
}

async function chooseClass(wrapper: VueWrapper, label: string) {
  const select = await openClassFilter(wrapper);
  const option = select.findAll('.ruas-select-option').find((entry) => entry.text().includes(label));
  expect(option, `pilihan kelas "${label}" harus ada`).toBeTruthy();
  await option!.trigger('click');
}

async function reloadQueue(wrapper: VueWrapper) {
  const button = wrapper.findAll('button').find((entry) => entry.text() === 'Muat ulang');
  expect(button, 'tombol Muat ulang harus tampil').toBeTruthy();
  await button!.trigger('click');
  await flushPromises();
}

function visibleStudentNames(wrapper: VueWrapper) {
  return wrapper.findAll('.grading-queue-row .grading-queue-student strong').map((entry) => entry.text());
}

describe('GradingPanel saringan kelas', () => {
  beforeEach(() => {
    fetchGradingQueueMock.mockReset();
    fetchGradingDetailMock.mockReset();
    gradeEssayAnswerMock.mockReset();
    fetchGradingQueueMock.mockResolvedValue(initialQueue);
  });

  it('menampilkan dropdown kelas dengan hitungan jawaban menunggu per kelas', async () => {
    const wrapper = mount(GradingPanel);
    await flushPromises();

    const select = await openClassFilter(wrapper);
    // Tanda ✓ pada pilihan terpilih dibuang agar label murni yang dibandingkan.
    const optionLabels = select.findAll('.ruas-select-option')
      .map((entry) => entry.text().replace('✓', '').trim());

    // Hitungan adalah JUMLAH grading_pending_count per kelas (100 + 80 = 180),
    // bukan jumlah baris; total keseluruhan 215 dari 4 murid.
    expect(optionLabels).toContain('Semua kelas — 215 jawaban');
    expect(optionLabels).toContain('10 DKV A — 180 jawaban');
    expect(optionLabels).toContain('10 TKJ B — 30 jawaban');
    expect(optionLabels).toContain('Tanpa kelas — 5 jawaban');
    expect(wrapper.get('.grading-summary').text()).toBe('215 jawaban belum dikoreksi dari 4 murid');
    expect(visibleStudentNames(wrapper)).toHaveLength(4);
  });

  it('memilih kelas menyaring baris antrean dan ringkasan mengikuti kelas itu', async () => {
    const wrapper = mount(GradingPanel);
    await flushPromises();

    await chooseClass(wrapper, '10 DKV A — 180 jawaban');

    expect(visibleStudentNames(wrapper)).toEqual(['Siswa Satu', 'Siswa Dua']);
    expect(wrapper.get('.grading-summary').text()).toBe('180 jawaban belum dikoreksi dari 2 murid');
  });

  it('pilihan kelas bertahan sesudah antrean dimuat ulang selama kelasnya masih ada', async () => {
    const wrapper = mount(GradingPanel);
    await flushPromises();
    await chooseClass(wrapper, '10 DKV A — 180 jawaban');

    fetchGradingQueueMock.mockResolvedValue([
      queueRow({ attempt_id: 1, participant_name: 'Siswa Satu', class_label: '10 DKV A', grading_pending_count: 90 }),
      queueRow({ attempt_id: 3, participant_name: 'Siswa Tiga', class_label: '10 TKJ B', grading_pending_count: 30 }),
    ]);
    await reloadQueue(wrapper);

    expect(visibleStudentNames(wrapper)).toEqual(['Siswa Satu']);
    expect(wrapper.get('.grading-summary').text()).toBe('90 jawaban belum dikoreksi dari 1 murid');
    expect(wrapper.get('.ruas-select-trigger').text()).toContain('10 DKV A');
  });

  it('pilihan kembali ke Semua kelas bila kelas terpilih hilang dari antrean baru', async () => {
    const wrapper = mount(GradingPanel);
    await flushPromises();
    await chooseClass(wrapper, '10 DKV A — 180 jawaban');

    fetchGradingQueueMock.mockResolvedValue([
      queueRow({ attempt_id: 3, participant_name: 'Siswa Tiga', class_label: '10 TKJ B', grading_pending_count: 30 }),
    ]);
    await reloadQueue(wrapper);

    expect(visibleStudentNames(wrapper)).toEqual(['Siswa Tiga']);
    expect(wrapper.get('.grading-summary').text()).toBe('30 jawaban belum dikoreksi dari 1 murid');
    expect(wrapper.get('.ruas-select-trigger').text()).toContain('Semua kelas');
  });

  it('menyembunyikan dropdown dan menampilkan pesan kosong bila antrean kosong', async () => {
    fetchGradingQueueMock.mockResolvedValue([]);
    const wrapper = mount(GradingPanel);
    await flushPromises();

    expect(wrapper.text()).toContain('Tidak ada jawaban uraian yang menunggu penilaian.');
    expect(wrapper.find('.ruas-select').exists()).toBe(false);
  });
});
