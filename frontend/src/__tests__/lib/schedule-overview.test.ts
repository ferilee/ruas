import { describe, expect, it } from 'vitest';
import { formatElapsedSince, formatEndsIn } from '@/lib/schedule-overview';

describe('formatEndsIn', () => {
  it('tanpa batas waktu bila jadwal tidak punya waktu selesai', () => {
    expect(formatEndsIn(null)).toBe('Tanpa batas waktu');
  });

  it('memakai satuan jam sampai 48 jam', () => {
    expect(formatEndsIn(30 * 60)).toBe('Berakhir dalam kurang dari 1 jam');
    expect(formatEndsIn(5 * 3600)).toBe('Berakhir dalam 5 jam');
    expect(formatEndsIn(47 * 3600)).toBe('Berakhir dalam 47 jam');
  });

  it('beralih ke satuan hari pada 48 jam ke atas', () => {
    expect(formatEndsIn(48 * 3600)).toBe('Berakhir dalam 2 hari');
    expect(formatEndsIn(73 * 3600)).toBe('Berakhir dalam 3 hari');
  });
});

describe('formatElapsedSince', () => {
  const now = new Date('2026-11-29T12:00:00.000Z');

  it('menghitung jam dan hari yang sudah berlalu', () => {
    expect(formatElapsedSince('2026-11-29T11:30:00.000Z', now)).toBe('kurang dari 1 jam');
    expect(formatElapsedSince('2026-11-29T07:00:00.000Z', now)).toBe('5 jam');
    expect(formatElapsedSince('2026-11-26T12:00:00.000Z', now)).toBe('3 hari');
  });

  it('aman untuk nilai kosong atau tidak valid', () => {
    expect(formatElapsedSince(null, now)).toBe('');
    expect(formatElapsedSince('bukan-tanggal', now)).toBe('');
  });
});
