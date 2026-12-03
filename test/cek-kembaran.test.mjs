import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { KELOMPOK, ambilDariGitHub, normalisasi, periksaKelompok, pesanKelompok } from "../lib/cek-kembaran.mjs";

const kelompok = { nama: "contoh", berkas: [["a", "x.ts"], ["b", "x.ts"], ["c", "x.ts"]] };
const dari = (isi) => async (repo) => (repo in isi ? isi[repo] : null);

describe("normalisasi", () => {
  it("menyamakan akhir baris, tanda kutip, dan baris penanda", () => {
    const sdbi = "// Berkas ini sama di sdbi saja\r\nconst a = 'x';  \r\n";
    const nawwaf = '// Berkas ini sama di nawwaf, kalih, sdbi, dan arasi\nconst a = "x";\n';
    assert.equal(normalisasi(sdbi), normalisasi(nawwaf));
  });

  it("tidak menyamakan perbedaan kode", () => {
    assert.notEqual(normalisasi("const a = 1;"), normalisasi("const a = 2;"));
  });
});

describe("periksaKelompok", () => {
  it("satu varian kalau semuanya sama", async () => {
    const hasil = await periksaKelompok(kelompok, dari({ a: "x", b: "x", c: "x\r\n" }));
    assert.equal(hasil.varian.length, 1);
    assert.equal(pesanKelompok(hasil), null);
  });

  it("menyebut repo mana yang terbelah", async () => {
    const hasil = await periksaKelompok(kelompok, dari({ a: "x", b: "y", c: "x" }));
    const pesan = pesanKelompok(hasil);
    assert.match(pesan, /2 versi/);
    assert.match(pesan, /\[a\/x\.ts, c\/x\.ts\] vs \[b\/x\.ts\]/);
  });

  it("melaporkan berkas yang hilang", async () => {
    const hasil = await periksaKelompok(kelompok, dari({ a: "x", b: "x" }));
    assert.match(pesanKelompok(hasil), /tidak ditemukan: c\/x\.ts/);
  });
});

describe("ambilDariGitHub", () => {
  it("null untuk 404, melempar untuk status lain", async () => {
    const ambil404 = ambilDariGitHub({ fetchImpl: async () => new Response("", { status: 404 }) });
    assert.equal(await ambil404("arasi", "x.ts"), null);
    const ambil500 = ambilDariGitHub({ fetchImpl: async () => new Response("", { status: 500 }) });
    await assert.rejects(ambil500("arasi", "x.ts"), /HTTP 500/);
  });

  it("membaca cabang main repo publik", async () => {
    let url;
    const ambil = ambilDariGitHub({ fetchImpl: async (u) => { url = u; return new Response("isi"); } });
    assert.equal(await ambil("arasi", "lib/a.ts"), "isi");
    assert.equal(url, "https://raw.githubusercontent.com/Marlblue/arasi/main/lib/a.ts");
  });
});

describe("KELOMPOK", () => {
  it("setiap kelompok punya minimal dua berkas dan tidak ada yang tercatat dua kali", () => {
    const semua = KELOMPOK.flatMap((k) => k.berkas.map(([r, p]) => `${r}/${p}`));
    assert.equal(new Set(semua).size, semua.length);
    for (const k of KELOMPOK) assert.ok(k.berkas.length >= 2, k.nama);
  });
});
