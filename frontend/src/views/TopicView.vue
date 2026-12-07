<template>
  <div class="topic-view">
    <div v-if="tokenModalTopic" class="topic-token-backdrop" role="presentation" @click.self="closeTokenModal">
      <form class="topic-token-modal" @submit.prevent="submitTopicToken">
        <button class="topic-token-close" type="button" aria-label="Tutup" @click="closeTokenModal">×</button>
        <span class="topic-token-icon" aria-hidden="true">🔐</span>
        <span class="topic-token-kicker">AKSES TOPIK</span>
        <h2>Masukkan token</h2>
        <p>Token diperlukan untuk membuka topik <strong>{{ tokenModalTopic.label }}</strong>.</p>
        <div v-if="isDemoAccount" class="demo-token-hint" role="status">
          <strong>Akun demo</strong>
          <span>Gunakan token <code>{{ DEMO_TOPIC_TOKEN }}</code>.</span>
          <button type="button" class="demo-token-use" @click="useDemoToken">Gunakan token demo</button>
        </div>
        <label>Token topik<input v-model.trim="tokenInput" type="text" autocomplete="one-time-code" :placeholder="isDemoAccount ? DEMO_TOPIC_TOKEN : 'Masukkan token'" autofocus @input="tokenInput = tokenInput.toUpperCase()" /></label>
        <p v-if="tokenError" class="topic-error">{{ tokenError }}</p>
        <button class="topic-action-btn topic-token-submit" type="submit" :disabled="tokenLoading || !tokenInput">{{ tokenLoading ? 'Memeriksa...' : 'Buka Topik' }}</button>
      </form>
    </div>
    <router-link to="/" class="topic-back">&larr; Kembali</router-link>

    <h1 class="topic-title">{{ loading ? 'Memuat topik…' : subjectLabel || 'Pilih Topik' }}</h1>
    <p class="topic-subtitle">Pilih topik yang ingin kamu kerjakan.</p>

    <div v-if="loading || scheduleLoading" class="topic-loading" role="status" aria-label="Memuat topik">
      <span class="topic-skeleton" aria-hidden="true"></span>
      <span class="topic-skeleton" aria-hidden="true"></span>
      <span class="topic-skeleton" aria-hidden="true"></span>
      <span class="sr-only">Memuat...</span>
    </div>

    <div v-else-if="error" class="topic-state">
      <p class="topic-error">{{ error }}</p>
      <button class="topic-action-btn" @click="loadTopicsData">Coba Lagi</button>
    </div>

    <div v-else-if="topics.length === 0" class="topic-state">
      <p class="topic-empty">Belum ada topik untuk mata pelajaran ini.</p>
      <button class="topic-action-btn" @click="loadTopicsData">Muat Ulang</button>
    </div>

    <template v-else>
      <div class="topic-groups">
        <section v-for="section in topicSections" :key="section.key" class="topic-group">
          <div class="topic-group-heading">
            <div>
              <span class="topic-group-kicker">{{ section.kicker }}</span>
              <h2>{{ section.label }}</h2>
            </div>
            <span class="topic-group-count">{{ section.topics.length }} topik</span>
          </div>
          <div class="topic-list">
            <button
              v-for="topic in section.topics"
              :key="topic.id"
              class="topic-card"
              type="button"
              :class="{ locked: !canEnterTopic(topic), 'token-locked': topic.requires_token && !hasTopicAccess(topic.id) }"
              :aria-disabled="!canEnterTopic(topic)"
              :tabindex="canEnterTopic(topic) ? 0 : -1"
              @click="handleTopicClick(topic)"
            >
              <span class="topic-label"><span>{{ topic.label }} <span class="topic-count">({{ topic.question_count }})</span></span><small v-if="section.showClassLabel" class="topic-origin-class">{{ topic.class_label || 'Semua kelas' }}</small><small class="topic-attempts"><span v-if="topic.requires_token && !hasTopicAccess(topic.id)" class="topic-lock-label">🔒 Token diperlukan · </span>{{ scheduleLabel(topic.id) }} · {{ attemptsLabel(topic.id) }}</small></span>
              <span class="topic-arrow">{{ topic.requires_token && !hasTopicAccess(topic.id) ? '🔐' : '→' }}</span>
            </button>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchAssessmentSchedule, fetchExamAttemptAvailability, fetchParticipantProfile, fetchTopics, fetchSubjects, getTopicAccessToken, verifyTopicAccess } from '@/api/client';
import type { AssessmentSchedule, ExamAttemptAvailability, Topic } from '@/types';

const route = useRoute();
const router = useRouter();
const subjectId = Number(route.params.id);

const topics = ref<Topic[]>([]);
const subjectLabel = ref('');
const loading = ref(true);
const error = ref<string | null>(null);
const schedule = ref<AssessmentSchedule | null>(null);
const scheduleLoading = ref(true);
const scheduleRemainingSeconds = ref(0);
const topicSchedules = ref<Record<number, AssessmentSchedule>>({});
const topicAvailability = ref<Record<number, ExamAttemptAvailability | null>>({});
const topicAccessState = ref<Record<number, boolean>>({});
const tokenModalTopic = ref<Topic | null>(null);
const tokenInput = ref('');
const tokenError = ref('');
const tokenLoading = ref(false);
const isDemoAccount = ref(false);
const DEMO_TOPIC_TOKEN = 'DEMORUAS';
let scheduleTimer: ReturnType<typeof setInterval> | undefined;

type TopicState = 'open' | 'upcoming' | 'disabled' | 'ended';

interface TopicSection {
  key: string;
  kicker: string;
  label: string;
  topics: Topic[];
  showClassLabel: boolean;
}

function topicState(topicId: number): TopicState {
  const item = topicSchedule(topicId);
  if (!item || item.state === 'open') return 'open';
  if (item.state === 'upcoming') return 'upcoming';
  if (item.state === 'disabled') return 'disabled';
  return 'ended';
}

function topicStateRank(state: TopicState): number {
  if (state === 'upcoming') return 0;
  if (state === 'disabled') return 1;
  if (state === 'ended') return 2;
  return 3;
}

const topicSections = computed<TopicSection[]>(() => {
  const groups = new Map<string, { key: string; label: string; topics: Topic[] }>();

  for (const topic of topics.value) {
    const key = topic.class_id ? `class:${topic.class_id}` : 'all-classes';
    const label = topic.class_label || 'Semua kelas';
    const group = groups.get(key) ?? { key, label, topics: [] };
    group.topics.push(topic);
    groups.set(key, group);
  }

  const classGroups = Array.from(groups.values());
  const sections: TopicSection[] = [];

  const openTopics: Topic[] = [];
  for (const group of classGroups) {
    for (const topic of group.topics) {
      if (topicState(topic.id) === 'open') openTopics.push(topic);
    }
  }
  if (openTopics.length > 0) {
    sections.push({
      key: 'sedang-berlangsung',
      kicker: 'SESI AKTIF',
      label: 'Sedang Berlangsung',
      topics: openTopics,
      showClassLabel: true,
    });
  }

  for (const group of classGroups) {
    const rest = group.topics
      .map((topic, index) => ({ topic, index }))
      .filter((entry) => topicState(entry.topic.id) !== 'open')
      .sort((a, b) => topicStateRank(topicState(a.topic.id)) - topicStateRank(topicState(b.topic.id)) || a.index - b.index)
      .map((entry) => entry.topic);
    if (rest.length > 0) {
      sections.push({
        key: group.key,
        kicker: 'KATEGORI KELAS',
        label: group.label,
        topics: rest,
        showClassLabel: false,
      });
    }
  }

  return sections;
});

async function loadTopicsData() {
  loading.value = true;
  scheduleLoading.value = true;
  error.value = null;

  try {
    const [fetchedTopics, subjects, profile] = await Promise.all([
      fetchTopics(subjectId),
      fetchSubjects(),
      fetchParticipantProfile().catch(() => null),
    ]);
    isDemoAccount.value = Boolean(profile?.is_demo);
    topics.value = fetchedTopics;
    topicAccessState.value = Object.fromEntries(fetchedTopics.map((topic) => [topic.id, Boolean(getTopicAccessToken(topic.id))]));
    const availability = await Promise.all(fetchedTopics.map(async (topic) => {
      try {
        return [topic.id, await fetchExamAttemptAvailability(subjectId, topic.id)] as const;
      } catch {
        return [topic.id, null] as const;
      }
    }));
    topicAvailability.value = Object.fromEntries(availability);
    const subject = subjects.find((s) => s.id === subjectId);
    subjectLabel.value = subject?.label ?? '';
    const schedules = await Promise.all(fetchedTopics.map(async (topic) => [topic.id, await fetchAssessmentSchedule(topic.id)] as const));
    topicSchedules.value = Object.fromEntries(schedules);
    schedule.value = schedules[0]?.[1] ?? null;
    scheduleRemainingSeconds.value = schedule.value?.starts_in_seconds ?? 0;
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal memuat data.';
  } finally {
    loading.value = false;
    scheduleLoading.value = false;
  }
}

function hasTopicAccess(topicId: number) {
  return topicAccessState.value[topicId] || Boolean(getTopicAccessToken(topicId));
}

function topicSchedule(topicId: number) {
  return topicSchedules.value[topicId];
}

function canStartTopic(topic: Topic) {
  return topicSchedule(topic.id)?.is_open === true;
}

function canEnterTopic(topic: Topic) {
  const availability = topicAvailability.value[topic.id];
  return (canStartTopic(topic) || availability?.has_active_attempt === true)
    && (!availability || availability.can_start || availability.has_active_attempt);
}

function scheduleLabel(topicId: number) {
  const state = topicState(topicId);
  if (state === 'open') return 'Sedang berlangsung';
  if (state === 'upcoming') return `Akan datang · ${formatStartAt(topicSchedule(topicId)?.start_at ?? null)}`;
  if (state === 'disabled') return 'Dinonaktifkan';
  return 'Sudah berakhir';
}

function openTokenModal(topic: Topic) {
  tokenModalTopic.value = topic;
  tokenInput.value = isDemoAccount.value ? DEMO_TOPIC_TOKEN : '';
  tokenError.value = '';
}

function useDemoToken() {
  tokenInput.value = DEMO_TOPIC_TOKEN;
  tokenError.value = '';
}

function closeTokenModal() {
  tokenModalTopic.value = null;
  tokenInput.value = '';
  tokenError.value = '';
}

async function submitTopicToken() {
  const topic = tokenModalTopic.value;
  if (!topic || !tokenInput.value) return;
  tokenInput.value = tokenInput.value.trim().toUpperCase();
  tokenLoading.value = true;
  tokenError.value = '';
  try {
    await verifyTopicAccess(topic.id, tokenInput.value);
    topicAccessState.value = { ...topicAccessState.value, [topic.id]: true };
    closeTokenModal();
    await router.push({ path: `/quiz/${topic.id}`, query: { subject_id: String(subjectId), topic_label: topic.label } });
  } catch (error) {
    tokenError.value = error instanceof Error ? error.message : 'Token topik tidak dapat diverifikasi.';
  } finally {
    tokenLoading.value = false;
  }
}

async function handleTopicClick(topic: Topic) {
  const availability = topicAvailability.value[topic.id];
  if (!canEnterTopic(topic) || (!availability?.has_active_attempt && availability && !availability.can_start)) {
    return;
  }
  if (topic.requires_token && !hasTopicAccess(topic.id) && !availability?.has_active_attempt) {
    openTokenModal(topic);
    return;
  }
  await router.push({ path: `/quiz/${topic.id}`, query: { subject_id: String(subjectId), topic_label: topic.label } });
}

function attemptsLabel(topicId: number) {
  const availability = topicAvailability.value[topicId];
  if (!availability) return 'Batas percobaan diverifikasi saat mulai';
  if (availability.has_active_attempt) return 'Lanjutkan percobaan aktif';
  if (availability.max_attempts === 0) return 'Percobaan tak terbatas';
  if (availability.remaining_attempts === 0) return 'Percobaan habis';
  return `${availability.remaining_attempts} percobaan tersisa`;
}

function formatStartAt(value: string | null) {
  if (!value) return 'segera';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(value));
}

onMounted(() => {
  loadTopicsData();
  scheduleTimer = setInterval(() => {
    if (scheduleRemainingSeconds.value > 0) {
      scheduleRemainingSeconds.value -= 1;
    }
    for (const item of Object.values(topicSchedules.value)) {
      if (item.start_at && new Date(item.start_at).getTime() <= Date.now() && (!item.end_at || new Date(item.end_at).getTime() > Date.now()) && item.enabled) {
        item.is_open = true;
        item.state = 'open';
      }
      if (item.end_at && new Date(item.end_at).getTime() <= Date.now()) {
        item.is_open = false;
        item.state = 'ended';
      }
    }
  }, 1000);
});

onUnmounted(() => {
  if (scheduleTimer) clearInterval(scheduleTimer);
});
</script>

<style scoped>
.topic-back {
  display: inline-block;
  color: #556677;
  text-decoration: none;
  margin-bottom: 20px;
  font-size: 0.95rem;
}

.topic-back:hover {
  color: #1e40af;
}

.topic-title {
  font-size: 1.8rem;
  font-weight: 700;
  color: #1e40af;
  margin-bottom: 8px;
}

.topic-subtitle {
  color: #556677;
  margin-bottom: 32px;
}

.topic-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.topic-loading,
.topic-error,
.topic-empty {
  color: #778899;
  font-style: italic;
}

.topic-error {
  color: #c53030;
}

.topic-action-btn {
  padding: 10px 18px;
  background: #1e40af;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}

.topic-action-btn:hover {
  background: #1c3a9c;
}

.topic-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.topic-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  text-decoration: none;
  color: #1a2b3c;
  font-size: 1.1rem;
  font-weight: 600;
  transition: box-shadow 0.15s, transform 0.15s;
}

.topic-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  transform: translateY(-1px);
}

.topic-card.locked {
  color: #7085ad;
  cursor: not-allowed;
  opacity: 0.72;
}

.topic-card.locked:hover {
  border-color: rgba(255, 255, 255, 0.9);
  box-shadow: 8px 12px 20px rgba(133, 159, 207, 0.14), inset 2px 2px 8px rgba(255, 255, 255, 0.62);
  transform: none;
}

.topic-card.locked .topic-arrow {
  background: #a7bada;
  box-shadow: none;
}

.topic-schedule-notice {
  position: relative;
  z-index: 1;
  width: min(100%, 700px);
  margin: 0 auto 18px;
  padding: 14px 18px;
  border: 1px solid rgba(255, 255, 255, 0.88);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.48);
  color: #59709d;
  font-size: 0.82rem;
  text-align: center;
  box-shadow: 5px 8px 16px rgba(118, 146, 197, 0.1);
}

.topic-schedule-notice strong {
  display: block;
  margin-top: 3px;
  color: #236bdc;
}

.topic-count {
  font-size: 0.85rem;
  color: #8899aa;
  font-weight: 400;
}

.topic-arrow {
  color: #1e40af;
  font-size: 1.3rem;
}
</style>

<style scoped>
.topic-view {
  position: relative;
  min-height: calc(100vh - 100px);
  min-height: calc(100svh - 100px);
  min-height: calc(100dvh - 100px);
  padding: 42px 24px 72px;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 30%, rgba(255, 255, 255, 0.94), transparent 36%),
    linear-gradient(145deg, #f3f7ff 0%, #e7efff 52%, #d6e4fc 100%);
  color: #10265e;
}

.topic-view::before,
.topic-view::after {
  position: absolute;
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  box-shadow: inset 10px 10px 24px rgba(255, 255, 255, 0.3), 0 14px 32px rgba(105, 145, 212, 0.09);
  content: '';
  pointer-events: none;
}

.topic-view::before {
  width: 420px;
  height: 420px;
  top: -265px;
  left: -180px;
}

.topic-view::after {
  width: 390px;
  height: 390px;
  right: -190px;
  bottom: -225px;
}

.topic-skeleton { display: block; height: 64px; margin-bottom: 10px; border-radius: 12px; background: linear-gradient(90deg, #e3ebf5, #f2f7fc, #e3ebf5); background-size: 200% 100%; animation: skeleton-pulse 1.2s ease-in-out infinite; }
@keyframes skeleton-pulse { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
.topic-loading {
  position: relative;
  z-index: 1;
  width: min(100%, 700px);
  margin-right: auto;
  margin-left: auto;
}

.topic-back {
  display: block;
  margin-bottom: 38px;
  color: #59709d;
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: none;
}

.topic-back:hover {
  color: #236bdc;
}

.topic-title {
  margin-bottom: 8px;
  color: #10265e;
  font-size: clamp(1.8rem, 4vw, 2.45rem);
  font-weight: 800;
  letter-spacing: -0.045em;
  line-height: 1.15;
}

.topic-subtitle {
  margin-bottom: 30px;
  color: #59709d;
  font-size: 0.92rem;
}

.topic-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.topic-groups {
  position: relative;
  z-index: 1;
  display: flex;
  width: min(100%, 700px);
  margin: 0 auto;
  flex-direction: column;
  gap: 24px;
}

.topic-group {
  padding: 16px;
  border: 1px solid rgba(255, 255, 255, 0.84);
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.22);
  box-shadow: 6px 10px 20px rgba(133, 159, 207, 0.08), inset 1px 1px 7px rgba(255, 255, 255, 0.38);
}

.topic-group-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 4px 14px;
}

.topic-group-kicker {
  display: block;
  margin-bottom: 5px;
  color: #6f8fc3;
  font-size: 0.62rem;
  font-weight: 800;
  letter-spacing: 0.14em;
}

.topic-group-heading h2 {
  margin: 0;
  color: #214a91;
  font-size: 1.05rem;
  font-weight: 800;
}

.topic-group-count {
  flex: 0 0 auto;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.62);
  color: #6682b4;
  font-size: 0.72rem;
  font-weight: 700;
}

.topic-card {
  display: flex;
  min-height: 76px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px 16px 24px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.62);
  color: #203969;
  font-size: 1rem;
  font-weight: 750;
  text-decoration: none;
  box-shadow: 8px 12px 20px rgba(133, 159, 207, 0.14), inset 2px 2px 8px rgba(255, 255, 255, 0.62);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  width: 100%;
  border: 1px solid rgba(255, 255, 255, 0.9);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.topic-card:hover {
  border-color: rgba(35, 139, 255, 0.46);
  box-shadow: 10px 16px 26px rgba(87, 127, 194, 0.2), inset 2px 2px 8px rgba(255, 255, 255, 0.7);
  transform: translateY(-2px);
}

.topic-count {
  margin-left: 4px;
  color: #7992c2;
  font-size: 0.8rem;
  font-weight: 600;
}

.topic-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.topic-origin-class {
  color: #47619c;
  font-size: 0.72rem;
  font-weight: 700;
}

.topic-attempts {
  color: #6282b5;
  font-size: 0.72rem;
  font-weight: 600;
}

.topic-card.locked .topic-attempts {
  color: #a26969;
}

.topic-arrow {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 50%;
  background: linear-gradient(145deg, #238bff, #1649dc);
  color: #fff;
  font-size: 1.25rem;
  line-height: 1;
  box-shadow: 0 8px 14px rgba(28, 91, 220, 0.22);
}

.topic-state,
.topic-loading {
  color: #59709d;
}

.topic-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}

.topic-loading,
.topic-error,
.topic-empty {
  font-size: 0.9rem;
}

.topic-error {
  color: #dc3d55;
}

.topic-action-btn {
  padding: 13px 22px;
  border: 0;
  border-radius: 18px;
  background: linear-gradient(110deg, #238bff, #1649dc);
  color: #fff;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  box-shadow: 0 12px 20px rgba(28, 91, 220, 0.22);
  cursor: pointer;
}

.topic-action-btn:hover {
  background: linear-gradient(110deg, #3295ff, #1b53e4);
}

.topic-card.token-locked .topic-arrow {
  background: linear-gradient(145deg, #9db4d8, #758eb8);
  box-shadow: none;
  font-size: 1rem;
}

.topic-lock-label { color: #9a6a73; }
.topic-token-backdrop { position: fixed; z-index: 50; inset: 0; display: grid; place-items: center; padding: 20px; background: rgba(16, 38, 94, .34); backdrop-filter: blur(7px); }
.topic-token-modal { position: relative; width: min(420px, 100%); padding: 28px; border: 1px solid rgba(255, 255, 255, .9); border-radius: 24px; background: linear-gradient(145deg, #fff, #f1f6ff); box-shadow: 0 24px 60px rgba(42, 76, 139, .28); }
.topic-token-close { position: absolute; top: 14px; right: 15px; width: 30px; height: 30px; border: 0; border-radius: 50%; color: #6680aa; background: #eaf1fc; font-size: 1.25rem; line-height: 1; cursor: pointer; }
.topic-token-icon { display: grid; width: 48px; height: 48px; margin-bottom: 14px; place-items: center; border-radius: 15px; background: #e8f1ff; font-size: 1.4rem; }
.topic-token-kicker { color: #4781c7; font-size: .66rem; font-weight: 800; letter-spacing: .15em; }
.topic-token-modal h2 { margin-top: 6px; color: #10265e; font-size: 1.35rem; }.topic-token-modal p { margin-top: 7px; color: #6680aa; font-size: .82rem; line-height: 1.5; }.topic-token-modal label { display: flex; margin-top: 20px; flex-direction: column; gap: 7px; color: #49678f; font-size: .75rem; font-weight: 700; }.demo-token-hint { display: flex; flex-direction: column; gap: 5px; margin-top: 14px; padding: 11px 12px; border: 1px solid #c8ddf7; border-radius: 10px; color: #386796; background: #edf6ff; font-size: .78rem; line-height: 1.45; }.demo-token-hint strong { color: #1d5ea0; }.demo-token-hint code { padding: 2px 5px; border-radius: 5px; color: #123e70; background: #dcecff; font: inherit; font-weight: 800; letter-spacing: .06em; }.demo-token-use { align-self: flex-start; padding: 0; border: 0; color: #1767ae; background: transparent; font: inherit; font-size: .75rem; font-weight: 800; cursor: pointer; }.demo-token-use:hover { text-decoration: underline; }.topic-token-modal input { width: 100%; padding: 12px 13px; border: 1px solid #d2e0f3; border-radius: 11px; color: #244978; background: #fff; font: inherit; font-size: .86rem; outline: none; }.topic-token-modal input:focus { border-color: #438ae5; box-shadow: 0 0 0 4px rgba(67, 138, 229, .14); }.topic-token-modal .topic-error { margin-top: 9px; color: #c94e63; font-size: .76rem; }.topic-token-submit { width: 100%; margin-top: 18px; }

@media (max-width: 560px) {
  .topic-view {
    min-height: calc(100vh - 86px);
    min-height: calc(100svh - 86px);
    min-height: calc(100dvh - 86px);
    padding: 28px 16px 48px;
  }

  .topic-back {
    margin-bottom: 30px;
  }

  .topic-title {
    font-size: 1.85rem;
  }

  .topic-subtitle {
    margin-bottom: 24px;
  }

  .topic-card {
    min-height: 68px;
    padding: 13px 14px 13px 18px;
    border-radius: 19px;
    font-size: 0.92rem;
  }

  .topic-group {
    padding: 13px;
    border-radius: 20px;
  }

  .topic-group-heading {
    align-items: flex-start;
  }

  .topic-group-heading h2 {
    font-size: 0.96rem;
  }

  .topic-arrow {
    width: 34px;
    height: 34px;
    font-size: 1.1rem;
  }

  .topic-token-modal { padding: 24px 20px; border-radius: 20px; }
}
</style>
