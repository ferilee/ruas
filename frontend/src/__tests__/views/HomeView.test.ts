import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import HomeView from '@/views/HomeView.vue';

const { fetchCurriculum, fetchParticipantProfile, fetchAssessmentSchedule, fetchTopics, fetchSchoolName, fetchSimakHandoffUrl, routerPush } = vi.hoisted(() => ({
  fetchCurriculum: vi.fn(),
  fetchParticipantProfile: vi.fn(),
  fetchAssessmentSchedule: vi.fn(),
  fetchTopics: vi.fn(),
  fetchSchoolName: vi.fn(),
  fetchSimakHandoffUrl: vi.fn(),
  routerPush: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  fetchCurriculum,
  fetchParticipantProfile,
  fetchAssessmentSchedule,
  fetchTopics,
  fetchSchoolName,
  fetchSimakHandoffUrl,
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: routerPush }),
}));

const scheduleByTopic = new Map<number, unknown>();
const topicsBySubject = new Map<number, unknown[]>();

function curriculumClass(id: number, label: string) {
  return { id, slug: `kelas-${id}`, label, academic_year: '2026/2027', grade: 10, program: 'Umum', section: null, display_order: id };
}

function subject(id: number, label: string, classId: number | null = null) {
  return {
    id,
    slug: `mapel-${id}`,
    label,
    display_order: id,
    max_attempts: 1,
    duration_minutes: 60,
    minimum_duration_minutes: 45,
    explanation_mode: 'hidden',
    show_correct_answer_on_wrong: false,
    class_id: classId,
    assessment_type_id: null,
  };
}

function topic(id: number, subjectId: number, label: string, classLabel: string | null = null) {
  return { id, subject_id: subjectId, class_id: null, class_label: classLabel, slug: `topik-${id}`, label, display_order: id, question_count: 10, requires_token: true };
}

function schedule(state: string) {
  return { topic_id: null, start_at: null, end_at: null, enabled: true, state, is_open: state === 'open', starts_in_seconds: 0 };
}

let wrapper: VueWrapper | null = null;

function mountHome() {
  wrapper = mount(HomeView);
  return wrapper;
}

describe('HomeView — seksi Sedang Berlangsung lintas mapel', () => {
  beforeEach(() => {
    sessionStorage.clear();
    scheduleByTopic.clear();
    topicsBySubject.clear();
    fetchCurriculum.mockReset();
    fetchParticipantProfile.mockReset();
    fetchAssessmentSchedule.mockReset();
    fetchTopics.mockReset();
    fetchSchoolName.mockReset();
    fetchSimakHandoffUrl.mockReset();
    routerPush.mockReset();

    fetchSchoolName.mockResolvedValue('SMK Negeri Pasirian');
    fetchSimakHandoffUrl.mockResolvedValue('');
    fetchParticipantProfile.mockResolvedValue(null);
    fetchCurriculum.mockResolvedValue({ classes: [], assessment_types: [], subjects: [] });
    fetchTopics.mockImplementation((subjectId: number) => Promise.resolve(topicsBySubject.get(subjectId) ?? []));
    fetchAssessmentSchedule.mockImplementation((id?: number) => {
      if (id !== undefined && scheduleByTopic.has(id)) return Promise.resolve(scheduleByTopic.get(id));
      return Promise.resolve(schedule('ended'));
    });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('menampilkan topik buka dari dua mapel berbeda beserta label mapel dan kelasnya', async () => {
    fetchCurriculum.mockResolvedValue({
      classes: [curriculumClass(1, '10 TKJ A')],
      assessment_types: [{ id: 1, slug: 'aas', label: 'Asesmen Akhir Semester', display_order: 1 }],
      subjects: [subject(7, 'Matematika'), subject(8, 'KKA')],
    });
    topicsBySubject.set(7, [topic(101, 7, 'Perakitan Komputer', '10 TKJ A'), topic(102, 7, 'Eksponen', '10 TKJ A')]);
    topicsBySubject.set(8, [topic(201, 8, 'Berpikir Komputasional')]);
    scheduleByTopic.set(101, schedule('open'));
    scheduleByTopic.set(102, schedule('ended'));
    scheduleByTopic.set(201, null);

    const view = mountHome();

    await vi.waitFor(() => expect(view.find('.live-sessions').exists()).toBe(true));
    const section = view.find('.live-sessions');
    expect(section.find('h2').text()).toBe('Sedang Berlangsung');
    const items = section.findAll('.live-session-item');
    expect(items).toHaveLength(2);
    expect(items[0].text()).toContain('Perakitan Komputer');
    expect(items[0].text()).toContain('Matematika');
    expect(items[0].text()).toContain('10 TKJ A');
    expect(items[1].text()).toContain('Berpikir Komputasional');
    expect(items[1].text()).toContain('KKA');
    expect(section.text()).not.toContain('Eksponen');
  });

  it('menyembunyikan seksi bila tidak ada sesi yang sedang buka', async () => {
    fetchCurriculum.mockResolvedValue({
      classes: [curriculumClass(1, '10 TKJ A')],
      assessment_types: [{ id: 1, slug: 'aas', label: 'Asesmen Akhir Semester', display_order: 1 }],
      subjects: [subject(7, 'Matematika')],
    });
    topicsBySubject.set(7, [topic(101, 7, 'Perakitan Komputer', '10 TKJ A'), topic(102, 7, 'Eksponen', '10 TKJ A')]);
    scheduleByTopic.set(101, schedule('ended'));
    scheduleByTopic.set(102, schedule('upcoming'));

    const view = mountHome();

    await vi.waitFor(() => expect(fetchTopics).toHaveBeenCalledWith(7));
    await flushPromises();
    expect(view.find('.live-sessions').exists()).toBe(false);
    expect(view.find('.selection-card').exists()).toBe(true);
  });

  it('klik butir menavigasi ke daftar topik mapel yang benar', async () => {
    fetchCurriculum.mockResolvedValue({
      classes: [curriculumClass(1, '10 TKJ A')],
      assessment_types: [{ id: 1, slug: 'aas', label: 'Asesmen Akhir Semester', display_order: 1 }],
      subjects: [subject(7, 'Matematika'), subject(8, 'KKA')],
    });
    topicsBySubject.set(7, [topic(101, 7, 'Perakitan Komputer', '10 TKJ A')]);
    topicsBySubject.set(8, [topic(201, 8, 'Berpikir Komputasional')]);
    scheduleByTopic.set(101, schedule('open'));
    scheduleByTopic.set(201, schedule('open'));

    const view = mountHome();

    await vi.waitFor(() => expect(view.findAll('.live-session-item').length).toBe(2));
    const kkaItem = view.findAll('.live-session-item').find((item) => item.text().includes('Berpikir Komputasional'));
    await kkaItem!.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/topics/8');
  });

  it('akun terkunci admin memindai mapel tunggal dari profilnya saja', async () => {
    sessionStorage.setItem('auth_token', 'token-uji');
    fetchParticipantProfile.mockResolvedValue({
      username: 'murid.satu',
      participant_code: 'M001',
      name: 'Murid Satu',
      gender: 'male',
      birth_date: '2010-01-01',
      subject_id: 8,
      subject_label: 'KKA',
      class_label: '10 TKJ A',
      assessment_type_label: 'Asesmen Akhir Semester',
      is_demo: false,
      is_complete: true,
    });
    topicsBySubject.set(7, [topic(101, 7, 'Perakitan Komputer', '10 TKJ A')]);
    topicsBySubject.set(8, [topic(201, 8, 'Berpikir Komputasional')]);
    scheduleByTopic.set(101, schedule('open'));
    scheduleByTopic.set(201, schedule('open'));

    const view = mountHome();

    await vi.waitFor(() => expect(view.find('.live-sessions').exists()).toBe(true));
    expect(fetchTopics).toHaveBeenCalledWith(8);
    expect(fetchTopics).not.toHaveBeenCalledWith(7);
    const items = view.findAll('.live-session-item');
    expect(items).toHaveLength(1);
    expect(items[0].text()).toContain('Berpikir Komputasional');
    expect(items[0].text()).toContain('KKA');
  });

  it('memindai ulang saat pilihan kelas berubah', async () => {
    fetchCurriculum.mockResolvedValue({
      classes: [curriculumClass(1, '10 TKJ A'), curriculumClass(2, '10 BD B')],
      assessment_types: [{ id: 1, slug: 'aas', label: 'Asesmen Akhir Semester', display_order: 1 }],
      subjects: [subject(7, 'Matematika', 1), subject(8, 'KKA', 2)],
    });
    topicsBySubject.set(7, [topic(101, 7, 'Topik Matematika', '10 TKJ A')]);
    topicsBySubject.set(8, [topic(201, 8, 'Topik KKA', '10 BD B')]);
    scheduleByTopic.set(101, schedule('open'));
    scheduleByTopic.set(201, schedule('open'));

    const view = mountHome();

    await vi.waitFor(() => expect(view.find('.live-sessions').exists()).toBe(true));
    expect(view.find('.live-sessions').text()).toContain('Topik Matematika');
    expect(view.find('.live-sessions').text()).not.toContain('Topik KKA');

    const classSelect = view.findAll('.ruas-select').find((entry) => entry.get('.ruas-select-trigger').attributes('aria-label') === 'Kelas');
    await classSelect!.get('.ruas-select-trigger').trigger('click');
    const option = classSelect!.findAll('.ruas-select-option').find((entry) => entry.text() === '10 BD B · 2026/2027');
    await option!.trigger('click');

    await vi.waitFor(() => expect(view.find('.live-sessions').text()).toContain('Topik KKA'));
    expect(fetchTopics).toHaveBeenCalledWith(8);
    expect(view.find('.live-sessions').text()).not.toContain('Topik Matematika');
  });
});
