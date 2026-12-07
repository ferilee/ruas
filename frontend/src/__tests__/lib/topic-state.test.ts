import { describe, it, expect } from 'vitest';
import { topicStateFromSchedule, topicStateRank } from '@/lib/topic-state';
import type { AssessmentSchedule } from '@/types';

function schedule(state: AssessmentSchedule['state']): AssessmentSchedule {
  return {
    topic_id: 1,
    start_at: null,
    end_at: null,
    enabled: true,
    state,
    is_open: state === 'open',
    starts_in_seconds: 0,
  };
}

describe('topicStateFromSchedule', () => {
  it('menganggap topik tanpa jadwal sebagai open, sama seperti label kartu topik', () => {
    expect(topicStateFromSchedule(null)).toBe('open');
    expect(topicStateFromSchedule(undefined)).toBe('open');
  });

  it('memetakan state jadwal apa adanya', () => {
    expect(topicStateFromSchedule(schedule('open'))).toBe('open');
    expect(topicStateFromSchedule(schedule('upcoming'))).toBe('upcoming');
    expect(topicStateFromSchedule(schedule('disabled'))).toBe('disabled');
    expect(topicStateFromSchedule(schedule('ended'))).toBe('ended');
  });

  it('mengurutkan upcoming, lalu disabled, lalu ended', () => {
    expect(topicStateRank('upcoming')).toBeLessThan(topicStateRank('disabled'));
    expect(topicStateRank('disabled')).toBeLessThan(topicStateRank('ended'));
  });
});
