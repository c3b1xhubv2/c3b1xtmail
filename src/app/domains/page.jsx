"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import { MAIL_HOST, MX_PRIORITY } from "@/lib/config";

export default function DomainsPage() {
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { verified, detected, provider }
  const [toast, setToast] = useState(null);
  const [available, setAvailable] = useState([]);
  const inputRef = useRef(null);

  const flash = useCallback((t) => {
    setToast(t);
    window.clearTimeout(flash._t);
    flash._t = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const copy = useCallback(
    async (text, label = "Disalin") => {
      try {
        await navigator.clipboard.writeText(text);
        flash(label);
      } catch {
        flash("Gagal menyalin");
      }
    },
    [flash]
  );

  const loadAvailable = useCallback(async () => {
    try {
      const r = await fetch("/api/domains", { cache: "no-store" });
      setAvailable((await r.json()).domains || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadAvailable();
  }, [loadAvailable]);

  const verify = useCallback(async () => {
    const d = domain.trim().toLowerCase();
    if (!d) {
      flash("Ketik domain kamu dulu");
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const r = await fetch("/api/domains/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ domain: d }),
      });
      const data = await r.json();
      if (!r.ok) {
        setResult({ error: data.error || "Verifikasi gagal" });
      } else {
        setResult(data);
        if (data.verified) {
          flash("Domain aktif! 🎉");
          loadAvailable();
        }
      }
    } catch {
      setResult({ error: "Tidak bisa memeriksa sekarang. Coba lagi." });
    } finally {
      setBusy(false);
    }
  }, [domain, flash, loadAvailable]);

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Backdrop />

      <div className="relative mx-auto w-full max-w-3xl px-5 pb-24 pt-8 sm:pt-12">
        <TopNav />

        {/* Hero + verify */}
        <section className="mt-10 animate-riseIn">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-teal">
            Bring your own domain
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight text-cloud sm:text-5xl">
            Pakai domain <span className="grad-text animate-gradientShift">kamu sendiri.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
            Gunakan domain milikmu untuk menerima email sementara di {BRAND.name}.
            Tambahkan satu MX record, verifikasi, dan langsung aktif.
          </p>

          <div className="glass mt-7 rounded-3xl p-5 shadow-2xl shadow-black/40 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-mist">
              <ShieldGlyph />
              Verifikasi Domain
            </div>
            <p className="mt-2 text-sm text-mist">
              Ketik domain kamu untuk cek status MX-nya.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                ref={inputRef}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && verify()}
                placeholder="contoh-kamu.com"
                spellCheck={false}
                autoCapitalize="none"
                className="min-w-0 flex-1 rounded-2xl border border-edge bg-ink/60 px-4 py-3.5 font-mono text-sm text-cloud outline-none transition focus:border-teal/60 sm:text-base"
              />
              <button
                onClick={verify}
                disabled={busy}
                className="btn-sheen shrink-0 rounded-2xl bg-gradient-to-r from-teal via-indigo to-violet bg-[length:200%_auto] px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-200 hover:bg-[position:right_center] active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? "Memeriksa…" : "Verifikasi & Aktifkan"}
              </button>
            </div>

            {result && <ResultBanner result={result} mailHost={MAIL_HOST} />}
          </div>
        </section>

        {/* Setup steps */}
        <section className="mt-14">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-mist">
            Cara setup
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-cloud sm:text-3xl">
            Tiga langkah, selesai dalam 5 menit.
          </h2>

          <div className="mt-6 space-y-3">
            <Step n={1} title="Masuk ke panel DNS domain kamu">
              Login ke registrar / DNS provider kamu — misalnya Cloudflare,
              Niagahoster, Namecheap, GoDaddy, Hostinger, dll. Cari menu{" "}
              <b className="text-cloud">DNS Records</b> atau{" "}
              <b className="text-cloud">Zone Editor</b>.
            </Step>

            <Step n={2} title="Tambahkan MX record">
              <p className="mb-3 text-sm text-mist">Buat record baru dengan isian berikut:</p>
              <RecordTable mailHost={MAIL_HOST} priority={MX_PRIORITY} onCopy={copy} />
              <p className="mt-3 flex items-start gap-2 text-xs text-mist">
                <InfoGlyph />
                Beberapa panel memakai nama kosong atau domain lengkap (mis.{" "}
                <span className="font-mono">contoh-kamu.com</span>) sebagai
                ganti <span className="font-mono">@</span>. Keduanya artinya sama
                — root domain.
              </p>
            </Step>

            <Step n={3} title="Verifikasi di form di atas">
              DNS biasanya menyebar dalam 1–15 menit. Ketik domain kamu di kolom
              verifikasi di bagian atas halaman ini. Kalau MX sudah benar, domain
              langsung aktif dan bisa dipakai semua orang untuk generate alamat.
              <button
                onClick={() => {
                  inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  inputRef.current?.focus();
                }}
                className="mt-3 block text-sm font-semibold text-teal transition hover:text-cloud"
              >
                ← Ke form verifikasi
              </button>
            </Step>
          </div>
        </section>

        {/* Cloudflare example */}
        <section className="mt-12">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-mist">
            Contoh di Cloudflare
          </p>
          <div className="mt-3 overflow-hidden rounded-2xl border border-edge bg-ink/70">
            <div className="flex items-center gap-2 border-b border-edge px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-signal/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-teal/70" />
              <span className="ml-2 font-mono text-[11px] text-mist">
                dash.cloudflare.com → DNS → Records
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left font-mono text-xs">
                <thead className="text-mist">
                  <tr className="border-b border-edge">
                    <th className="px-4 py-2 font-medium">TYPE</th>
                    <th className="px-4 py-2 font-medium">NAME</th>
                    <th className="px-4 py-2 font-medium">CONTENT</th>
                    <th className="px-4 py-2 font-medium">PRIORITY</th>
                    <th className="px-4 py-2 font-medium">TTL</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-teal">MX</td>
                    <td className="px-4 py-3 text-cloud">@</td>
                    <td className="px-4 py-3 text-teal">{MAIL_HOST}</td>
                    <td className="px-4 py-3 text-cloud">{MX_PRIORITY}</td>
                    <td className="px-4 py-3 text-mist">Auto</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Available domains */}
        {available.length > 0 && (
          <section className="mt-12">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-mist">
              Domain yang sudah aktif
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {available.map((d) => (
                <button
                  key={d}
                  onClick={() => copy("@" + d, "Domain disalin")}
                  title="Klik untuk menyalin"
                  className="rounded-full border border-edge bg-panel/70 px-3.5 py-1.5 font-mono text-xs text-cloud transition hover:border-teal/50 hover:text-teal"
                >
                  @{d}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* FAQ */}
        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold text-cloud sm:text-3xl">
            Pertanyaan Umum
          </h2>
          <div className="mt-5 space-y-2.5">
            {FAQ.map((f) => (
              <Faq key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </section>

        <Footer />
      </div>

      <Toast text={toast} />
    </main>
  );
}

/* ---------- result banner ---------- */

function ResultBanner({ result, mailHost }) {
  if (result.error) {
    return (
      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-red/40 bg-red/10 p-4 text-sm text-red">
        <WarnGlyph />
        <span>{result.error}</span>
      </div>
    );
  }
  if (result.verified) {
    return (
      <div className="mt-4 rounded-2xl border border-teal/40 bg-teal/10 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-teal">
          <CheckGlyph />
          {result.domain} aktif dan siap dipakai
        </div>
        <p className="mt-1 pl-7 font-mono text-xs text-mist">
          MX terdeteksi: {result.detected || "—"}
          {result.provider === "cloudflare" && " · Cloudflare Email Routing"}
        </p>
      </div>
    );
  }
  return (
    <div className="mt-4 rounded-2xl border border-signal/40 bg-signal/10 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-signal">
        <ClockGlyph />
        Belum terverifikasi
      </div>
      <p className="mt-1 pl-7 text-xs text-mist">
        {result.detected
          ? `MX yang kami lihat: ${result.detected}. Pastikan mengarah ke `
          : "Kami belum melihat MX record. Tambahkan MX yang mengarah ke "}
        <span className="font-mono text-cloud">{mailHost}</span>. DNS bisa perlu
        1–15 menit untuk menyebar, lalu coba lagi.
      </p>
    </div>
  );
}

/* ---------- record table ---------- */

function RecordTable({ mailHost, priority, onCopy }) {
  const rows = [
    { k: "TYPE", v: "MX", copy: false, accent: true },
    { k: "NAME / HOST", v: "@", copy: true },
    { k: "VALUE / TARGET", v: mailHost, copy: true, accent: true },
    { k: "PRIORITY", v: String(priority), copy: true },
    { k: "TTL", v: "Auto (atau 3600)", copy: false },
  ];
  return (
    <div className="overflow-hidden rounded-2xl border border-edge">
      {rows.map((r, i) => (
        <div
          key={r.k}
          className={
            "flex items-center justify-between gap-3 px-4 py-3 " +
            (i % 2 ? "bg-ink/40" : "bg-panel/50")
          }
        >
          <span className="text-xs uppercase tracking-wide text-mist">{r.k}</span>
          {r.copy ? (
            <button
              onClick={() => onCopy(r.v, `${r.k.split(" ")[0]} disalin`)}
              title="Klik untuk menyalin"
              className={
                "group flex items-center gap-2 font-mono text-sm transition " +
                (r.accent ? "text-teal hover:text-cloud" : "text-cloud hover:text-teal")
              }
            >
              {r.v}
              <CopyGlyph className="opacity-40 transition group-hover:opacity-100" />
            </button>
          ) : (
            <span
              className={
                "font-mono text-sm " + (r.accent ? "font-semibold text-teal" : "text-mist")
              }
            >
              {r.v}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- step ---------- */

function Step({ n, title, children }) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-start gap-4">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-teal/25 to-violet/25 font-display text-sm font-bold text-cloud">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-semibold text-cloud">{title}</h3>
          <div className="mt-2 text-sm leading-relaxed text-mist">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- FAQ ---------- */

const FAQ = [
  {
    q: "Berapa biayanya?",
    a: `Gratis. Kamu hanya perlu punya domain sendiri dan menambahkan satu MX record. Tidak ada biaya tambahan dari ${BRAND.name}.`,
  },
  {
    q: "Apakah domain saya jadi publik?",
    a: "Ya. Setelah aktif, siapa pun bisa membuat alamat di domainmu dan membaca email yang masuk ke alamat itu. Jangan pakai domain yang menerima email penting/pribadi.",
  },
  {
    q: "Kenapa verifikasi saya gagal padahal MX sudah dipasang?",
    a: "Propagasi DNS butuh waktu (1–15 menit, kadang lebih). Pastikan record bertipe MX, target-nya tepat, dan tidak ada MX lain yang bentrok. Coba verifikasi lagi setelah beberapa menit.",
  },
  {
    q: "Bisa pakai subdomain?",
    a: "Bisa. Tambahkan MX pada subdomain (mis. NAME diisi 'mail' untuk mail.domainku.com), lalu verifikasi subdomain lengkapnya di form.",
  },
  {
    q: "Apa yang terjadi kalau saya hapus MX-nya?",
    a: "Email berhenti masuk ke domainmu dan pada pengecekan berikutnya statusnya jadi tidak aktif. Pasang lagi MX record-nya untuk mengaktifkan kembali.",
  },
  {
    q: "Bagaimana cara melihat domain yang sudah saya tambahkan?",
    a: 'Domain yang berhasil diverifikasi muncul di daftar "Domain yang sudah aktif" di halaman ini dan otomatis tersedia di pemilih domain pada halaman utama.',
  },
];

function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-edge bg-panel/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <span className="text-sm font-medium text-cloud">{q}</span>
        <span
          className={
            "shrink-0 text-mist transition-transform duration-200 " +
            (open ? "rotate-180" : "")
          }
        >
          <ChevronGlyph />
        </span>
      </button>
      <div
        className={
          "grid transition-all duration-300 " +
          (open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")
        }
      >
        <div className="overflow-hidden">
          <p className="px-4 pb-4 text-sm leading-relaxed text-mist">{a}</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- chrome ---------- */

function TopNav() {
  return (
    <header className="flex items-center justify-between">
      <a href="/" className="flex items-center gap-3">
        <div className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-2xl border border-edge bg-panel">
          <BrandMark />
        </div>
        <span className="grad-text animate-gradientShift font-display text-lg font-bold">
          {BRAND.name}
        </span>
      </a>
      <a
        href="/"
        className="rounded-xl border border-edge bg-panel/60 px-3.5 py-2 text-xs font-medium text-mist transition hover:border-indigo/50 hover:text-cloud"
      >
        ← Kembali ke inbox
      </a>
    </header>
  );
}

function BrandMark() {
  const [ok, setOk] = useState(true);
  if (BRAND.logoSrc && ok) {
    return (
      <img
        src={BRAND.logoSrc}
        alt={BRAND.name}
        className="h-full w-full object-contain p-1"
        onError={() => setOk(false)}
      />
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" stroke="#8A93A6" strokeWidth="1.6" />
      <path d="M4 7l8 6 8-6" stroke="#8A93A6" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0 bg-ink" />
      <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-teal/20 blur-[110px] animate-floaty" />
      <div className="absolute right-[-6rem] top-32 h-96 w-96 rounded-full bg-violet/20 blur-[120px] animate-floaty [animation-delay:-6s]" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-edge pt-8 text-center">
      <p className="text-[11px] text-mist">
        {BRAND.name} · Dibuat oleh{" "}
        <span className="grad-text animate-gradientShift font-display font-semibold">
          {BRAND.creditName}
        </span>
      </p>
    </footer>
  );
}

function Toast({ text }) {
  return (
    <div
      className={
        "pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center transition-all duration-300 " +
        (text ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0")
      }
    >
      <div className="flex items-center gap-2 rounded-full border border-edge bg-panel/95 px-4 py-2.5 text-sm text-cloud shadow-xl shadow-black/40 backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-teal" />
        {text}
      </div>
    </div>
  );
}

/* ---------- glyphs ---------- */

function ShieldGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" stroke="#2DD4BF" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 12l2 2 4-4" stroke="#2DD4BF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function CopyGlyph({ className = "" }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none">
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
function CheckGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 12l2.5 2.5L16 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ClockGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function WarnGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 4l9 15H3l9-15z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 10v4M12 16.5v.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function InfoGlyph() {
  return (
    <svg className="mt-0.5 shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11v5M12 7.5v.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function ChevronGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
