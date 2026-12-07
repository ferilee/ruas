import type { AssessmentSchedule } from '@/types';

export type TopicState = 'open' | 'upcoming' | 'disabled' | 'ended';

/**
 * Klasifikasi keadaan topik dari jadwalnya — satu sumber kebenaran yang
 * dipakai bersama oleh TopicView (label kartu dan penempatan seksi) dan
 * HomeView (seksi "Sedang Berlangsung" lintas mata pelajaran), supaya
 * keduanya tidak mungkin berbeda. Topik tanpa jadwal dianggap 'open',
 * persis seperti label "Sedang berlangsung" pada kartu topik.
 */
export function topicStateFromSchedule(schedule: AssessmentSchedule | null | undefined): TopicState {
  if (!schedule || schedule.state === 'open') return 'open';
  if (schedule.state === 'upcoming') return 'upcoming';
  if (schedule.state === 'disabled') return 'disabled';
  return 'ended';
}

/** Urutan tampil keadaan topik di bawah seksi aktif: yang akan datang dulu, yang berakhir paling bawah. */
export function topicStateRank(state: TopicState): number {
  if (state === 'upcoming') return 0;
  if (state === 'disabled') return 1;
  if (state === 'ended') return 2;
  return 3;
}
