import { describe, expect, it, vi } from 'vitest';
import { teacherAccessRequests } from '@/db/schema/teacher-access-requests';
import { users } from '@/db/schema/users';
import { createUser, resetUserPassword, updateUser, type UserInput } from '@/services/user-service';
import { reviewTeacherAccessRequest } from '@/services/teacher-access-request-service';

// Kebijakan sandi baru: tidak ada akun yang dipaksa mengganti sandi.
// createUser, updateUser (admin mengisi sandi), resetUserPassword, dan
// persetujuan pengajuan guru semuanya TIDAK boleh menyalakan
// must_change_password; ganti sandi menjadi fasilitas sukarela.

const userRow = {
  id: 7,
  username: 'siswa.baru',
  password_hash: 'hash-lama',
  display_name: 'Siswa Baru',
  class_id: 2,
  subject_id: 3,
  role: 'participant',
  active: 1,
  is_demo: 0,
  must_change_password: 0,
  created_by: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z'),
};

function selectChain(rows: unknown[]) {
  const resolved = Promise.resolve(rows);
  return {
    limit: vi.fn(async () => rows),
    then: resolved.then.bind(resolved),
    catch: resolved.catch.bind(resolved),
  };
}

function createFakeDb(rowsFor: (table: unknown) => unknown[]) {
  const inserted: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  const updated: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  const makeTx = () => ({
    insert: vi.fn((table: unknown) => ({
      values: vi.fn(async (values: Record<string, unknown>) => {
        inserted.push({ table, values });
        return [{ insertId: 7 }];
      }),
    })),
    update: vi.fn((table: unknown) => ({
      set: vi.fn((values: Record<string, unknown>) => {
        updated.push({ table, values });
        return { where: vi.fn(async () => [{ affectedRows: 1 }]) };
      }),
    })),
  });
  const tx = makeTx();
  const db = {
    select: vi.fn(() => ({
      from: vi.fn((table: unknown) => ({
        where: vi.fn(() => selectChain(rowsFor(table))),
      })),
    })),
    ...tx,
    transaction: vi.fn(async (callback: (txArg: typeof tx) => Promise<void>) => {
      await callback(tx);
    }),
  };
  return { db, inserted, updated };
}

const baseInput: UserInput = {
  username: 'siswa.baru',
  display_name: 'Siswa Baru',
  class_id: 2,
  subject_id: 3,
  role: 'participant',
  active: true,
  is_demo: false,
};

describe('kebijakan sandi tidak dipaksa (user-service)', () => {
  it('createUser menyimpan must_change_password 0 untuk akun baru', async () => {
    const { db, inserted } = createFakeDb(() => [userRow]);

    await createUser(db as never, { ...baseInput, password: 'sandi-awal' });

    const userInsert = inserted.find((entry) => entry.table === users);
    expect(userInsert).toBeDefined();
    expect(userInsert?.values.must_change_password).toBe(0);
  });

  it('updateUser dengan sandi baru dari admin tidak menyalakan kewajiban ganti sandi', async () => {
    const { db, updated } = createFakeDb(() => [userRow]);

    await updateUser(db as never, 7, { ...baseInput, password: 'sandi-dari-admin' });

    const userUpdate = updated.find((entry) => entry.table === users);
    expect(userUpdate).toBeDefined();
    expect(userUpdate?.values.password_hash).toEqual(expect.any(String));
    expect(userUpdate?.values.must_change_password).not.toBe(1);
  });

  it('resetUserPassword tetap menerbitkan sandi sementara tetapi tanpa kewajiban ganti', async () => {
    const { db, updated } = createFakeDb(() => [userRow]);

    const result = await resetUserPassword(db as never, 7);

    expect(result).not.toBeNull();
    if (result && 'temporaryPassword' in result) {
      expect(result.temporaryPassword).toEqual(expect.any(String));
      expect(result.temporaryPassword.length).toBeGreaterThan(0);
    } else {
      throw new Error('resetUserPassword seharusnya mengembalikan sandi sementara');
    }
    const userUpdate = updated.find((entry) => entry.table === users);
    expect(userUpdate?.values.must_change_password).toBe(0);
    expect(userUpdate?.values.password_hash).toEqual(expect.any(String));
    expect(userUpdate?.values.password_hash).not.toBe('hash-lama');
  });
});

describe('kebijakan sandi tidak dipaksa (persetujuan guru)', () => {
  it('akun Editor hasil persetujuan dibuat dengan must_change_password 0', async () => {
    const requestRow = {
      id: 12,
      username: 'guru.baru',
      display_name: 'Guru Baru',
      password_hash: 'hash-dari-pengajuan',
      contact: null,
      requested_class: null,
      requested_subject: null,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
      created_at: new Date('2026-01-01T00:00:00Z'),
      updated_at: new Date('2026-01-01T00:00:00Z'),
    };
    const { db, inserted } = createFakeDb((table) => (table === teacherAccessRequests ? [requestRow] : []));

    const result = await reviewTeacherAccessRequest(db as never, 12, 'approve', 'env-admin', null);

    expect(result).toBe('approved');
    const userInsert = inserted.find((entry) => entry.table === users);
    expect(userInsert).toBeDefined();
    expect(userInsert?.values.role).toBe('editor');
    expect(userInsert?.values.must_change_password).toBe(0);
  });
});
