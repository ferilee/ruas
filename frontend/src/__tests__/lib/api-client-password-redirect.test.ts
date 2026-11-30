import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchParticipantProfile } from '@/api/client';

// Dulu request() memaksa window.location.href = '/change-password' pada
// 403 password_change_required (dan sempat menimbulkan bootloop di halaman
// itu sendiri). Kewajiban ganti sandi kini dicabut dari server maupun
// klien: galat 403 apa pun hanya terlempar sebagai error biasa, tanpa
// navigasi paksa ke mana pun.

type LocationStub = {
  pathname: string;
  hrefAssignments: string[];
};

function stubLocation(pathname: string): LocationStub {
  const stub: LocationStub = { pathname, hrefAssignments: [] };
  const locationObject = {
    pathname,
    origin: 'http://localhost',
    get href() {
      return stub.hrefAssignments[stub.hrefAssignments.length - 1] ?? `http://localhost${pathname}`;
    },
    set href(value: string) {
      stub.hrefAssignments.push(value);
    },
  };
  Object.defineProperty(window, 'location', { value: locationObject, configurable: true, writable: true });
  return stub;
}

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const originalLocation = window.location;

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem('auth_token', 'token-uji');
});

afterEach(() => {
  Object.defineProperty(window, 'location', { value: originalLocation, configurable: true, writable: true });
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('request() — tanpa pengalihan paksa ganti sandi', () => {
  it('403 password_change_required dari halaman mana pun tidak lagi menavigasi, error tetap terlempar', async () => {
    const location = stubLocation('/');
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(403, { error: 'password_change_required', message: 'Silakan ubah sandi terlebih dahulu.' })));

    await expect(fetchParticipantProfile()).rejects.toMatchObject({ code: 'password_change_required' });
    expect(location.hrefAssignments).toEqual([]);
  });

  it('403 lain juga tidak menavigasi dan terlempar sebagai error berkode', async () => {
    const location = stubLocation('/change-password');
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(403, { error: 'forbidden', message: 'Akses ditolak.' })));

    await expect(fetchParticipantProfile()).rejects.toMatchObject({ code: 'forbidden' });
    expect(location.hrefAssignments).toEqual([]);
  });

  it('respons sukses mengembalikan data seperti biasa tanpa navigasi', async () => {
    const location = stubLocation('/change-password');
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { profile: { name: 'Siswa Uji' } })));

    await expect(fetchParticipantProfile()).resolves.toMatchObject({ name: 'Siswa Uji' });
    expect(location.hrefAssignments).toEqual([]);
  });

  it('401 tetap membersihkan token dan menavigasi ke /auth', async () => {
    const location = stubLocation('/change-password');
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, { error: 'unauthorized' })));

    await expect(fetchParticipantProfile()).rejects.toMatchObject({ code: 'unauthorized' });
    expect(location.hrefAssignments).toEqual(['/auth']);
    expect(sessionStorage.getItem('auth_token')).toBeNull();
  });
});
