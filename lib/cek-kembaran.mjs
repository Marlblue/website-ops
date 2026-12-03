/**
 * Berkas kembar: berkas yang sengaja disalin sama persis ke beberapa repo situs, ditandai
 * komentar "Berkas ini sama persis di ...; ubah ketiganya bersamaan". Komentar itu cuma
 * permintaan. Perbaikan yang masuk ke satu repo dan lupa disalin ke yang lain tidak
 * memunculkan error apa pun, jadi repo-repo itu diam-diam berjalan dengan versi berbeda.
 * Pemeriksaan ini yang membuat lupa itu ketahuan.
 *
 * Kenapa bukan paket bersama: kode ini ikut dibundel ke cPanel lewat pack-cpanel.mjs dan
 * daftar paket runtime di audit-runtime-deps, beda di tiap repo. Memindahkannya ke paket
 * git berarti mengubah alur build ketiga situs sekaligus demi berkas yang jarang berubah.
 * Kalau kelompok di sini mulai sering berubah, pertimbangkan ulang.
 */

/**
 * Daftar kelompok. Semua berkas dalam satu kelompok harus sama setelah normalisasi().
 * Berkas yang memang beda per situs (handler form, ops-alert, apps-script) sengaja tidak
 * masuk: perbedaannya fitur, bukan kelalaian.
 */
export const KELOMPOK = [
  {
    nama: "ringkasan error server",
    berkas: [
      ["sdbi", "app/lib/serverErrorAlert.ts"],
      ["kalih-signature", "lib/server-error-alert.ts"],
      ["nawwaf_friends", "lib/server-error-alert.ts"],
      ["arasi", "lib/server-error-alert.ts"],
    ],
  },
  {
    nama: "instrumentation.ts",
    berkas: [
      ["kalih-signature", "instrumentation.ts"],
      ["nawwaf_friends", "instrumentation.ts"],
      ["arasi", "instrumentation.ts"],
    ],
  },
  {
    nama: "backup Sanity",
    berkas: [
      ["sdbi", "scripts/backup-sanity.mjs"],
      ["kalih-signature", "scripts/backup-sanity.mjs"],
      ["nawwaf_friends", "scripts/backup-sanity.mjs"],
      ["arasi", "scripts/backup-sanity.mjs"],
    ],
  },
  {
    nama: "dasar tes browser",
    berkas: [
      ["sdbi", "e2e/bantu.ts"],
      ["kalih-signature", "e2e/bantu.ts"],
      ["nawwaf_friends", "e2e/bantu.ts"],
      ["arasi", "e2e/bantu.ts"],
    ],
  },
  {
    nama: "server tes browser",
    berkas: [
      ["sdbi", "scripts/e2e-server.mjs"],
      ["kalih-signature", "scripts/e2e-server.mjs"],
      ["nawwaf_friends", "scripts/e2e-server.mjs"],
      ["arasi", "scripts/e2e-server.mjs"],
    ],
  },
  {
    nama: "validasi form",
    berkas: [
      ["nawwaf_friends", "lib/forms/validate.ts"],
      ["arasi", "lib/forms/validate.ts"],
    ],
  },
  {
    nama: "ID kiriman form",
    berkas: [
      ["nawwaf_friends", "lib/forms/submission-id.ts"],
      ["arasi", "lib/forms/submission-id.ts"],
    ],
  },
  {
    nama: "klien Sanity",
    berkas: [
      ["nawwaf_friends", "lib/sanity/client.ts"],
      ["arasi", "lib/sanity/client.ts"],
    ],
  },
  {
    nama: "aturan Dependabot",
    berkas: [
      ["sdbi", ".github/dependabot.yml"],
      ["kalih-signature", ".github/dependabot.yml"],
      ["nawwaf_friends", ".github/dependabot.yml"],
      ["arasi", ".github/dependabot.yml"],
    ],
  },
];

/**
 * Yang boleh beda di antara kembaran, dan tidak lebih:
 * - akhir baris CRLF/LF (kalih menyimpan sebagian berkas dengan CRLF);
 * - tanda kutip tunggal/ganda (sdbi memakai kutip tunggal, repo lain ganda);
 * - baris penanda "Berkas ini sama ...", yang daftar repo-nya wajar tertinggal.
 */
export function normalisasi(teks) {
  return teks
    .replace(/\r\n?/g, "\n")
    .replace(/'/g, '"')
    .split("\n")
    .filter((baris) => !baris.includes("Berkas ini sama"))
    .map((baris) => baris.trimEnd())
    .join("\n")
    .trimEnd();
}

/**
 * Bandingkan satu kelompok. `ambil(repo, path)` mengembalikan isi berkas, atau null kalau
 * berkasnya tidak ada. Hasilnya dikelompokkan per isi: satu varian berarti semua sama.
 */
export async function periksaKelompok(kelompok, ambil) {
  const hilang = [];
  const varian = new Map();
  for (const [repo, path] of kelompok.berkas) {
    const isi = await ambil(repo, path);
    if (isi === null) {
      hilang.push(`${repo}/${path}`);
      continue;
    }
    const kunci = normalisasi(isi);
    if (!varian.has(kunci)) varian.set(kunci, []);
    varian.get(kunci).push(`${repo}/${path}`);
  }
  return { nama: kelompok.nama, hilang, varian: [...varian.values()] };
}

/** Kalimat untuk grup tentang kelompok yang bermasalah, atau null kalau sehat. */
export function pesanKelompok({ nama, hilang, varian }) {
  const masalah = [];
  if (hilang.length) masalah.push(`tidak ditemukan: ${hilang.join(", ")}`);
  if (varian.length > 1) masalah.push(`isinya terbelah jadi ${varian.length} versi: ${varian.map((v) => `[${v.join(", ")}]`).join(" vs ")}`);
  return masalah.length ? `Berkas kembar "${nama}" ${masalah.join("; ")}.` : null;
}

/** Pengambil berkas dari cabang main repo publik di GitHub. */
export function ambilDariGitHub({ pemilik = "Marlblue", cabang = "main", fetchImpl = fetch } = {}) {
  return async (repo, path) => {
    const url = `https://raw.githubusercontent.com/${pemilik}/${repo}/${cabang}/${path}`;
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${url} membalas HTTP ${res.status}`);
    return res.text();
  };
}
