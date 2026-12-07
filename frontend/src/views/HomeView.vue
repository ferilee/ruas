<template>
  <div class="home-view">
    <section v-if="!openSessionsScanning && openSessions.length > 0" class="live-sessions" aria-labelledby="live-sessions-title">
      <div class="live-sessions-heading">
        <span class="live-sessions-kicker">SESI AKTIF</span>
        <h2 id="live-sessions-title">Sedang Berlangsung</h2>
      </div>
      <div class="live-sessions-list">
        <button
          v-for="session in openSessions"
          :key="`${session.subject_id}-${session.topic.id}`"
          type="button"
          class="live-session-item"
          @click="openSubjectTopics(session.subject_id)"
        >
          <span class="live-session-icon" aria-hidden="true">▶</span>
          <span class="live-session-copy">
            <strong>{{ session.topic.label }}</strong>
            <small>{{ session.subject_label }}<template v-if="session.topic.class_label"> · {{ session.topic.class_label }}</template></small>
          </span>
          <span class="live-session-arrow" aria-hidden="true">→</span>
        </button>
      </div>
    </section>

    <section class="selection-card" aria-labelledby="selection-title">
      <div class="selection-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <path d="M7 19 24 9l17 10-17 10L7 19Z" />
          <path d="M13 24v8c6 5 16 5 22 0v-8" />
          <path d="M41 20v10" />
          <path d="M38.5 34h5" />
        </svg>
      </div>

      <h1 id="selection-title">{{ pageTitle }}</h1>
      <p class="selection-subtitle">
        {{ assignmentLocked ? 'Penugasan asesmen Anda telah diatur langsung oleh admin.' : 'Pilih kelas, jenis asesmen, dan mata pelajaran untuk memulai asesmen' }}
      </p>

      <div v-if="participantProfile?.is_demo" class="demo-mode-notice" role="status">
        <strong>MODE DEMO AKTIF</strong>
        <span>Anda sedang mencoba dengan data contoh. Hasil demo tidak masuk laporan.</span>
      </div>

      <div class="selection-form">
        <div v-if="assignmentLocked" class="assignment-summary" aria-label="Penugasan asesmen">
          <div class="assignment-heading">
            <span class="assignment-kicker">Penugasan Anda</span>
            <span class="assignment-status"><span aria-hidden="true">✓</span> Diatur admin</span>
          </div>
          <template v-if="curriculumLoading && !participantProfile">
            <div class="assignment-row skeleton-row" aria-hidden="true"><span><span class="field-icon">◆</span> Kelas</span><span class="skeleton-bar"></span></div>
            <div class="assignment-row skeleton-row" aria-hidden="true"><span><span class="field-icon">▣</span> Jenis asesmen</span><span class="skeleton-bar"></span></div>
            <div class="assignment-row skeleton-row" aria-hidden="true"><span><span class="field-icon">▤</span> Mata pelajaran</span><span class="skeleton-bar"></span></div>
            <p class="assignment-loading-note" role="status">Memuat penugasan Anda…</p>
          </template>
          <template v-else>
            <div class="assignment-row"><span><span class="field-icon">◆</span> Kelas</span><strong>{{ participantProfile?.class_label || 'Belum ditetapkan' }}</strong></div>
            <div class="assignment-row"><span><span class="field-icon">▣</span> Jenis asesmen</span><strong>{{ participantProfile?.assessment_type_label || 'Belum ditetapkan' }}</strong></div>
            <div class="assignment-row"><span><span class="field-icon">▤</span> Mata pelajaran</span><strong>{{ participantProfile?.subject_label || 'Belum ditetapkan' }}</strong></div>
          </template>
        </div>

        <template v-else>
          <label class="select-field">
            <span class="field-label"><span class="field-icon">◆</span> Kelas:</span>
            <RuasSelect v-model="selectedClassId" :options="classOptions" :disabled="curriculumLoading || curriculum.classes.length === 0" placeholder="Pilih kelas..." aria-label="Kelas" />
          </label>

          <label class="select-field">
            <span class="field-label"><span class="field-icon">▣</span> Jenis Asesmen:</span>
            <RuasSelect v-model="selectedAssessmentTypeId" :options="assessmentTypeOptions" :disabled="curriculumLoading || curriculum.assessment_types.length === 0" placeholder="Pilih jenis asesmen..." aria-label="Jenis asesmen" />
          </label>

          <label class="select-field">
            <span class="field-label"><span class="field-icon">▤</span> Mata Pelajaran:</span>
            <RuasSelect v-model="selectedSubjectId" :options="subjectOptions" :disabled="curriculumLoading || filteredSubjects.length === 0" :placeholder="curriculumLoading ? 'Memuat mata pelajaran...' : 'Pilih mata pelajaran...'" aria-label="Mata pelajaran" />
          </label>
        </template>

        <p v-if="error" class="home-error" role="alert">{{ error }}</p>
        <p v-else-if="!assignmentLocked && filteredSubjects.length === 0 && !curriculumLoading" class="home-empty">Belum ada mata pelajaran untuk pilihan ini.</p>
        <p v-if="scheduleError" class="home-error" role="alert">{{ scheduleError }}</p>
        <p v-else-if="schedule && !schedule.is_open" class="schedule-notice">
          <template v-if="schedule.state === 'ended'">Jadwal asesmen ini sudah berakhir.</template>
          <template v-else-if="schedule.state === 'disabled'">Jadwal asesmen ini sedang dinonaktifkan oleh admin.</template>
          <template v-else>Asesmen dibuka pada {{ formatStartAt(schedule.start_at) }}. <strong>{{ formatRemaining(scheduleRemainingSeconds) }}</strong></template>
        </p>

        <button class="start-button" :disabled="curriculumLoading || scheduleLoading || !selectedSubjectId || !canStart" @click="startAssessment">
          <span aria-hidden="true">▶</span>
          {{ curriculumLoading || scheduleLoading ? 'Memuat...' : !selectedSubjectId && assignmentLocked ? 'Menunggu Penugasan' : canStart ? 'Mulai Asesmen' : 'Menunggu Jadwal' }}
        </button>

        <button v-if="error || scheduleError || (!assignmentLocked && !curriculumLoading && filteredSubjects.length === 0)" class="reload-button" @click="loadData">
          Coba Lagi
        </button>
      </div>
    </section>

    <button type="button" class="simak-link" :disabled="simakOpening" @click="openSimak">
      <span class="simak-link-icon" aria-hidden="true">↗</span>
      <span class="simak-link-copy"><strong>Buka SIMAK</strong><small>{{ simakOpening ? 'Menyiapkan sesi SIMAK Anda…' : 'Lanjut belajar di SIMAK tanpa masuk lagi' }}</small></span>
      <span class="simak-link-arrow" aria-hidden="true">{{ simakOpening ? '…' : '→' }}</span>
    </button>
    <p v-if="simakError" class="simak-link-error" role="alert">{{ simakError }}</p>

    <footer class="home-footer">Ruang Asesmen — Belajar dan berlatih dengan terarah.</footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { fetchAssessmentSchedule, fetchCurriculum, fetchParticipantProfile, fetchSchoolName, fetchTopics, fetchSimakHandoffUrl } from '@/api/client';
import { assessmentTitle } from '@/lib/school-title';
import { topicStateFromSchedule } from '@/lib/topic-state';
import RuasSelect from '@/components/RuasSelect.vue';
import type { AssessmentSchedule, CurriculumData, ParticipantProfile, Topic } from '@/types';

const router = useRouter();
const schoolName = ref<string | null>(null);
const pageTitle = computed(() => assessmentTitle(schoolName.value));
const curriculum = ref<CurriculumData>({ classes: [], assessment_types: [], subjects: [] });
const selectedClassId = ref<number | ''>('');
const selectedAssessmentTypeId = ref<number | ''>('');
const selectedSubjectId = ref<number | ''>('');
const curriculumLoading = ref(true);
const error = ref<string | null>(null);
const assignmentLocked = ref(Boolean(sessionStorage.getItem('auth_token')));
const participantProfile = ref<ParticipantProfile | null>(null);
const simakOpening = ref(false);
const simakError = ref<string | null>(null);
const schedule = ref<AssessmentSchedule | null>(null);
const scheduleLoading = ref(true);
const scheduleError = ref<string | null>(null);
const scheduleRemainingSeconds = ref(0);
let scheduleTimer: ReturnType<typeof setInterval> | undefined;

interface OpenSession {
  subject_id: number;
  subject_label: string;
  topic: Topic;
}

const openSessions = ref<OpenSession[]>([]);
const openSessionsScanning = ref(true);
let openSessionsScanId = 0;

const canStart = computed(() => schedule.value?.is_open === true && scheduleRemainingSeconds.value === 0);
const classOptions = computed(() => curriculum.value.classes.map((item) => ({ value: item.id, label: `${item.label} · ${item.academic_year}` })));
const assessmentTypeOptions = computed(() => curriculum.value.assessment_types.map((item) => ({ value: item.id, label: item.label })));
const filteredSubjects = computed(() => curriculum.value.subjects.filter((subject) => {
  const classMatches = subject.class_id == null || subject.class_id === Number(selectedClassId.value);
  const typeMatches = subject.assessment_type_id == null || subject.assessment_type_id === Number(selectedAssessmentTypeId.value);
  return classMatches && typeMatches;
}));
const subjectOptions = computed(() => filteredSubjects.value.map((subject) => ({ value: subject.id, label: subject.label })));

async function loadCurriculum() {
  curriculumLoading.value = true;
  error.value = null;

  try {
    if (assignmentLocked.value) {
      participantProfile.value = await fetchParticipantProfile();
      selectedSubjectId.value = participantProfile.value?.subject_id ?? '';
      if (!participantProfile.value?.subject_id) {
        error.value = 'Admin belum menetapkan penugasan asesmen untuk akun ini.';
      }
      return;
    }

    curriculum.value = await fetchCurriculum();
    selectedClassId.value = curriculum.value.classes[0]?.id ?? '';
    selectedAssessmentTypeId.value = curriculum.value.assessment_types[0]?.id ?? '';
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal memuat data.';
  } finally {
    curriculumLoading.value = false;
  }
}

async function loadSchedule(subjectId?: number) {
  scheduleLoading.value = true;
  scheduleError.value = null;

  try {
    schedule.value = await fetchAssessmentSchedule(subjectId);
    scheduleRemainingSeconds.value = schedule.value.starts_in_seconds;
  } catch (e) {
    schedule.value = null;
    scheduleError.value = e instanceof Error ? e.message : 'Gagal memuat jadwal asesmen.';
  } finally {
    scheduleLoading.value = false;
  }
}

async function loadSchoolName() {
  try {
    schoolName.value = await fetchSchoolName();
  } catch {
    schoolName.value = null;
  }
}

async function loadData() {
  await Promise.all([loadCurriculum(), loadSchedule(), loadSchoolName()]);
  if (assignmentLocked.value) {
    const profile = participantProfile.value;
    if (profile?.subject_id) {
      void scanOpenSessions([{ id: profile.subject_id, label: profile.subject_label }]);
    } else {
      openSessionsScanning.value = false;
    }
  }
}

// Seksi "Sedang Berlangsung" lintas mapel: pindai topik dari seluruh mapel
// yang tersedia bagi murid dan kumpulkan yang keadaannya 'open' dengan
// klasifikasi yang sama persis seperti halaman topik (lib/topic-state).
// Pemindaian berjalan di latar — formulir pilihan tetap bisa dipakai — dan
// kegagalan ambil data per mapel/topik dilewati diam-diam.
async function scanOpenSessions(subjects: { id: number; label: string }[]) {
  const scanId = ++openSessionsScanId;
  openSessionsScanning.value = true;
  const perSubject = await Promise.all(subjects.map(async (subject) => {
    let topics: Topic[];
    try {
      topics = await fetchTopics(subject.id);
    } catch {
      return [] as OpenSession[];
    }
    const openTopics = await Promise.all(topics.map(async (topic) => {
      try {
        return topicStateFromSchedule(await fetchAssessmentSchedule(topic.id)) === 'open' ? topic : null;
      } catch {
        return null;
      }
    }));
    return openTopics
      .filter((topic): topic is Topic => topic !== null)
      .map((topic) => ({ subject_id: subject.id, subject_label: subject.label, topic }));
  }));
  if (scanId !== openSessionsScanId) return;
  openSessions.value = perSubject.flat();
  openSessionsScanning.value = false;
}

function openSubjectTopics(subjectId: number) {
  router.push(`/topics/${subjectId}`);
}

function formatStartAt(value: string | null) {
  if (!value) return 'segera';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(value));
}

function formatRemaining(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours > 0
    ? `${hours}j ${minutes}m lagi`
    : minutes > 0
      ? `${minutes}m ${remainder}dtk lagi`
      : `${remainder}dtk lagi`;
}

// Serah-terima ke SIMAK: minta URL masuk tanpa login ke backend, lalu
// navigasikan peramban ke sana. Kegagalan selalu menjadi pesan lembut yang
// sama — murid tetap bisa membuka SIMAK dengan cara biasa.
async function openSimak() {
  if (simakOpening.value) return;
  simakOpening.value = true;
  simakError.value = null;
  try {
    const url = await fetchSimakHandoffUrl();
    window.location.href = url;
  } catch {
    simakError.value = 'SIMAK belum bisa dibuka otomatis — buka SIMAK seperti biasa.';
    simakOpening.value = false;
  }
}

function startAssessment() {
  if (selectedSubjectId.value && canStart.value) {
    router.push(`/topics/${selectedSubjectId.value}`);
  }
}

function chooseFirstSubject() {
  if (assignmentLocked.value) return;
  selectedSubjectId.value = filteredSubjects.value.length === 1 ? filteredSubjects.value[0].id : '';
}

watch([selectedClassId, selectedAssessmentTypeId], chooseFirstSubject);
watch(filteredSubjects, (subjects) => {
  if (assignmentLocked.value) return;
  void scanOpenSessions(subjects);
});
watch(selectedSubjectId, (subjectId) => {
  if (subjectId) void loadSchedule(Number(subjectId));
});

onMounted(() => {
  loadData();
  scheduleTimer = setInterval(() => {
    if (scheduleRemainingSeconds.value > 0) {
      scheduleRemainingSeconds.value -= 1;
    }
    if (scheduleRemainingSeconds.value === 0 && schedule.value?.state === 'upcoming') {
      schedule.value.is_open = true;
      schedule.value.state = 'open';
    }
    if (schedule.value?.end_at && new Date(schedule.value.end_at).getTime() <= Date.now()) {
      schedule.value.is_open = false;
      schedule.value.state = 'ended';
    }
  }, 1000);
});

onUnmounted(() => {
  if (scheduleTimer) clearInterval(scheduleTimer);
});
</script>

<style scoped>
.home-view {
  position: relative;
  display: flex;
  min-height: calc(100vh - 100px);
  min-height: calc(100svh - 100px);
  min-height: calc(100dvh - 100px);
  flex-direction: column;
  align-items: center;
  padding: 46px 20px 30px;
  overflow: hidden;
  background-color: #3f7fb8;
  background-image: radial-gradient(rgba(255, 255, 255, 0.13) 1px, transparent 1px);
  background-size: 26px 26px;
}

.selection-card {
  position: relative;
  z-index: 1;
  width: min(100%, 394px);
  padding: 32px 38px 36px;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 12px 30px rgba(21, 64, 100, 0.2);
  text-align: center;
}

.selection-icon {
  display: grid;
  width: 66px;
  height: 66px;
  margin: 0 auto 15px;
  place-items: center;
  border-radius: 50%;
  background: #397bb8;
  box-shadow: 0 8px 20px rgba(46, 110, 167, 0.24);
}

.selection-icon svg {
  width: 40px;
  height: 40px;
  fill: none;
  stroke: #fff;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

.selection-card h1 {
  color: #202d3b;
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.2;
}

.selection-subtitle {
  max-width: 260px;
  margin: 7px auto 26px;
  color: #8793a0;
  font-size: 0.8rem;
  line-height: 1.45;
}

.selection-form {
  display: flex;
  flex-direction: column;
  gap: 17px;
  text-align: left;
}

.select-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.field-label {
  color: #26384a;
  font-size: 0.78rem;
  font-weight: 700;
}

.field-icon {
  display: inline-block;
  width: 16px;
  color: #3679b5;
  font-size: 0.7rem;
  text-align: center;
}

.select-field select {
  width: 100%;
  min-height: 44px;
  padding: 0 13px;
  border: 1px solid #dbe3eb;
  border-radius: 10px;
  outline: none;
  background: #fff;
  color: #35495c;
  font: inherit;
  font-size: 0.82rem;
  box-shadow: 0 3px 9px rgba(37, 71, 101, 0.08);
  cursor: pointer;
}

.select-field select:focus {
  border-color: #397bb8;
  box-shadow: 0 0 0 3px rgba(57, 123, 184, 0.14);
}

.select-field select:disabled {
  color: #7f8b97;
  background: #f8fafc;
  cursor: default;
}

.home-error,
.home-empty {
  margin-top: -3px;
  color: #c53030;
  font-size: 0.76rem;
  text-align: center;
}

.home-empty {
  color: #778899;
}

.start-button {
  width: 100%;
  min-height: 46px;
  margin-top: 4px;
  border: 0;
  border-radius: 10px;
  background: #397bb8;
  color: #fff;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  box-shadow: 0 7px 14px rgba(46, 110, 167, 0.22);
  cursor: pointer;
  transition: background 0.15s, transform 0.15s, box-shadow 0.15s;
}

.start-button:hover:not(:disabled) {
  background: #2f6da7;
  box-shadow: 0 9px 17px rgba(46, 110, 167, 0.28);
  transform: translateY(-1px);
}

.start-button:disabled {
  background: #a9bfd2;
  box-shadow: none;
  cursor: not-allowed;
}

.start-button span {
  margin-right: 7px;
  font-size: 0.75rem;
}

.reload-button {
  align-self: center;
  border: 0;
  background: transparent;
  color: #397bb8;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.home-footer {
  position: relative;
  z-index: 1;
  margin-top: 12px;
  padding: 8px 18px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.94);
  color: #6d7884;
  font-size: 0.68rem;
  box-shadow: 0 3px 8px rgba(21, 64, 100, 0.1);
}

.live-sessions {
  position: relative;
  z-index: 1;
  width: min(100%, 520px);
  margin-bottom: 14px;
  padding: 16px 18px 18px;
  border: 1px solid rgba(255, 255, 255, .82);
  border-radius: 18px;
  background: rgba(255, 255, 255, .72);
  box-shadow: 8px 10px 18px rgba(133, 159, 207, .12), inset 2px 2px 8px rgba(255, 255, 255, .65);
}

.live-sessions-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 12px;
}

.live-sessions-kicker {
  color: #21815e;
  font-size: .66rem;
  font-weight: 800;
  letter-spacing: .12em;
}

.live-sessions-heading h2 {
  color: #10265e;
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.live-sessions-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.live-session-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, .9);
  border-radius: 14px;
  color: #244978;
  background: rgba(255, 255, 255, .85);
  box-shadow: 4px 6px 14px rgba(118, 146, 197, .12);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease;
}

.live-session-item:hover { border-color: rgba(33, 129, 94, .45); background: rgba(255, 255, 255, .97); transform: translateY(-1px); }
.live-session-icon { display: grid; width: 30px; height: 30px; flex: 0 0 auto; place-items: center; border-radius: 50%; color: #fff; background: #21815e; font-size: .62rem; }
.live-session-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 2px; }
.live-session-copy strong { color: #203d75; font-size: .84rem; }
.live-session-copy small { color: #66809e; font-size: .7rem; }
.live-session-arrow { color: #21815e; font-size: 1.1rem; }

.simak-link {
  position: relative;
  z-index: 1;
  display: flex;
  width: min(100%, 520px);
  align-items: center;
  gap: 12px;
  margin-top: 8px;
  padding: 14px 17px;
  border: 1px solid rgba(255, 255, 255, .82);
  border-radius: 18px;
  color: #244978;
  background: rgba(255, 255, 255, .72);
  box-shadow: 8px 10px 18px rgba(133, 159, 207, .12), inset 2px 2px 8px rgba(255, 255, 255, .65);
  text-decoration: none;
  transition: border-color .16s ease, background .16s ease, transform .16s ease;
}

.simak-link:hover { border-color: rgba(35, 139, 255, .52); background: rgba(255, 255, 255, .92); transform: translateY(-1px); }
.simak-link-icon { display: grid; width: 32px; height: 32px; flex: 0 0 auto; place-items: center; border: 1px solid #8bb5e4; border-radius: 10px; color: #236bdc; background: #e7f1ff; font-size: 1.05rem; font-weight: 800; }
.simak-link-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 2px; }
.simak-link-copy strong { color: #234978; font-size: .78rem; }
.simak-link-copy small { color: #66809e; font-size: .69rem; }
.simak-link-arrow { color: #356fbd; font-size: 1.1rem; }
button.simak-link { font: inherit; text-align: left; cursor: pointer; }
button.simak-link:disabled { cursor: wait; opacity: .78; transform: none; }
.simak-link-error { position: relative; z-index: 1; width: min(100%, 520px); margin-top: 2px; color: #b3374a; font-size: .72rem; line-height: 1.5; text-align: center; }

@media (max-width: 520px) {
  .selection-card {
    padding: 28px 24px 30px;
  }

  .home-header {
    min-height: 86px;
  }

  .header-actions {
    right: 14px;
    gap: 5px;
  }

  .landing-link,
  .admin-link {
    font-size: 0.66rem;
  }

  .landing-link {
    padding: 7px 8px;
  }

  .brand-mark {
    width: 44px;
    height: 44px;
  }

  .brand-copy strong {
    font-size: 1.08rem;
  }

  .home-view {
    min-height: calc(100vh - 86px);
    min-height: calc(100svh - 86px);
    min-height: calc(100dvh - 86px);
    padding-top: 30px;
  }
}
</style>

<style scoped>
.home-view {
  min-height: calc(100vh - 100px);
  min-height: calc(100svh - 100px);
  min-height: calc(100dvh - 100px);
  padding: 34px 20px 52px;
  background:
    radial-gradient(circle at 50% 34%, rgba(255, 255, 255, 0.94), transparent 34%),
    linear-gradient(145deg, #f3f7ff 0%, #e7efff 52%, #d6e4fc 100%);
}

.home-view::before,
.home-view::after {
  position: absolute;
  border: 1px solid rgba(255, 255, 255, 0.75);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.13);
  box-shadow: inset 10px 10px 24px rgba(255, 255, 255, 0.28), 0 12px 30px rgba(105, 145, 212, 0.08);
  content: '';
  pointer-events: none;
}

.home-view::before {
  width: 430px;
  height: 430px;
  top: -250px;
  left: -180px;
}

.home-view::after {
  width: 360px;
  height: 360px;
  right: -175px;
  bottom: -190px;
}

.selection-card {
  width: min(100%, 520px);
  padding: 18px 40px 24px;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.selection-icon {
  width: 126px;
  height: 126px;
  margin-bottom: 22px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 34px;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.88), rgba(225, 236, 255, 0.72));
  box-shadow: 14px 16px 28px rgba(119, 148, 203, 0.2), inset 4px 4px 12px rgba(255, 255, 255, 0.85);
}

.selection-icon svg {
  width: 76px;
  height: 76px;
  stroke: #1760dc;
}

.selection-card h1 {
  color: #10265e;
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.04em;
}

.selection-subtitle {
  max-width: 310px;
  margin: 8px auto 30px;
  color: #59709d;
  font-size: 0.88rem;
  line-height: 1.6;
}

.selection-form {
  gap: 16px;
}

.assignment-summary {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 18px;
  border: 1px solid rgba(255, 255, 255, 0.92);
  border-radius: 22px;
  background: rgba(245, 249, 255, 0.62);
  box-shadow: 8px 10px 18px rgba(133, 159, 207, 0.13), inset 2px 2px 8px rgba(255, 255, 255, 0.55);
}

.demo-mode-notice {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: min(100%, 390px);
  margin: 0 auto 16px;
  padding: 11px 14px;
  border: 1px solid rgba(208, 161, 48, 0.45);
  border-radius: 16px;
  background: rgba(255, 248, 219, 0.88);
  color: #765214;
  font-size: 0.72rem;
  line-height: 1.45;
  text-align: left;
}

.demo-mode-notice strong {
  color: #8a5c09;
  font-size: 0.7rem;
  letter-spacing: 0.08em;
}

.demo-mode-notice span {
  color: #927345;
}

.assignment-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 4px;
}

.assignment-kicker {
  color: #173c83;
  font-size: 0.78rem;
  font-weight: 800;
}

.assignment-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #21815e;
  font-size: 0.68rem;
  font-weight: 800;
}

.skeleton-bar { display: inline-block; width: 130px; height: 14px; border-radius: 6px; background: linear-gradient(90deg, #e3ebf5, #f2f7fc, #e3ebf5); background-size: 200% 100%; animation: skeleton-pulse 1.2s ease-in-out infinite; }
.assignment-loading-note { color: #7186a8; font-size: .76rem; }
@keyframes skeleton-pulse { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
.assignment-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding-top: 10px;
  border-top: 1px solid rgba(173, 197, 232, 0.52);
  color: #59709d;
  font-size: 0.72rem;
}

.assignment-row > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.assignment-row strong {
  color: #203d75;
  font-size: 0.78rem;
  text-align: right;
}

.select-field {
  gap: 7px;
}

.field-label {
  padding-left: 8px;
  color: #58709e;
  font-size: 0.76rem;
  font-weight: 700;
}

.field-icon {
  color: #236bdc;
}

.select-field select {
  min-height: 65px;
  padding: 0 18px;
  border: 1px solid rgba(255, 255, 255, 0.92);
  border-radius: 22px;
  background: rgba(245, 249, 255, 0.58);
  color: #203969;
  font-size: 0.84rem;
  box-shadow: 8px 10px 18px rgba(133, 159, 207, 0.16), inset 2px 2px 8px rgba(255, 255, 255, 0.55);
}

.select-field select:focus {
  border-color: rgba(35, 139, 255, 0.68);
  box-shadow: 0 0 0 3px rgba(35, 139, 255, 0.12), 8px 10px 18px rgba(133, 159, 207, 0.16);
}

.select-field select:disabled {
  color: #6b82ae;
  background: rgba(225, 236, 252, 0.62);
}

.home-error,
.home-empty {
  color: #dc3d55;
}

.home-empty {
  color: #59709d;
}

.schedule-notice {
  margin-top: -3px;
  color: #59709d;
  font-size: 0.76rem;
  line-height: 1.6;
  text-align: center;
}

.schedule-notice strong {
  display: block;
  color: #236bdc;
  font-size: 0.8rem;
}

.start-button {
  min-height: 65px;
  margin-top: 4px;
  border-radius: 25px;
  background: linear-gradient(110deg, #238bff, #1649dc);
  font-size: 0.95rem;
  box-shadow: 0 14px 24px rgba(28, 91, 220, 0.25);
}

.start-button:hover:not(:disabled) {
  background: linear-gradient(110deg, #3295ff, #1b53e4);
  box-shadow: 0 17px 28px rgba(28, 91, 220, 0.3);
}

.start-button:disabled {
  background: linear-gradient(110deg, #a7c1df, #91acd1);
  color: #fff;
}

.reload-button {
  color: #236bdc;
}

.home-footer {
  margin-top: 4px;
  padding: 8px 18px;
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.48);
  color: #6076a2;
  font-size: 0.65rem;
  letter-spacing: 0.08em;
  box-shadow: 4px 6px 14px rgba(118, 146, 197, 0.12);
}

@media (max-width: 520px) {
  .home-view {
    min-height: calc(100vh - 86px);
    min-height: calc(100svh - 86px);
    min-height: calc(100dvh - 86px);
    padding: 24px 16px 40px;
  }

  .selection-card {
    padding: 10px 14px 20px;
  }

  .selection-icon {
    width: 100px;
    height: 100px;
    margin-bottom: 18px;
    border-radius: 28px;
  }

  .selection-icon svg {
    width: 62px;
    height: 62px;
  }

  .selection-card h1 {
    font-size: 1.7rem;
  }

  .selection-subtitle {
    margin-bottom: 24px;
  }

  .assignment-summary {
    padding: 16px;
    border-radius: 18px;
  }

  .assignment-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 3px;
  }

  .assignment-row strong {
    text-align: left;
  }

  .select-field select,
  .start-button {
    min-height: 58px;
  }
}
</style>
