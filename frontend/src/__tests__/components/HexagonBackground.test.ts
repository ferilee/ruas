import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import HexagonBackground from '@/components/HexagonBackground.vue';

describe('HexagonBackground', () => {
  it('merender canvas hiasan yang tidak diumumkan pembaca layar', () => {
    const wrapper = mount(HexagonBackground, { props: { theme: 'light' } });
    const canvas = wrapper.find('canvas.hexagon-background');
    expect(canvas.exists()).toBe(true);
    expect(canvas.attributes('aria-hidden')).toBe('true');
    wrapper.unmount();
  });

  it('menerima tema gelap dan pergantian tema tanpa galat, juga tanpa canvas sungguhan', async () => {
    const wrapper = mount(HexagonBackground, { props: { theme: 'dark' } });
    await wrapper.setProps({ theme: 'light' });
    await wrapper.setProps({ theme: 'dark' });
    expect(wrapper.find('canvas').exists()).toBe(true);
    wrapper.unmount();
  });
});
