import { KELOMPOK, ambilDariGitHub, periksaKelompok, pesanKelompok } from "../../lib/cek-kembaran.mjs";
import { kabari } from "../../lib/kabari.mjs";

const { WEBHOOK = "", UJI = "false" } = process.env;

// exitCode, bukan process.exit(): lihat catatan di actions/cek-situs/main.mjs.
async function main() {
  const ambil = ambilDariGitHub();
  const pesan = [];
  for (const kelompok of KELOMPOK) {
    const hasil = await periksaKelompok(kelompok, ambil);
    const teks = pesanKelompok(hasil);
    console.log(teks ?? `OK  ${kelompok.nama} (${kelompok.berkas.length} berkas sama)`);
    if (teks) pesan.push(teks);
  }
  if (!pesan.length) return 0;

  const isi =
    `${pesan.join("\n")}\n` +
    "Perbaikan di satu repo belum disalin ke repo lain. Samakan isinya, atau keluarkan " +
    "berkasnya dari KELOMPOK di website-ops/lib/cek-kembaran.mjs kalau bedanya memang disengaja.";
  if (UJI === "true" || !WEBHOOK) {
    console.log(`Tidak dikirim ke grup (${UJI === "true" ? "mode uji" : "webhook kosong"}).`);
  } else {
    const hasil = await kabari(isi, { webhook: WEBHOOK, label: "website-ops" });
    if (!hasil.terkirim) console.log(`::warning::Grup TIDAK dikabari (${hasil.alasan}).`);
  }
  console.log(`::error::${pesan.length} kelompok berkas kembar tidak sama.`);
  return 1;
}

process.exitCode = await main();
