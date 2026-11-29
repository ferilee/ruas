// Format waktu relatif untuk panel "Jadwal terbuka + Perlu perhatian"
// di halaman Jadwal. Satuan jam dipakai sampai 48 jam, sesudah itu
// hari — mengikuti kebutuhan guru membaca jendela ujian yang berjalan
// dalam hitungan jam, bukan minggu.

export function formatEndsIn(endsInSeconds: number | null): string {
  if (endsInSeconds === null) return 'Tanpa batas waktu';
  if (endsInSeconds <= 0) return 'Berakhir sekarang';
  const hours = Math.floor(endsInSeconds / 3600);
  if (hours < 1) return 'Berakhir dalam kurang dari 1 jam';
  if (hours < 48) return `Berakhir dalam ${hours} jam`;
  return `Berakhir dalam ${Math.floor(hours / 24)} hari`;
}

export function formatElapsedSince(iso: string | null, now: Date): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.floor((now.getTime() - then) / 1000));
  const hours = Math.floor(seconds / 3600);
  if (hours < 1) return 'kurang dari 1 jam';
  if (hours < 48) return `${hours} jam`;
  return `${Math.floor(hours / 24)} hari`;
}
