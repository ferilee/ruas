import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import ChangePasswordView from '@/views/ChangePasswordView.vue';

// /change-password kini halaman sukarela: datang dari menu Ganti Sandi,
// punya jalan keluar "Kembali", dan sesudah berhasil pengguna kembali ke
// asalnya — ruang guru bila sesi ruang kerja tersimpan, selain itu beranda.
// Tidak ada lagi teks kewajiban atau sandi sementara login pertama.

const { changePassword, replace } = vi.hoisted(() => ({
  changePassword: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  changePassword,
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
}));

beforeEach(() => {
  sessionStorage.clear();
  changePassword.mockReset();
  changePassword.mockResolvedValue(undefined);
  replace.mockReset();
});

async function fillAndSubmit(wrapper: Awaited<ReturnType<typeof mountForm>>) {
  const inputs = wrapper.findAll('input[type="password"]');
  await inputs[0].setValue('sandi-baru-kuat');
  await inputs[1].setValue('sandi-baru-kuat');
  await wrapper.find('form').trigger('submit');
  await flushPromises();
}

function mountForm() {
  return mount(ChangePasswordView);
}

describe('ChangePasswordView sukarela', () => {
  it('memakai judul dan pengantar netral tanpa menyebut kewajiban atau login pertama', () => {
    const wrapper = mountForm();

    expect(wrapper.find('h1').text()).toBe('Ganti sandi');
    expect(wrapper.text()).not.toContain('login pertama');
    expect(wrapper.text()).not.toContain('Sandi sementara');
    expect(wrapper.text()).toContain('Kembali tanpa mengganti sandi');
  });

  it('tombol Kembali membawa murid ke beranda tanpa memanggil ubah sandi', async () => {
    const wrapper = mountForm();

    await wrapper.find('.change-password-back').trigger('click');
    await flushPromises();

    expect(changePassword).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('tombol Kembali membawa guru kembali ke ruang guru (/admin)', async () => {
    sessionStorage.setItem('admin_token', 'token-ruang-kerja');
    const wrapper = mountForm();

    await wrapper.find('.change-password-back').trigger('click');
    await flushPromises();

    expect(changePassword).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith('/admin');
  });

  it('sesudah berhasil mengganti, murid kembali ke beranda', async () => {
    const wrapper = mountForm();

    await fillAndSubmit(wrapper);

    expect(changePassword).toHaveBeenCalledWith('sandi-baru-kuat', 'sandi-baru-kuat');
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('sesudah berhasil mengganti, guru kembali ke ruang guru (/admin)', async () => {
    sessionStorage.setItem('admin_token', 'token-ruang-kerja');
    const wrapper = mountForm();

    await fillAndSubmit(wrapper);

    expect(changePassword).toHaveBeenCalledWith('sandi-baru-kuat', 'sandi-baru-kuat');
    expect(replace).toHaveBeenCalledWith('/admin');
  });

  it('konfirmasi yang berbeda menampilkan galat dan tidak memanggil ubah sandi', async () => {
    const wrapper = mountForm();
    const inputs = wrapper.findAll('input[type="password"]');
    await inputs[0].setValue('sandi-baru-kuat');
    await inputs[1].setValue('sandi-lain-sekali');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(changePassword).not.toHaveBeenCalled();
    expect(wrapper.find('.change-password-error').text()).toContain('Konfirmasi sandi tidak sama');
    expect(replace).not.toHaveBeenCalled();
  });
});
