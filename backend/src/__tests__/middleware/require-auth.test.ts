import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getTokenUsernameMock } = vi.hoisted(() => ({
  getTokenUsernameMock: vi.fn(),
}));

vi.mock('../../services/user-service', () => ({
  createUserDb: () => ({}),
  hasUsers: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../lib/auth-store', () => ({
  getTokenUsername: getTokenUsernameMock,
}));

// Kewajiban ganti sandi sudah dicabut: middleware autentikasi tidak lagi
// menolak permintaan dengan 403 password_change_required. Bendera
// must_change_password pada baris lama tidak berarti apa-apa lagi —
// middleware bahkan tidak lagi membaca baris pengguna.
describe('require-auth tanpa penegakan ganti sandi', () => {
  beforeEach(() => {
    getTokenUsernameMock.mockReset();
  });

  it('meloloskan permintaan bertanda tangan masuk tanpa penolakan ganti sandi', async () => {
    getTokenUsernameMock.mockReturnValue('siswa1');
    const { createRequireAuth } = await import('../../middleware/require-auth');
    const app = new Hono();
    app.use(createRequireAuth({} as never, 'legacy-secret'));
    app.get('/terlindungi', (c) => c.json({ ok: true }));

    const res = await app.request('http://localhost/terlindungi', { headers: { 'x-auth-token': 'token-utama' } });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it('tetap menolak permintaan tanpa sesi login (401)', async () => {
    getTokenUsernameMock.mockReturnValue(null);
    const { createRequireAuth } = await import('../../middleware/require-auth');
    const app = new Hono();
    app.use(createRequireAuth({} as never, 'legacy-secret'));
    app.get('/terlindungi', (c) => c.json({ ok: true }));

    const res = await app.request('http://localhost/terlindungi');
    expect(res.status).toBe(401);
  });
});
