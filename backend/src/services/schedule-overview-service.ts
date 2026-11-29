import { and, count, eq, inArray } from 'drizzle-orm';
import { examAttempts } from '@/db/schema/exam-attempts';
import { participantProfiles } from '@/db/schema/participant-profiles';
import type { createReportDb } from '@/services/report-service';

type ReportDb = ReturnType<typeof createReportDb>;

// Ringkasan halaman Jadwal untuk editor/admin: kartu angka, daftar
// "Perlu perhatian", dan daftar jadwal yang sedang terbuka beserta
// progres pesertanya. Semua angka diturunkan dari data yang sudah ada
// (assessment_schedule + exam_attempts + antrean penilaian Uraian
// Singkat) — tidak ada tabel atau migrasi baru.
//
// Model jadwal RUAS: satu baris assessment_schedule per topik dengan
// jendela start_at/end_at dan saklar enabled; keadaan jadwal (open /
// upcoming / ended / disabled) selalu dihitung, bukan disimpan — lihat
// getAssessmentScheduleStatus di assessment-schedule-service. Empat
// aturan perhatian di bawah mengikuti model itu persis:
// - ended_still_open: state 'ended' (enabled dan end_at sudah lewat).
// - grading_overdue: attempt selesai berisi Uraian Singkat belum
//   dinilai (grading_pending_count > 0 pada antrean penilaian) yang
//   completed_at-nya berumur lebih dari 48 jam.
// - open_no_attempts: state 'open', sudah >= 3 jam sejak start_at,
//   tetapi belum ada satu pun attempt pada topik itu.
// - not_activated: padanan "jadwal DRAFT" pada model repo — jadwal
//   tersimpan dengan enabled = false padahal start_at sudah tiba.
//   Repo tidak mengenal status draft untuk jadwal; enabled = false
//   adalah satu-satunya keadaan "sudah disiapkan tapi belum jalan".

export const GRADING_OVERDUE_MS = 48 * 60 * 60 * 1000;
export const OPEN_NO_ATTEMPTS_MS = 3 * 60 * 60 * 1000;

export interface ScheduleOverviewScheduleInput {
  topic_id: number | null;
  topic_label?: string | null;
  subject_label?: string | null;
  start_at: string | Date | null;
  end_at: string | Date | null;
  enabled: boolean;
  state: 'open' | 'upcoming' | 'ended' | 'disabled';
}

export interface TopicAttemptCounts {
  in_progress: number;
  completed: number;
  abandoned: number;
  total: number;
}

export interface GradingQueueRowInput {
  topic_id: number | null;
  topic_label?: string | null;
  completed_at: string | Date | null;
  grading_pending_count: number;
}

export type ScheduleOverviewAttentionKind =
  | 'ended_still_open'
  | 'grading_overdue'
  | 'open_no_attempts'
  | 'not_activated';

export interface ScheduleOverviewAttention {
  kind: ScheduleOverviewAttentionKind;
  topic_id: number;
  topic_label: string | null;
  start_at: string | null;
  end_at: string | null;
  attempt_count?: number;
  pending_answer_count?: number;
  oldest_completed_at?: string | null;
}

export interface ScheduleOverviewOpenSchedule {
  topic_id: number;
  topic_label: string | null;
  subject_label: string | null;
  end_at: string | null;
  ends_in_seconds: number | null;
  in_progress: number;
  completed: number;
}

export interface ScheduleOverview {
  summary: {
    open_count: number;
    active_participants: number;
    pending_grading_attempts: number;
  };
  attention: ScheduleOverviewAttention[];
  open_schedules: ScheduleOverviewOpenSchedule[];
}

function toTimeMs(value: string | Date | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

function toIso(value: string | Date | null | undefined): string | null {
  const time = toTimeMs(value);
  return time === null ? null : new Date(time).toISOString();
}

const EMPTY_COUNTS: TopicAttemptCounts = { in_progress: 0, completed: 0, abandoned: 0, total: 0 };

/**
 * Hitungan attempt per topik dalam SATU query agregat (mengikuti pola
 * laporan: peserta demo tidak dihitung). Dipakai untuk progres jadwal
 * terbuka dan aturan "sudah dibuka tapi belum ada yang mulai".
 */
export async function countAttemptsByTopic(
  db: ReportDb,
  topicIds: number[],
): Promise<Map<number, TopicAttemptCounts>> {
  const counts = new Map<number, TopicAttemptCounts>();
  if (topicIds.length === 0) return counts;

  const rows = await db
    .select({ topic_id: examAttempts.topic_id, status: examAttempts.status, total: count(examAttempts.id) })
    .from(examAttempts)
    .innerJoin(participantProfiles, eq(examAttempts.participant_id, participantProfiles.id))
    .where(and(eq(participantProfiles.is_demo, 0), inArray(examAttempts.topic_id, topicIds)))
    .groupBy(examAttempts.topic_id, examAttempts.status);

  for (const row of rows) {
    const current = counts.get(row.topic_id) ?? { ...EMPTY_COUNTS };
    const total = Number(row.total) || 0;
    if (row.status === 'in_progress') current.in_progress += total;
    else if (row.status === 'completed') current.completed += total;
    else if (row.status === 'abandoned') current.abandoned += total;
    current.total += total;
    counts.set(row.topic_id, current);
  }
  return counts;
}

export function buildScheduleOverview(
  input: {
    schedules: ScheduleOverviewScheduleInput[];
    attemptCounts: Map<number, TopicAttemptCounts>;
    gradingQueue: GradingQueueRowInput[];
  },
  now: Date,
): ScheduleOverview {
  const nowMs = now.getTime();
  const schedules = input.schedules.filter(
    (schedule): schedule is ScheduleOverviewScheduleInput & { topic_id: number } =>
      typeof schedule.topic_id === 'number',
  );

  const openSchedules: ScheduleOverviewOpenSchedule[] = schedules
    .filter((schedule) => schedule.state === 'open')
    .map((schedule) => {
      const counts = input.attemptCounts.get(schedule.topic_id) ?? EMPTY_COUNTS;
      const endMs = toTimeMs(schedule.end_at);
      return {
        topic_id: schedule.topic_id,
        topic_label: schedule.topic_label ?? null,
        subject_label: schedule.subject_label ?? null,
        end_at: toIso(schedule.end_at),
        ends_in_seconds: endMs === null ? null : Math.max(0, Math.ceil((endMs - nowMs) / 1000)),
        in_progress: counts.in_progress,
        completed: counts.completed,
      };
    })
    .sort((a, b) => {
      // Paling dekat selesai di atas; jadwal tanpa batas waktu paling akhir.
      if (a.ends_in_seconds === null && b.ends_in_seconds === null) return a.topic_id - b.topic_id;
      if (a.ends_in_seconds === null) return 1;
      if (b.ends_in_seconds === null) return -1;
      return a.ends_in_seconds - b.ends_in_seconds;
    });

  const endedAttention: ScheduleOverviewAttention[] = schedules
    .filter((schedule) => schedule.state === 'ended')
    .map((schedule) => ({
      kind: 'ended_still_open' as const,
      topic_id: schedule.topic_id,
      topic_label: schedule.topic_label ?? null,
      start_at: toIso(schedule.start_at),
      end_at: toIso(schedule.end_at),
    }))
    .sort((a, b) => (toTimeMs(a.end_at) ?? 0) - (toTimeMs(b.end_at) ?? 0));

  const gradingGroups = new Map<number, ScheduleOverviewAttention>();
  for (const row of input.gradingQueue) {
    if (typeof row.topic_id !== 'number' || row.grading_pending_count <= 0) continue;
    const completedMs = toTimeMs(row.completed_at);
    if (completedMs === null || completedMs > nowMs - GRADING_OVERDUE_MS) continue;
    const current = gradingGroups.get(row.topic_id);
    if (current) {
      current.attempt_count = (current.attempt_count ?? 0) + 1;
      current.pending_answer_count = (current.pending_answer_count ?? 0) + row.grading_pending_count;
      if (completedMs < (toTimeMs(current.oldest_completed_at) ?? Number.POSITIVE_INFINITY)) {
        current.oldest_completed_at = toIso(row.completed_at);
      }
    } else {
      gradingGroups.set(row.topic_id, {
        kind: 'grading_overdue',
        topic_id: row.topic_id,
        topic_label: row.topic_label ?? null,
        start_at: null,
        end_at: null,
        attempt_count: 1,
        pending_answer_count: row.grading_pending_count,
        oldest_completed_at: toIso(row.completed_at),
      });
    }
  }
  const gradingAttention = [...gradingGroups.values()].sort(
    (a, b) => (toTimeMs(a.oldest_completed_at) ?? 0) - (toTimeMs(b.oldest_completed_at) ?? 0),
  );

  const noAttemptsAttention: ScheduleOverviewAttention[] = schedules
    .filter((schedule) => {
      if (schedule.state !== 'open') return false;
      const startMs = toTimeMs(schedule.start_at);
      if (startMs === null || startMs > nowMs - OPEN_NO_ATTEMPTS_MS) return false;
      return (input.attemptCounts.get(schedule.topic_id)?.total ?? 0) === 0;
    })
    .map((schedule) => ({
      kind: 'open_no_attempts' as const,
      topic_id: schedule.topic_id,
      topic_label: schedule.topic_label ?? null,
      start_at: toIso(schedule.start_at),
      end_at: toIso(schedule.end_at),
    }))
    .sort((a, b) => (toTimeMs(a.start_at) ?? 0) - (toTimeMs(b.start_at) ?? 0));

  const notActivatedAttention: ScheduleOverviewAttention[] = schedules
    .filter((schedule) => {
      if (schedule.enabled) return false;
      const startMs = toTimeMs(schedule.start_at);
      return startMs !== null && startMs <= nowMs;
    })
    .map((schedule) => ({
      kind: 'not_activated' as const,
      topic_id: schedule.topic_id,
      topic_label: schedule.topic_label ?? null,
      start_at: toIso(schedule.start_at),
      end_at: toIso(schedule.end_at),
    }))
    .sort((a, b) => (toTimeMs(a.start_at) ?? 0) - (toTimeMs(b.start_at) ?? 0));

  return {
    summary: {
      open_count: openSchedules.length,
      active_participants: openSchedules.reduce((sum, schedule) => sum + schedule.in_progress, 0),
      pending_grading_attempts: gradingAttention.reduce((sum, item) => sum + (item.attempt_count ?? 0), 0),
    },
    attention: [...endedAttention, ...gradingAttention, ...noAttemptsAttention, ...notActivatedAttention],
    open_schedules: openSchedules,
  };
}
