import { describe, expect, it } from 'vitest';
import {
  buildScheduleOverview,
  type GradingQueueRowInput,
  type ScheduleOverviewScheduleInput,
  type TopicAttemptCounts,
} from '@/services/schedule-overview-service';

const NOW = new Date('2026-11-29T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;

function hoursFromNow(hours: number) {
  return new Date(NOW.getTime() + hours * HOUR).toISOString();
}

function schedule(partial: Partial<ScheduleOverviewScheduleInput> & { topic_id: number }): ScheduleOverviewScheduleInput {
  return {
    topic_label: `Topik ${partial.topic_id}`,
    subject_label: 'Matematika',
    start_at: hoursFromNow(-1),
    end_at: hoursFromNow(5),
    enabled: true,
    state: 'open',
    ...partial,
  };
}

function counts(partial: Partial<TopicAttemptCounts> = {}): TopicAttemptCounts {
  const base = { in_progress: 0, completed: 0, abandoned: 0, ...partial };
  return { ...base, total: partial.total ?? base.in_progress + base.completed + base.abandoned };
}

function gradingRow(partial: Partial<GradingQueueRowInput> = {}): GradingQueueRowInput {
  return {
    topic_id: 7,
    topic_label: 'Topik 7',
    completed_at: hoursFromNow(-72),
    grading_pending_count: 1,
    ...partial,
  };
}

describe('buildScheduleOverview — jadwal terbuka', () => {
  it('mengurutkan dari yang paling dekat selesai, tanpa batas waktu paling akhir, dan membawa progres attempt', () => {
    const overview = buildScheduleOverview({
      schedules: [
        schedule({ topic_id: 1, end_at: null }),
        schedule({ topic_id: 2, end_at: hoursFromNow(10) }),
        schedule({ topic_id: 3, end_at: hoursFromNow(2) }),
        schedule({ topic_id: 4, state: 'upcoming', start_at: hoursFromNow(3) }),
      ],
      attemptCounts: new Map([
        [2, counts({ in_progress: 4, completed: 9 })],
        [3, counts({ in_progress: 1 })],
      ]),
      gradingQueue: [],
    }, NOW);

    expect(overview.open_schedules.map((row) => row.topic_id)).toEqual([3, 2, 1]);
    expect(overview.open_schedules[0]).toMatchObject({ topic_id: 3, in_progress: 1, completed: 0, ends_in_seconds: 2 * 3600 });
    expect(overview.open_schedules[1]).toMatchObject({ topic_id: 2, in_progress: 4, completed: 9 });
    expect(overview.open_schedules[2].ends_in_seconds).toBeNull();
    expect(overview.summary).toEqual({ open_count: 3, active_participants: 5, pending_grading_attempts: 0 });
  });
});

describe('buildScheduleOverview — perlu perhatian', () => {
  it('aturan a: jadwal berakhir yang masih aktif tampil; yang nonaktif tidak dianggap berakhir', () => {
    const overview = buildScheduleOverview({
      schedules: [
        schedule({ topic_id: 1, state: 'ended', start_at: hoursFromNow(-30), end_at: hoursFromNow(-6) }),
        schedule({ topic_id: 2, state: 'disabled', enabled: false, start_at: hoursFromNow(2), end_at: hoursFromNow(-6) }),
      ],
      attemptCounts: new Map(),
      gradingQueue: [],
    }, NOW);

    const ended = overview.attention.filter((item) => item.kind === 'ended_still_open');
    expect(ended.map((item) => item.topic_id)).toEqual([1]);
  });

  it('aturan b: mengelompokkan attempt menunggu penilaian > 48 jam per topik dengan attempt tertua lebih dulu', () => {
    const overview = buildScheduleOverview({
      schedules: [],
      attemptCounts: new Map(),
      gradingQueue: [
        gradingRow({ topic_id: 7, completed_at: hoursFromNow(-50), grading_pending_count: 2 }),
        gradingRow({ topic_id: 7, completed_at: hoursFromNow(-90), grading_pending_count: 1 }),
        gradingRow({ topic_id: 8, topic_label: 'Topik 8', completed_at: hoursFromNow(-60) }),
        gradingRow({ topic_id: 9, topic_label: 'Topik 9', completed_at: hoursFromNow(-47) }),
        gradingRow({ topic_id: 10, topic_label: 'Topik 10', completed_at: hoursFromNow(-100), grading_pending_count: 0 }),
      ],
    }, NOW);

    const grading = overview.attention.filter((item) => item.kind === 'grading_overdue');
    expect(grading.map((item) => item.topic_id)).toEqual([7, 8]);
    expect(grading[0]).toMatchObject({ attempt_count: 2, pending_answer_count: 3, oldest_completed_at: hoursFromNow(-90) });
    expect(overview.summary.pending_grading_attempts).toBe(3);
  });

  it('aturan c: jadwal terbuka >= 3 jam tanpa satu pun attempt; yang baru dibuka atau sudah ada attempt tidak tampil', () => {
    const overview = buildScheduleOverview({
      schedules: [
        schedule({ topic_id: 1, start_at: hoursFromNow(-4) }),
        schedule({ topic_id: 2, start_at: hoursFromNow(-2) }),
        schedule({ topic_id: 3, start_at: hoursFromNow(-6) }),
        schedule({ topic_id: 4, start_at: null, end_at: null }),
      ],
      attemptCounts: new Map([[3, counts({ completed: 2 })]]),
      gradingQueue: [],
    }, NOW);

    const quiet = overview.attention.filter((item) => item.kind === 'open_no_attempts');
    expect(quiet.map((item) => item.topic_id)).toEqual([1]);
  });

  it('aturan d: jadwal nonaktif yang waktu mulainya sudah tiba tampil sebagai belum diaktifkan', () => {
    const overview = buildScheduleOverview({
      schedules: [
        schedule({ topic_id: 1, state: 'disabled', enabled: false, start_at: hoursFromNow(-1) }),
        schedule({ topic_id: 2, state: 'disabled', enabled: false, start_at: hoursFromNow(3) }),
        schedule({ topic_id: 3, state: 'disabled', enabled: false, start_at: null }),
      ],
      attemptCounts: new Map(),
      gradingQueue: [],
    }, NOW);

    const inactive = overview.attention.filter((item) => item.kind === 'not_activated');
    expect(inactive.map((item) => item.topic_id)).toEqual([1]);
  });

  it('mengurutkan perhatian lintas aturan: berakhir, penilaian, sepi, belum aktif', () => {
    const overview = buildScheduleOverview({
      schedules: [
        schedule({ topic_id: 4, state: 'disabled', enabled: false, start_at: hoursFromNow(-1) }),
        schedule({ topic_id: 3, start_at: hoursFromNow(-5) }),
        schedule({ topic_id: 1, state: 'ended', start_at: hoursFromNow(-30), end_at: hoursFromNow(-2) }),
      ],
      attemptCounts: new Map(),
      gradingQueue: [gradingRow({ topic_id: 7 })],
    }, NOW);

    expect(overview.attention.map((item) => item.kind)).toEqual([
      'ended_still_open',
      'grading_overdue',
      'open_no_attempts',
      'not_activated',
    ]);
  });

  it('keadaan kosong: tanpa jadwal dan tanpa antrean, semua daftar kosong dan ringkasan nol', () => {
    const overview = buildScheduleOverview({ schedules: [], attemptCounts: new Map(), gradingQueue: [] }, NOW);
    expect(overview).toEqual({
      summary: { open_count: 0, active_participants: 0, pending_grading_attempts: 0 },
      attention: [],
      open_schedules: [],
    });
  });
});
