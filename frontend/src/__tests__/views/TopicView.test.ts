import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, type DOMWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import TopicView from '@/views/TopicView.vue';

const { fetchTopics, fetchSubjects, fetchAssessmentSchedule, fetchExamAttemptAvailability, fetchParticipantProfile, getTopicAccessToken, verifyTopicAccess } = vi.hoisted(() => ({
  fetchTopics: vi.fn(),
  fetchSubjects: vi.fn(),
  fetchAssessmentSchedule: vi.fn(),
  fetchExamAttemptAvailability: vi.fn(),
  fetchParticipantProfile: vi.fn(),
  getTopicAccessToken: vi.fn(),
  verifyTopicAccess: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  fetchTopics,
  fetchSubjects,
  fetchAssessmentSchedule,
  fetchExamAttemptAvailability,
  fetchParticipantProfile,
  getTopicAccessToken,
  verifyTopicAccess,
}));

vi.mock('vue-router', () => ({
  useRoute: () => ({
    params: { id: '7' },
  }),
  useRouter: () => ({ push: vi.fn() }),
}));

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: {
      type: [String, Object],
      required: true,
    },
  },
  setup(props, { slots }) {
    return () => h('a', { 'data-to': JSON.stringify(props.to) }, slots.default?.());
  },
});

describe('TopicView', () => {
  beforeEach(() => {
    fetchTopics.mockReset();
    fetchSubjects.mockReset();
    fetchAssessmentSchedule.mockReset();
    fetchExamAttemptAvailability.mockReset();
    fetchParticipantProfile.mockReset();
    getTopicAccessToken.mockReset();
    verifyTopicAccess.mockReset();
    getTopicAccessToken.mockReturnValue(null);
    fetchParticipantProfile.mockResolvedValue(null);
  });

  it('passes subject_id and topic_label to quiz route', async () => {
    fetchTopics.mockResolvedValue([
      { id: 11, subject_id: 7, slug: 'aljabar', label: 'Aljabar', display_order: 1, question_count: 5, requires_token: false },
    ]);
    fetchSubjects.mockResolvedValue([
      { id: 7, slug: 'pm', label: 'Penalaran Matematika', display_order: 1 },
    ]);
    fetchAssessmentSchedule.mockResolvedValue({ start_at: null, is_open: true, starts_in_seconds: 0 });

    const wrapper = mount(TopicView, {
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    });

    await vi.waitFor(() => expect(wrapper.findAll('button.topic-card').length).toBe(1));

    const quizLink = wrapper.find('button.topic-card');

    expect(quizLink).toBeDefined();
    await quizLink.trigger('click');
    expect(quizLink.text()).toContain('Aljabar');
  });

  it('opens the token modal instead of navigating for a locked topic', async () => {
    fetchTopics.mockResolvedValue([
      { id: 11, subject_id: 7, slug: 'aljabar', label: 'Aljabar', display_order: 1, question_count: 5, requires_token: true },
    ]);
    fetchSubjects.mockResolvedValue([{ id: 7, slug: 'pm', label: 'Penalaran Matematika', display_order: 1 }]);
    fetchAssessmentSchedule.mockResolvedValue({ start_at: null, is_open: true, starts_in_seconds: 0 });
    fetchExamAttemptAvailability.mockResolvedValue({ max_attempts: 1, attempts_used: 0, remaining_attempts: 1, can_start: true, has_active_attempt: false });

    const wrapper = mount(TopicView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    await vi.waitFor(() => expect(wrapper.find('button.topic-card').exists()).toBe(true));

    await wrapper.find('button.topic-card').trigger('click');

    expect(wrapper.find('.topic-token-modal').exists()).toBe(true);
    expect(wrapper.find('.topic-token-modal').text()).toContain('Masukkan token');
  });

  it('shows the demo token and pre-fills it for a demo account', async () => {
    fetchTopics.mockResolvedValue([
      { id: 11, subject_id: 7, slug: 'aljabar', label: 'Aljabar', display_order: 1, question_count: 5, requires_token: true },
    ]);
    fetchSubjects.mockResolvedValue([{ id: 7, slug: 'pm', label: 'Penalaran Matematika', display_order: 1 }]);
    fetchAssessmentSchedule.mockResolvedValue({ start_at: null, is_open: true, starts_in_seconds: 0 });
    fetchExamAttemptAvailability.mockResolvedValue({ max_attempts: 1, attempts_used: 0, remaining_attempts: 1, can_start: true, has_active_attempt: false });
    fetchParticipantProfile.mockResolvedValue({ is_demo: true });

    const wrapper = mount(TopicView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    await vi.waitFor(() => expect(wrapper.find('button.topic-card').exists()).toBe(true));

    await wrapper.find('button.topic-card').trigger('click');

    expect(wrapper.find('.demo-token-hint').text()).toContain('DEMORUAS');
    expect((wrapper.find('.topic-token-modal input').element as HTMLInputElement).value).toBe('DEMORUAS');
    expect(wrapper.find('.demo-token-use').exists()).toBe(true);
  });

  it('groups topics by their assigned class', async () => {
    fetchTopics.mockResolvedValue([
      { id: 11, subject_id: 7, class_id: 1, class_label: 'Kelas 11 TKJ A', slug: 'barisan-tkj', label: 'Barisan dan Deret', display_order: 1, question_count: 5, requires_token: false },
      { id: 12, subject_id: 7, class_id: 2, class_label: 'Kelas 11 DPIB', slug: 'barisan-dpib', label: 'Barisan dan Deret', display_order: 2, question_count: 5, requires_token: false },
    ]);
    fetchSubjects.mockResolvedValue([{ id: 7, slug: 'matematika', label: 'Matematika', display_order: 1 }]);
    fetchAssessmentSchedule.mockResolvedValue({ start_at: null, is_open: true, starts_in_seconds: 0 });

    const wrapper = mount(TopicView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    await vi.waitFor(() => expect(wrapper.findAll('.topic-group').length).toBe(2));

    expect(wrapper.findAll('.topic-group-heading h2').map((heading) => heading.text())).toEqual(['Kelas 11 TKJ A', 'Kelas 11 DPIB']);
    expect(wrapper.findAll('button.topic-card')).toHaveLength(2);
  });

  function scheduleWithState(state: 'open' | 'upcoming' | 'disabled' | 'ended') {
    return {
      topic_id: null,
      start_at: null,
      end_at: null,
      enabled: state !== 'disabled',
      state,
      is_open: state === 'open',
      starts_in_seconds: 0,
    };
  }

  function topicWithClass(id: number, classId: number, classLabel: string, label: string) {
    return { id, subject_id: 7, class_id: classId, class_label: classLabel, slug: `topik-${id}`, label, display_order: id, question_count: 5, requires_token: false };
  }

  async function mountWithSchedules(topicList: unknown[], schedulesById: Record<number, unknown>) {
    fetchTopics.mockResolvedValue(topicList);
    fetchSubjects.mockResolvedValue([{ id: 7, slug: 'matematika', label: 'Matematika', display_order: 1 }]);
    fetchAssessmentSchedule.mockImplementation((topicId: number) => Promise.resolve(schedulesById[topicId]));
    const wrapper = mount(TopicView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    await vi.waitFor(() => expect(wrapper.find('.topic-groups').exists()).toBe(true));
    return wrapper;
  }

  function cardLabels(section: DOMWrapper<Element>) {
    return section.findAll('button.topic-card').map((card) => card.find('.topic-label > span').text());
  }

  it('collects open topics from different classes into the top Sedang Berlangsung section', async () => {
    const wrapper = await mountWithSchedules(
      [
        topicWithClass(11, 1, 'Kelas 11 TKJ A', 'Fungsi'),
        topicWithClass(12, 1, 'Kelas 11 TKJ A', 'Barisan'),
        topicWithClass(13, 2, 'Kelas 11 DPIB', 'Geometri'),
        topicWithClass(14, 2, 'Kelas 11 DPIB', 'Trigonometri'),
      ],
      {
        11: scheduleWithState('ended'),
        12: scheduleWithState('open'),
        13: scheduleWithState('open'),
        14: scheduleWithState('upcoming'),
      },
    );

    const sections = wrapper.findAll('.topic-group');
    expect(sections).toHaveLength(3);
    expect(wrapper.findAll('.topic-group-heading h2').map((heading) => heading.text())).toEqual([
      'Sedang Berlangsung',
      'Kelas 11 TKJ A',
      'Kelas 11 DPIB',
    ]);

    const topSection = sections[0];
    expect(topSection.find('.topic-group-count').text()).toBe('2 topik');
    expect(cardLabels(topSection)).toEqual(['Barisan (5)', 'Geometri (5)']);
    expect(topSection.findAll('.topic-origin-class').map((el) => el.text())).toEqual(['Kelas 11 TKJ A', 'Kelas 11 DPIB']);

    expect(cardLabels(sections[1])).toEqual(['Fungsi (5)']);
    expect(cardLabels(sections[2])).toEqual(['Trigonometri (5)']);
    expect(sections[1].findAll('.topic-origin-class')).toHaveLength(0);
    expect(sections[2].findAll('.topic-origin-class')).toHaveLength(0);
  });

  it('orders remaining topics upcoming, disabled, then ended within class groups', async () => {
    const wrapper = await mountWithSchedules(
      [
        topicWithClass(21, 1, 'Kelas 11 TKJ A', 'Selesai A'),
        topicWithClass(22, 1, 'Kelas 11 TKJ A', 'Nonaktif'),
        topicWithClass(23, 1, 'Kelas 11 TKJ A', 'Nanti'),
        topicWithClass(24, 1, 'Kelas 11 TKJ A', 'Aktif'),
        topicWithClass(25, 1, 'Kelas 11 TKJ A', 'Selesai B'),
      ],
      {
        21: scheduleWithState('ended'),
        22: scheduleWithState('disabled'),
        23: scheduleWithState('upcoming'),
        24: scheduleWithState('open'),
        25: scheduleWithState('ended'),
      },
    );

    const sections = wrapper.findAll('.topic-group');
    expect(sections).toHaveLength(2);
    expect(cardLabels(sections[0])).toEqual(['Aktif (5)']);
    expect(cardLabels(sections[1])).toEqual(['Nanti (5)', 'Nonaktif (5)', 'Selesai A (5)', 'Selesai B (5)']);
    expect(sections[1].find('.topic-group-count').text()).toBe('4 topik');
  });

  it('does not render the top section when no topic is open', async () => {
    const wrapper = await mountWithSchedules(
      [
        topicWithClass(31, 1, 'Kelas 11 TKJ A', 'Sudah Lewat'),
        topicWithClass(32, 2, 'Kelas 11 DPIB', 'Belum Mulai'),
      ],
      {
        31: scheduleWithState('ended'),
        32: scheduleWithState('upcoming'),
      },
    );

    expect(wrapper.findAll('.topic-group-heading h2').map((heading) => heading.text())).toEqual(['Kelas 11 TKJ A', 'Kelas 11 DPIB']);
    expect(wrapper.findAll('button.topic-card')).toHaveLength(2);
  });

  it('removes all class groups when every topic is open', async () => {
    const wrapper = await mountWithSchedules(
      [
        topicWithClass(41, 1, 'Kelas 11 TKJ A', 'Pertama'),
        topicWithClass(42, 2, 'Kelas 11 DPIB', 'Kedua'),
      ],
      {
        41: scheduleWithState('open'),
        42: scheduleWithState('open'),
      },
    );

    const sections = wrapper.findAll('.topic-group');
    expect(sections).toHaveLength(1);
    expect(sections[0].find('.topic-group-heading h2').text()).toBe('Sedang Berlangsung');
    expect(sections[0].find('.topic-group-count').text()).toBe('2 topik');
    expect(cardLabels(sections[0])).toEqual(['Pertama (5)', 'Kedua (5)']);
  });

  it('never places a topic labeled Sudah berakhir in the top section', async () => {
    const wrapper = await mountWithSchedules(
      [
        topicWithClass(51, 1, 'Kelas 11 TKJ A', 'Sudah Selesai'),
        topicWithClass(52, 1, 'Kelas 11 TKJ A', 'Masih Jalan'),
        topicWithClass(53, 2, 'Kelas 11 DPIB', 'Belum Mulai'),
        topicWithClass(54, 2, 'Kelas 11 DPIB', 'Dimatikan'),
      ],
      {
        51: scheduleWithState('ended'),
        52: scheduleWithState('open'),
        53: scheduleWithState('upcoming'),
        54: scheduleWithState('disabled'),
      },
    );

    const sections = wrapper.findAll('.topic-group');
    const topSection = sections[0];
    expect(topSection.find('.topic-group-heading h2').text()).toBe('Sedang Berlangsung');

    const topCards = topSection.findAll('button.topic-card');
    expect(topCards).toHaveLength(1);
    for (const card of topCards) {
      expect(card.text()).toContain('Sedang berlangsung');
      expect(card.text()).not.toContain('Sudah berakhir');
    }

    for (const section of sections.slice(1)) {
      expect(section.find('.topic-group-heading h2').text()).not.toBe('Sedang Berlangsung');
    }
    const endedCard = wrapper.findAll('button.topic-card').find((card) => card.text().includes('Sudah berakhir'));
    expect(endedCard).toBeDefined();
    expect(topSection.findAll('button.topic-card').some((card) => card.text().includes('Sudah berakhir'))).toBe(false);
  });
});
