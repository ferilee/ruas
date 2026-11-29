import { beforeEach, describe, expect, it, vi } from 'vitest';

const { drizzleMock } = vi.hoisted(() => ({ drizzleMock: vi.fn() }));

vi.mock('drizzle-orm/mysql2', () => ({ drizzle: drizzleMock }));

const HOUR = 60 * 60 * 1000;

type Row = Record<string, unknown>;

function chainable(rows: Row[]) {
  const node: Record<string, unknown> = {};
  for (const method of ['innerJoin', 'leftJoin', 'where', 'orderBy', 'groupBy', 'limit']) {
    node[method] = () => node;
  }
  node.then = (resolve: (value: Row[]) => void, reject?: (reason?: unknown) => void) =>
    Promise.resolve(rows).then(resolve, reject);
  return node;
}

function fakeDb() {
  const now = Date.now();
  const scheduleRows: Row[] = [{
    id: 1,
    topic_id: 10,
    topic_label: 'Eksponen',
    subject_id: 1,
    subject_label: 'Matematika',
    assessment_type_id: null,
    assessment_type_label: null,
    start_at: new Date(now - 2 * HOUR),
    end_at: new Date(now + 5 * HOUR),
    enabled: true,
    access_mode: 'class',
    notes: null,
    updated_at: new Date(now - HOUR),
  }];
  const attemptCountRows: Row[] = [
    { topic_id: 10, status: 'in_progress', total: 3 },
    { topic_id: 10, status: 'completed', total: 7 },
  ];
  const reportRows: Row[] = [{
    attempt_id: 99,
    participant_id: 5,
    participant_code: 'P-001',
    participant_name: 'Siswa Uji',
    username: 'siswa1',
    user_class_id: 2,
    user_class_label: 'X TKJ A',
    subject_id: 1,
    subject_label: 'Matematika',
    subject_class_id: null,
    subject_class_created_by: null,
    subject_created_by: null,
    topic_created_by: null,
    participant_created_by: null,
    user_class_created_by: null,
    subject_class_label: null,
    assessment_type_id: null,
    assessment_type_label: null,
    topic_id: 10,
    topic_label: 'Eksponen',
    status: 'completed',
    total_questions: 10,
    answered_questions: 10,
    correct_count: 8,
    incorrect_count: 2,
    total_time_seconds: 600,
    accuracy: 80,
    violation_count: 0,
    integrity_penalty: 0,
    final_score: 80,
    question_order: [1],
    started_at: new Date(now - 50 * HOUR),
    completed_at: new Date(now - 49 * HOUR),
  }];
  const pendingEssayRows: Row[] = [{ attempt_id: 99 }];

  return {
    select: (shape?: Record<string, unknown>) => ({
      from: () => {
        if (shape && 'participant_code' in shape) return chainable(reportRows);
        if (shape && 'topic_label' in shape) return chainable(scheduleRows);
        if (shape && 'schedule_id' in shape) return chainable([]);
        if (shape && 'total' in shape) return chainable(attemptCountRows);
        if (shape && 'attempt_id' in shape) return chainable(pendingEssayRows);
        return chainable([]);
      },
    }),
  };
}

describe('adminScheduleRoutes GET /overview', () => {
  beforeEach(() => drizzleMock.mockReset());

  it('merangkum jadwal terbuka, progres peserta, dan antrean penilaian kedaluwarsa', async () => {
    drizzleMock.mockReturnValue(fakeDb());

    const { adminScheduleRoutes } = await import('@/routes/admin-schedule');
    const app = adminScheduleRoutes({} as never);
    const response = await app.request('http://localhost/overview');

    expect(response.status).toBe(200);
    const body = await response.json() as {
      overview: {
        summary: { open_count: number; active_participants: number; pending_grading_attempts: number };
        attention: Array<{ kind: string; topic_id: number; attempt_count?: number; pending_answer_count?: number }>;
        open_schedules: Array<{ topic_id: number; in_progress: number; completed: number; ends_in_seconds: number | null }>;
      };
    };

    expect(body.overview.summary).toEqual({ open_count: 1, active_participants: 3, pending_grading_attempts: 1 });
    expect(body.overview.open_schedules).toHaveLength(1);
    expect(body.overview.open_schedules[0]).toMatchObject({ topic_id: 10, in_progress: 3, completed: 7 });
    expect(body.overview.open_schedules[0].ends_in_seconds).toBeGreaterThan(4 * 3600);
    expect(body.overview.attention).toHaveLength(1);
    expect(body.overview.attention[0]).toMatchObject({ kind: 'grading_overdue', topic_id: 10, attempt_count: 1, pending_answer_count: 1 });
  });
});
