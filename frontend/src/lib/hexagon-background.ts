// Geometri murni latar heksagon menyala halaman login. Dipisah dari
// komponen canvas-nya agar bisa diuji tanpa canvas sungguhan.

export interface HexagonCell {
  x: number;
  y: number;
  /** 0..1 — pudar di kolom tengah tempat formulir, penuh di sisi layar. */
  fade: number;
  glow: number;
  accent: boolean;
  phase: number;
}

/** Jari-jari heksagon: lebih rapat di layar kecil. */
export function hexagonRadius(width: number): number {
  return width < 520 ? 19 : 24;
}

// Formulir login adalah kolom tengah selebar maksimal 520px tanpa kartu,
// langsung di atas latar. Heksagon karena itu ditipiskan di kolom tengah
// supaya teks tetap terbaca, lalu hidup penuh di sisi layar. Di layar
// kecil formulir memenuhi lebar, jadi semuanya ditipiskan merata.
export function hexagonCenterFade(x: number, width: number): number {
  if (width < 700) return 0.45;
  const fromCenter = Math.abs(x - width / 2);
  if (fromCenter <= 280) return 0.16;
  if (fromCenter >= 470) return 1;
  return 0.16 + 0.84 * ((fromCenter - 280) / 190);
}

/** Kuat nyala sel dari jaraknya ke kursor: 1 di kursor, 0 di luar jangkauan. */
export function hexagonGlow(distance: number, reach: number): number {
  return Math.pow(Math.max(0, 1 - distance / reach), 1.45);
}

/** Sarang heksagon runcing ke atas yang menutupi seluruh bidang. */
export function buildHexagonCells(width: number, height: number): HexagonCell[] {
  const radius = hexagonRadius(width);
  const stepX = Math.sqrt(3) * radius;
  const cells: HexagonCell[] = [];
  let row = 0;
  let n = 0;
  for (let y = 0; y < height + radius; y += radius * 1.5, row++) {
    for (let x = row % 2 ? stepX / 2 : 0; x < width + radius; x += stepX, n++) {
      cells.push({
        x,
        y,
        fade: hexagonCenterFade(x, width),
        glow: 0,
        // Sebagian kecil sel beraksen ungu, polanya tetap antar muatan.
        accent: Math.abs(Math.sin(n * 37.7) * 10000) % 9 < 1.2,
        phase: ((n % 17) / 17) * Math.PI * 2,
      });
    }
  }
  return cells;
}
