/**
 * Masa berlaku domain dari RDAP registry-nya: data publik, tanpa login ke registrar mana
 * pun. Server dipilih dari TLD.
 */

/**
 * Server RDAP per TLD, diambil dari daftar resmi IANA (https://data.iana.org/rdap/dns.json).
 * Ditulis tetap di sini, bukan dibaca dari IANA tiap run, karena daftarnya jarang berubah
 * dan satu permintaan tambahan berarti satu titik gagal tambahan setiap Senin.
 *
 * Dulu cuma Verisign (.com) yang dipakai untuk semua domain, jadi arasinusa.co.id gagal
 * setiap minggu dan grup dikabari "tidak bisa dicek", padahal domainnya sehat sampai 2027.
 * Satu server registry .id (PANDI) melayani semua turunannya: .co.id, .or.id, .web.id.
 */
const SERVER_RDAP = {
  com: "https://rdap.verisign.com/com/v1/",
  id: "https://rdap.pandi.id/rdap/",
};

/** Alamat RDAP untuk satu domain, atau null kalau TLD-nya belum dikenal di SERVER_RDAP. */
export function alamatRdap(domain) {
  const tld = domain.toLowerCase().replace(/\.$/, "").split(".").pop();
  const server = SERVER_RDAP[tld];
  return server ? `${server}domain/${encodeURIComponent(domain)}` : null;
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI_MS = 86_400_000;

export function tanggalIndonesia(iso) {
  // Tanggal kedaluwarsa dibaca dalam WIB, zona tempat orang yang memperpanjang.
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000);
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Ambil tanggal habis dan nama registrar dari jawaban RDAP. null kalau bentuknya tak dikenal. */
export function bacaRdap(json) {
  const habis = json?.events?.find((e) => e.eventAction === "expiration")?.eventDate;
  if (!habis) return null;
  const reg = json.entities?.find((e) => e.roles?.includes("registrar"));
  const registrar = reg?.vcardArray?.[1]?.find((v) => v[0] === "fn")?.[3] ?? "registrar domain";
  return { habis, registrar };
}

/**
 * Pesan pengingat, atau null kalau masih lebih dari `batasHari`. Pesannya ditulis siap
 * diteruskan ke pemegang akun domain, yang di tim ini bukan orang yang membaca grup.
 */
export function pesanPengingat(domain, { habis, registrar }, { sekarang = Date.now(), batasHari = 60, paksa = false } = {}) {
  const sisa = Math.floor((new Date(habis).getTime() - sekarang) / HARI_MS);
  if (sisa > batasHari && !paksa) return { sisa, pesan: null };
  const tingkat = sisa <= 14 ? "MENDESAK, DOMAIN HAMPIR HABIS" : "Pengingat domain";
  const keadaan = sisa < 0 ? `sudah habis ${-sisa} hari lalu` : `habis ${tanggalIndonesia(habis)} (${sisa} hari lagi)`;
  return {
    sisa,
    pesan:
      `${tingkat}: ${domain} ${keadaan}. Perpanjang lewat ${registrar}. ` +
      "Mohon diteruskan ke pemegang akun domain. Kalau sampai habis, situsnya berubah jadi halaman parkir.",
  };
}

export async function ambilRdap(domain, { fetchImpl = fetch, percobaan = 3, jedaMs = 20_000, tidur = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const url = alamatRdap(domain);
  // TLD yang tidak dikenal tidak dicoba ulang: menunggu 40 detik tidak akan mengubahnya.
  if (!url) return null;
  for (let i = 1; i <= percobaan; i++) {
    try {
      // Tipe yang dianjurkan standar RDAP. Verisign dan PANDI tidak mewajibkannya (diuji
      // 1 Desember 2026), tapi registry lain yang ditambahkan nanti belum tentu begitu.
      const res = await fetchImpl(url, { headers: { Accept: "application/rdap+json" }, signal: AbortSignal.timeout(30_000) });
      if (res.ok) {
        const data = bacaRdap(await res.json());
        if (data) return data;
      }
    } catch {
      // dicoba lagi di bawah
    }
    if (i < percobaan) await tidur(jedaMs);
  }
  return null;
}
