import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ScheduleOverviewPanel from '@/components/ScheduleOverviewPanel.vue';
import type { ScheduleOverview } from '@/types';

function overview(partial: Partial<ScheduleOverview> = {}): ScheduleOverview {
  return {
    summary: { open_count: 1, active_participants: 3, pending_grading_attempts: 2 },
    attention: [],
    open_schedules: [{
      topic_id: 10,
      topic_label: 'Eksponen',
      subject_label: 'Matematika',
      end_at: '2026-11-29T17:00:00.000Z',
      ends_in_seconds: 5 * 3600,
      in_progress: 3,
      completed: 7,
    }],
    ...partial,
  };
}

describe('ScheduleOverviewPanel', () => {
  it('menampilkan kartu ringkas, baris jadwal terbuka, dan keadaan perhatian yang tenang', () => {
    const wrapper = mount(ScheduleOverviewPanel, { props: { overview: overview() } });

    expect(wrapper.text()).toContain('Jadwal terbuka');
    expect(wrapper.text()).toContain('Peserta aktif');
    expect(wrapper.text()).toContain('Menunggu penilaian');
    expect(wrapper.text()).toContain('Tidak ada yang perlu perhatian saat ini.');
    expect(wrapper.text()).toContain('Eksponen');
    expect(wrapper.text()).toContain('Berlangsung');
    expect(wrapper.text()).toContain('Berakhir dalam 5 jam');
    expect(wrapper.text()).toContain('3 mengerjakan · 7 selesai');
  });

  it('memancarkan open-monitoring dengan topic_id saat tombol Monitoring diklik', async () => {
    const wrapper = mount(ScheduleOverviewPanel, { props: { overview: overview() } });

    const button = wrapper.findAll('button').find((item) => item.text() === 'Monitoring');
    await button?.trigger('click');

    expect(wrapper.emitted('open-monitoring')).toEqual([[10]]);
  });

  it('item penilaian kedaluwarsa memancarkan open-grading, item jadwal memancarkan open-schedule', async () => {
    const wrapper = mount(ScheduleOverviewPanel, {
      props: {
        overview: overview({
          attention: [
            { kind: 'grading_overdue', topic_id: 7, topic_label: 'Logaritma', start_at: null, end_at: null, attempt_count: 2, pending_answer_count: 3, oldest_completed_at: '2026-11-26T12:00:00.000Z' },
            { kind: 'ended_still_open', topic_id: 8, topic_label: 'Barisan', start_at: '2026-11-28T07:00:00.000Z', end_at: '2026-11-28T10:00:00.000Z' },
          ],
        }),
      },
    });

    expect(wrapper.text()).toContain('2 hasil dengan Uraian Singkat menunggu penilaian');
    expect(wrapper.text()).toContain('Jadwal sudah berakhir');

    const buttons = wrapper.findAll('button');
    await buttons.find((item) => item.text() === 'Buka penilaian')?.trigger('click');
    await buttons.find((item) => item.text() === 'Atur jadwal')?.trigger('click');

    expect(wrapper.emitted('open-grading')).toEqual([[]]);
    expect(wrapper.emitted('open-schedule')).toEqual([[8]]);
  });
});
