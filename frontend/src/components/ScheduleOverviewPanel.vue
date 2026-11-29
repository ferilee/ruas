<template>
  <div class="schedule-overview">
    <div class="schedule-overview-cards">
      <article class="schedule-overview-card">
        <span class="schedule-overview-card-icon" aria-hidden="true">◷</span>
        <small>Jadwal terbuka</small>
        <strong>{{ overview.summary.open_count }}</strong>
        <span class="schedule-overview-card-note">Jadwal sedang dibuka untuk peserta</span>
      </article>
      <article class="schedule-overview-card">
        <span class="schedule-overview-card-icon" aria-hidden="true">👁</span>
        <small>Peserta aktif</small>
        <strong>{{ overview.summary.active_participants }}</strong>
        <span class="schedule-overview-card-note">Sedang mengerjakan saat ini</span>
      </article>
      <article class="schedule-overview-card">
        <span class="schedule-overview-card-icon" aria-hidden="true">✎</span>
        <small>Menunggu penilaian</small>
        <strong>{{ overview.summary.pending_grading_attempts }}</strong>
        <span class="schedule-overview-card-note">Hasil Uraian Singkat menunggu lebih dari 48 jam</span>
      </article>
    </div>

    <section class="schedule-overview-block" aria-label="Perlu perhatian">
      <h3>Perlu perhatian</h3>
      <p v-if="overview.attention.length === 0" class="schedule-overview-calm">✓ Tidak ada yang perlu perhatian saat ini.</p>
      <article v-for="item in overview.attention" :key="`${item.kind}-${item.topic_id}`" class="schedule-overview-attention-row">
        <div class="schedule-overview-row-main">
          <strong>{{ item.topic_label || 'Tanpa topik' }}</strong>
          <small>{{ attentionText(item) }}</small>
        </div>
        <button class="secondary-btn schedule-overview-action" type="button" @click="handleAttentionAction(item)">
          {{ item.kind === 'grading_overdue' ? 'Buka penilaian' : 'Atur jadwal' }}
        </button>
      </article>
    </section>

    <section class="schedule-overview-block" aria-label="Jadwal terbuka">
      <div class="schedule-overview-block-heading">
        <h3>Jadwal terbuka</h3>
        <span>{{ overview.open_schedules.length }} jadwal</span>
      </div>
      <p v-if="overview.open_schedules.length === 0" class="schedule-overview-calm">Tidak ada jadwal yang sedang terbuka saat ini.</p>
      <article v-for="row in overview.open_schedules" :key="row.topic_id" class="schedule-overview-open-row">
        <div class="schedule-overview-row-main">
          <strong>{{ row.topic_label || 'Tanpa topik' }}</strong>
          <small>{{ row.subject_label || 'Tanpa mata pelajaran' }} · {{ formatEndsIn(row.ends_in_seconds) }}</small>
          <small>{{ row.in_progress }} mengerjakan · {{ row.completed }} selesai</small>
        </div>
        <span class="schedule-overview-state">Berlangsung</span>
        <button class="secondary-btn schedule-overview-action" type="button" @click="emit('open-monitoring', row.topic_id)">Monitoring</button>
      </article>
    </section>
  </div>
</template>

<script setup lang="ts">
import { formatElapsedSince, formatEndsIn } from '@/lib/schedule-overview';
import type { ScheduleOverview, ScheduleOverviewAttention } from '@/types';

defineProps<{ overview: ScheduleOverview }>();

const emit = defineEmits<{
  (e: 'open-monitoring', topicId: number): void;
  (e: 'open-schedule', topicId: number): void;
  (e: 'open-grading'): void;
}>();

function attentionText(item: ScheduleOverviewAttention): string {
  const now = new Date();
  switch (item.kind) {
    case 'ended_still_open':
      return `Jadwal sudah berakhir ${formatElapsedSince(item.end_at, now)} lalu, tetapi masih terbuka.`;
    case 'grading_overdue':
      return `${item.attempt_count ?? 0} hasil dengan Uraian Singkat menunggu penilaian (tertua selesai ${formatElapsedSince(item.oldest_completed_at ?? null, now)} lalu).`;
    case 'open_no_attempts':
      return `Sudah dibuka ${formatElapsedSince(item.start_at, now)} lalu, belum ada peserta yang mulai mengerjakan.`;
    case 'not_activated':
      return `Waktu mulai sudah tiba ${formatElapsedSince(item.start_at, now)} lalu, tetapi jadwal belum diaktifkan.`;
    default:
      return '';
  }
}

function handleAttentionAction(item: ScheduleOverviewAttention) {
  if (item.kind === 'grading_overdue') {
    emit('open-grading');
    return;
  }
  emit('open-schedule', item.topic_id);
}
</script>

<style scoped>
.schedule-overview { display: grid; gap: 14px; margin-bottom: 16px; }
.schedule-overview-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.schedule-overview-card { display: grid; gap: 2px; padding: 14px; border: 1px solid #e1eaf4; border-radius: 11px; color: #385b86; background: #fff; }
.schedule-overview-card-icon { font-size: 1rem; line-height: 1; }
.schedule-overview-card small { font-size: .72rem; font-weight: 700; letter-spacing: .02em; text-transform: uppercase; color: #6b87a8; }
.schedule-overview-card strong { font-size: 1.6rem; line-height: 1.1; color: #173a5e; }
.schedule-overview-card-note { font-size: .75rem; color: #6b87a8; }
.schedule-overview-block { display: grid; gap: 8px; padding: 14px; border: 1px solid #e1eaf4; border-radius: 11px; background: #fff; }
.schedule-overview-block h3 { margin: 0; font-size: .95rem; color: #173a5e; }
.schedule-overview-block-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.schedule-overview-block-heading span { font-size: .75rem; font-weight: 700; color: #6b87a8; }
.schedule-overview-calm { margin: 0; font-size: .85rem; color: #23734b; }
.schedule-overview-attention-row, .schedule-overview-open-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid #eef3f9; border-radius: 9px; background: #f8fbff; }
.schedule-overview-row-main { display: grid; gap: 1px; min-width: 0; flex: 1; }
.schedule-overview-row-main strong { color: #173a5e; font-size: .9rem; }
.schedule-overview-row-main small { color: #6b87a8; font-size: .78rem; }
.schedule-overview-state { padding: 4px 7px; border-radius: 999px; color: #23734b; background: #dcf7e9; font-size: .65rem; font-weight: 800; white-space: nowrap; }
.schedule-overview-action { white-space: nowrap; }
@media (max-width: 720px) {
  .schedule-overview-cards { grid-template-columns: minmax(0, 1fr); }
  .schedule-overview-attention-row, .schedule-overview-open-row { flex-wrap: wrap; }
}
</style>
