"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildAddress } from "@/lib/domains";
import { BRAND } from "@/lib/brand";

const STORAGE_KEY = "c3tmail.address";
const POLL_MS = 8000;

export default function TmailApp({ initialAddress = "" }) {
  const [domains, setDomains] = useState([]);
  const [address, setAddress] = useState(initialAddress || "");
  const [messages, setMessages] = useState([]);
  const [open, setOpen] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [pendingDomain, setPendingDomain] = useState(null);
  const [freshIds, setFreshIds] = useState(() => new Set());
  const seenRef = useRef(new Set());

  const domain = address.includes("@") ? address.split("@")[1] : domains[0];

  const showToast = useCallback((text) => {
    setToast(text);
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const syncUrl = useCallback((addr) => {
    try {
      window.history.replaceState(null, "", "/" + addr);
    } catch {}
  }, []);

  const fetchMessages = useCallback(async (addr) => {
    if (!addr) return;
    try {
      const res = await fetch(`/api/messages?address=${encodeURIComponent(addr)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      const list = data.messages || [];
      const incoming = new Set();
      for (const m of list) if (!seenRef.current.has(m.id)) incoming.add(m.id);
      if (incoming.size && seenRef.current.size) {
        setFreshIds(incoming);
        window.setTimeout(() => setFreshIds(new Set()), 1400);
      }
      for (const m of list) seenRef.current.add(m.id);
      setMessages(list);
    } catch {}
  }, []);

  const useAddress = useCallback(
    (addr, persist = true) => {
      seenRef.current = new Set();
      setMessages([]);
      setOpen(null);
      setAddress(addr);
      if (persist) {
        try {
          window.localStorage.setItem(STORAGE_KEY, addr);
        } catch {}
      }
      syncUrl(addr);
      fetchMessages(addr);
    },
    [fetchMessages, syncUrl]
  );

  // Load domain list, then decide which address to show
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let list = [];
      try {
        const res = await fetch("/api/domains", { cache: "no-store" });
        list = (await res.json()).domains || [];
      } catch {}
      if (cancelled) return;
      setDomains(list);

      if (initialAddress && initialAddress.includes("@")) {
        useAddress(initialAddress, false);
        return;
      }
      let saved = "";
      try {
        saved = window.localStorage.getItem(STORAGE_KEY) || "";
      } catch {}
      if (saved && saved.includes("@")) {
        useAddress(saved);
      } else if (list.length) {
        useAddress(buildAddress(list[0]));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll
  useEffect(() => {
    if (!address) return;
    const id = window.setInterval(() => fetchMessages(address), POLL_MS);
    return () => window.clearInterval(id);
  }, [address, fetchMessages]);

  const onRefresh = useCallback(async () => {
    setLoading(true);
    await fetchMessages(address);
    window.setTimeout(() => setLoading(false), 450);
  }, [address, fetchMessages]);

  const askNew = useCallback((targetDomain = null) => {
    setPendingDomain(targetDomain);
    setConfirmOpen(true);
  }, []);

  const confirmNew = useCallback(() => {
    const d = pendingDomain || domain || domains[0];
    setConfirmOpen(false);
    setPendingDomain(null);
    if (d) {
      useAddress(buildAddress(d));
      showToast("Alamat baru dibuat");
    }
  }, [pendingDomain, domain, domains, useAddress, showToast]);

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(address);
      showToast("Alamat disalin");
    } catch {
      showToast("Gagal menyalin");
    }
  }, [address, showToast]);

  const onShare = useCallback(async () => {
    const url = window.location.origin + "/" + address;
    try {
      if (navigator.share) {
        await navigator.share({ title: BRAND.name, text: address, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast("Tautan inbox disalin");
      }
    } catch {}
  }, [address, showToast]);

  const onOpenAddress = useCallback(
    (value) => {
      const addr = String(value || "").trim().toLowerCase();
      if (!addr.includes("@")) {
        showToast("Masukkan alamat lengkap, mis. nama@domain");
        return;
      }
      setOpenDialog(false);
      useAddress(addr);
      showToast("Inbox dibuka");
    },
    [useAddress, showToast]
  );

  const onClear = useCallback(async () => {
    if (!messages.length) return;
    setMessages([]);
    setOpen(null);
    seenRef.current = new Set();
    try {
      await fetch(`/api/messages?address=${encodeURIComponent(address)}`, {
        method: "DELETE",
      });
    } catch {}
    showToast("Inbox dikosongkan");
  }, [address, messages.length, showToast]);

  const onDeleteOne = useCallback(
    async (id) => {
      setMessages((m) => m.filter((x) => x.id !== id));
      if (open?.id === id) setOpen(null);
      try {
        await fetch(`/api/message/${id}`, { method: "DELETE" });
      } catch {}
    },
    [open]
  );

  const local = address ? address.split("@")[0] : "";

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Backdrop />

      <div className="relative mx-auto w-full max-w-3xl px-5 pb-24 pt-10 sm:pt-16">
        <Header />

        {/* Address card */}
        <section className="glass mt-8 rounded-3xl p-5 shadow-2xl shadow-black/40 sm:p-7 animate-riseIn">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-mist">
            <LiveDot />
            Alamat sekali pakai kamu
          </div>

          {/* Whole box is click-to-copy */}
          <button
            type="button"
            onClick={onCopy}
            disabled={!address}
            aria-label="Salin alamat"
            title="Klik untuk menyalin"
            className="group mt-4 flex w-full items-center rounded-2xl border border-edge bg-ink/60 px-4 py-3.5 text-left transition-all duration-200 hover:border-indigo/50 hover:bg-ink/80 active:scale-[0.99] disabled:cursor-default disabled:hover:border-edge disabled:hover:bg-ink/60"
          >
            <span className="min-w-0 flex-1 truncate font-mono text-base text-cloud sm:text-lg">
              {address ? (
                <>
                  <span>{local}</span>
                  <span className="text-mist">@{domain}</span>
                </>
              ) : (
                <span className="text-mist">menyiapkan…</span>
              )}
            </span>
            <span
              aria-hidden
              className="ml-3 hidden shrink-0 items-center gap-1.5 rounded-lg border border-edge bg-panel/70 px-2 py-1 font-mono text-[11px] text-mist transition group-hover:border-indigo/40 group-hover:text-cloud sm:flex"
            >
              Salin
            </span>
            <span
              aria-hidden
              className="ml-2 shrink-0 rounded-lg p-2 text-mist transition group-hover:bg-edge group-hover:text-cloud"
            >
              <CopyGlyph />
            </span>
          </button>

          {/* Primary actions */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ActionButton onClick={() => askNew()} tone="primary" icon={<RefreshGlyph />}>
              Alamat baru
            </ActionButton>
            <ActionButton onClick={() => setOpenDialog(true)} icon={<SearchGlyph />}>
              Buka alamat
            </ActionButton>
            <ActionButton onClick={onShare} icon={<ShareGlyph />}>
              Bagikan
            </ActionButton>
          </div>

          {domains.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-mist">Domain</span>
              {domains.map((d) => (
                <button
                  key={d}
                  onClick={() => (d === domain ? null : askNew(d))}
                  className={
                    "rounded-full border px-3 py-1.5 font-mono text-xs transition-all duration-200 active:scale-95 " +
                    (d === domain
                      ? "border-indigo/60 bg-indigo/15 text-cloud"
                      : "border-edge text-mist hover:border-indigo/40 hover:text-cloud")
                  }
                >
                  @{d}
                </button>
              ))}
            </div>
          )}

          <a
            href="/domains"
            className="mt-4 flex items-center justify-between rounded-2xl border border-dashed border-edge bg-ink/40 px-4 py-3 text-sm transition-all duration-200 hover:border-teal/50 hover:bg-ink/70"
          >
            <span className="flex items-center gap-2 text-mist">
              <GlobeGlyph />
              Punya domain sendiri? Pakai di sini
            </span>
            <span className="font-mono text-xs text-teal">→</span>
          </a>
        </section>

        {/* Inbox */}
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
            <h2 className="flex items-baseline gap-2 font-display text-lg font-semibold text-cloud">
              Kotak masuk
              <span className="font-mono text-xs text-mist">
                {messages.length} pesan
              </span>
            </h2>
            <div className="flex items-center gap-2">
              <LabeledButton onClick={onRefresh} icon={<RefreshGlyph spinning={loading} />}>
                Muat ulang
              </LabeledButton>
              <LabeledButton
                onClick={onClear}
                disabled={!messages.length}
                danger
                icon={<TrashGlyph />}
              >
                Kosongkan
              </LabeledButton>
            </div>
          </div>

          {messages.length === 0 ? (
            <EmptyState address={address} />
          ) : (
            <ul className="space-y-2.5">
              {messages.map((m) => (
                <MessageRow
                  key={m.id}
                  m={m}
                  fresh={freshIds.has(m.id)}
                  onOpen={() => setOpen(m)}
                  onDelete={() => onDeleteOne(m.id)}
                />
              ))}
            </ul>
          )}
        </section>

        <Footer />
      </div>

      {open && (
        <Reader m={open} onClose={() => setOpen(null)} onDelete={() => onDeleteOne(open.id)} />
      )}

      {confirmOpen && (
        <ConfirmNew
          targetDomain={pendingDomain}
          current={address}
          onCancel={() => {
            setConfirmOpen(false);
            setPendingDomain(null);
          }}
          onConfirm={confirmNew}
        />
      )}

      {openDialog && (
        <OpenAddress
          domains={domains}
          onCancel={() => setOpenDialog(false)}
          onOpen={onOpenAddress}
        />
      )}

      <Toast text={toast} />
    </main>
  );
}

/* ---------- buttons ---------- */

function ActionButton({ children, onClick, icon, tone }) {
  const base =
    "flex items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-xs font-semibold transition-all duration-200 active:scale-[0.97] sm:text-sm";
  const styles =
    tone === "primary"
      ? "btn-sheen bg-gradient-to-r from-teal via-indigo to-violet bg-[length:200%_auto] text-ink hover:bg-[position:right_center] hover:shadow-lg hover:shadow-indigo/30"
      : "border border-edge bg-panel text-cloud hover:border-indigo/50 hover:text-white";
  return (
    <button onClick={onClick} className={`${base} ${styles}`}>
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{children}</span>
    </button>
  );
}

function LabeledButton({ children, onClick, icon, disabled, danger }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={
        "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 " +
        (danger
          ? "border-edge bg-panel/60 text-mist hover:border-red/50 hover:bg-red/10 hover:text-red"
          : "border-edge bg-panel/60 text-mist hover:border-indigo/50 hover:text-cloud")
      }
    >
      {icon}
      {children}
    </button>
  );
}

/* ---------- pieces ---------- */

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0 bg-ink" />
      <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-teal/20 blur-[110px] animate-floaty" />
      <div className="absolute right-[-6rem] top-24 h-96 w-96 rounded-full bg-violet/20 blur-[120px] animate-floaty [animation-delay:-6s]" />
      <div className="absolute bottom-[-8rem] left-1/3 h-96 w-96 rounded-full bg-indigo/20 blur-[120px] animate-floaty [animation-delay:-11s]" />
    </div>
  );
}

function Header() {
  return (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-2xl border border-edge bg-panel">
          <BrandMark />
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-signal animate-pulseDot" />
        </div>
        <div>
          <h1 className="grad-text animate-gradientShift font-display text-2xl font-bold leading-none">
            {BRAND.name}
          </h1>
          <p className="mt-1 text-xs text-mist">{BRAND.tagline}</p>
        </div>
      </div>
      <span className="hidden rounded-full border border-edge bg-panel/60 px-3 py-1.5 font-mono text-[11px] text-mist sm:inline">
        tanpa daftar · hapus otomatis
      </span>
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
  return <GhostGlyph />;
}

function LiveDot() {
  return (
    <span className="relative inline-flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full rounded-full bg-teal animate-pulseDot" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-teal" />
    </span>
  );
}

function EmptyState({ address }) {
  return (
    <div className="glass relative grid place-items-center overflow-hidden rounded-3xl px-6 py-16 text-center">
      <div className="relative mb-6 h-20 w-20">
        <span className="absolute inset-0 rounded-full border border-teal/40 animate-radar" />
        <span className="absolute inset-0 rounded-full border border-indigo/40 animate-radar [animation-delay:0.9s]" />
        <span className="absolute inset-0 rounded-full border border-violet/40 animate-radar [animation-delay:1.7s]" />
        <span className="absolute inset-0 grid place-items-center">
          <MailGlyph />
        </span>
      </div>
      <p className="font-display text-base font-semibold text-cloud">Menunggu email</p>
      <p className="mt-1 max-w-sm text-sm text-mist">
        Kirim pesan ke{" "}
        <span className="font-mono text-cloud">{address || "alamatmu"}</span> dan
        akan muncul di sini dalam beberapa detik.
      </p>
    </div>
  );
}

function MessageRow({ m, fresh, onOpen, onDelete }) {
  const sender = m.from_name || m.from_address || "Pengirim tak dikenal";
  return (
    <li
      className={
        "group animate-riseIn rounded-2xl border border-edge bg-panel/70 transition-all duration-200 hover:border-indigo/40 hover:bg-panel " +
        (fresh ? "animate-flashRing" : "")
      }
    >
      <div className="flex items-center gap-3 p-4">
        <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-teal/25 to-violet/25 font-display text-sm font-bold text-cloud">
            {(sender[0] || "?").toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-cloud">{sender}</span>
              <span className="shrink-0 font-mono text-[11px] text-mist">
                {timeAgo(m.received_at)}
              </span>
            </span>
            <span className="mt-0.5 block truncate text-sm text-mist">
              {m.subject || "(tanpa subjek)"}
            </span>
          </span>
        </button>
        <button
          onClick={onDelete}
          aria-label="Hapus pesan"
          className="shrink-0 rounded-lg p-2 text-mist opacity-0 transition hover:bg-edge hover:text-cloud group-hover:opacity-100"
        >
          <TrashGlyph small />
        </button>
      </div>
    </li>
  );
}

function Reader({ m, onClose, onDelete }) {
  const sender = m.from_name || m.from_address || "Pengirim";
  const doc = useMemo(() => {
    if (m.html) {
      return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>body{font-family:Inter,system-ui,sans-serif;color:#15171c;margin:18px;line-height:1.6}img{max-width:100%;height:auto}a{color:#4f46e5}</style></head><body>${m.html}</body></html>`;
    }
    const text = (m.text || "(pesan kosong)").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:JetBrains Mono,monospace;color:#15171c;margin:18px;white-space:pre-wrap;word-break:break-word;font-size:14px}</style></head><body>${text}</body></html>`;
  }, [m]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6">
      <button
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-edge bg-panel shadow-2xl shadow-black/50"
        style={{ animation: "riseIn .3s cubic-bezier(.2,.7,.2,1) both" }}
      >
        <div className="flex items-center gap-3 border-b border-edge p-4">
          <button
            onClick={onClose}
            aria-label="Kembali"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-edge text-mist transition hover:text-cloud"
          >
            <BackGlyph />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-cloud">{sender}</p>
            <p className="truncate font-mono text-[11px] text-mist">{m.from_address}</p>
          </div>
          <button
            onClick={onDelete}
            aria-label="Hapus pesan"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-edge text-mist transition hover:border-red/50 hover:text-red"
          >
            <TrashGlyph small />
          </button>
        </div>
        <div className="border-b border-edge px-4 py-3">
          <h3 className="font-display text-base font-semibold text-cloud">
            {m.subject || "(tanpa subjek)"}
          </h3>
          <p className="mt-1 font-mono text-[11px] text-mist">
            ke {m.to_address} · {formatFull(m.received_at)}
          </p>
        </div>
        <div className="min-h-[52vh] flex-1 overflow-hidden bg-white">
          <iframe
            title="Isi pesan"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={doc}
            className="h-full min-h-[52vh] w-full"
          />
        </div>
      </div>
    </div>
  );
}

function ConfirmNew({ current, targetDomain, onCancel, onConfirm }) {
  return (
    <Modal onCancel={onCancel}>
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-signal/15 text-signal">
        <RefreshGlyph />
      </div>
      <h3 className="font-display text-lg font-semibold text-cloud">Buat alamat baru?</h3>
      <p className="mt-2 text-sm text-mist">
        Alamat sekarang{" "}
        <span className="font-mono text-cloud">{current}</span> akan ditinggalkan
        {targetDomain ? (
          <>
            {" "}
            dan diganti ke domain{" "}
            <span className="font-mono text-cloud">@{targetDomain}</span>
          </>
        ) : null}
        . Pesannya tetap tersimpan — kamu bisa kembali lewat{" "}
        <span className="text-cloud">Buka alamat</span>.
      </p>
      <div className="mt-5 flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 rounded-2xl border border-edge bg-panel px-4 py-3 text-sm font-medium text-mist transition hover:text-cloud active:scale-[0.97]"
        >
          Batal
        </button>
        <button
          onClick={onConfirm}
          className="btn-sheen flex-1 rounded-2xl bg-gradient-to-r from-teal via-indigo to-violet px-4 py-3 text-sm font-semibold text-ink transition active:scale-[0.97]"
        >
          Ya, buat baru
        </button>
      </div>
    </Modal>
  );
}

function OpenAddress({ domains, onCancel, onOpen }) {
  const [val, setVal] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <Modal onCancel={onCancel}>
      <h3 className="font-display text-lg font-semibold text-cloud">Buka alamat lain</h3>
      <p className="mt-1 text-sm text-mist">
        Ketik alamat lengkap untuk membuka inbox-nya kembali.
      </p>
      <input
        ref={ref}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onOpen(val)}
        placeholder={domains[0] ? `nama@${domains[0]}` : "nama@domain"}
        className="mt-4 w-full rounded-2xl border border-edge bg-ink/60 px-4 py-3 font-mono text-sm text-cloud outline-none transition focus:border-indigo/60"
      />
      <div className="mt-4 flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 rounded-2xl border border-edge bg-panel px-4 py-3 text-sm font-medium text-mist transition hover:text-cloud active:scale-[0.97]"
        >
          Batal
        </button>
        <button
          onClick={() => onOpen(val)}
          className="btn-sheen flex-1 rounded-2xl bg-gradient-to-r from-teal via-indigo to-violet px-4 py-3 text-sm font-semibold text-ink transition active:scale-[0.97]"
        >
          Buka
        </button>
      </div>
    </Modal>
  );
}

function Modal({ children, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button aria-label="Tutup" onClick={onCancel} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="glass relative w-full max-w-sm rounded-3xl p-6"
        style={{ animation: "riseIn .28s cubic-bezier(.2,.7,.2,1) both" }}
      >
        {children}
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-16 flex flex-col items-center gap-4 text-center">
      <p className="max-w-md text-xs text-mist">
        {BRAND.name} tidak menyimpan akun atau riwayat di luar pesan yang tampil.
        Siapa pun yang tahu alamatnya bisa membaca isinya — anggap sebagai publik.
      </p>
      <div className="flex items-center gap-3">
        {BRAND.socials.map((s) => (
          <a
            key={s.label}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={s.label}
            title={s.label}
            className="grid h-9 w-9 place-items-center rounded-xl border border-edge bg-panel/60 text-mist transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo/50 hover:text-cloud active:scale-90"
          >
            <SocialGlyph platform={s.platform} />
          </a>
        ))}
      </div>
      <p className="text-[11px] text-mist">
        Dibuat oleh{" "}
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

function GhostGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M5 11a7 7 0 0 1 14 0v8.2c0 .6-.7.9-1.2.5l-1.4-1.1a1 1 0 0 0-1.3.1l-1 1a1 1 0 0 1-1.4 0l-1-1a1 1 0 0 0-1.4 0l-1 1a1 1 0 0 1-1.4 0l-1-1a1 1 0 0 0-1.3-.1L4 19.7c-.5.4-1.2.1-1.2-.5V11Z" stroke="#E8EAF0" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="9.3" cy="11" r="1.1" fill="#2DD4BF" />
      <circle cx="14.7" cy="11" r="1.1" fill="#A855F7" />
    </svg>
  );
}
function MailGlyph() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" stroke="#8A93A6" strokeWidth="1.6" />
      <path d="M4 7l8 6 8-6" stroke="#8A93A6" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function RefreshGlyph({ spinning }) {
  return (
    <svg className={"inline " + (spinning ? "animate-spinSlow" : "")} width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M20 11a8 8 0 1 0-1.5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M20 5v5h-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function TrashGlyph({ small }) {
  const s = small ? 15 : 16;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none">
      <path d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function CopyGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
function SearchGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M20 20l-3.6-3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function ShareGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="6" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="17" cy="6" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="17" cy="18" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.2 11l6.6-3.6M8.2 13l6.6 3.6" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}
function BackGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M14 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function GlobeGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 12h17M12 3.5c2.5 2.4 2.5 14.6 0 17M12 3.5c-2.5 2.4-2.5 14.6 0 17" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
function SocialGlyph({ platform }) {
  const p = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none" };
  const s = { stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" };
  switch (platform) {
    case "instagram":
      return (<svg {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="5" {...s} /><circle cx="12" cy="12" r="4" {...s} /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" /></svg>);
    case "tiktok":
      return (<svg {...p}><path d="M14 4v9.5a3.5 3.5 0 1 1-3-3.46" {...s} /><path d="M14 4c.4 2.4 1.9 3.9 4.2 4.2" {...s} /></svg>);
    case "youtube":
      return (<svg {...p}><rect x="3" y="6" width="18" height="12" rx="3.5" {...s} /><path d="M11 9.5l4 2.5-4 2.5z" fill="currentColor" /></svg>);
    case "x":
      return (<svg {...p}><path d="M5 5l14 14M19 5 5 19" {...s} /></svg>);
    case "facebook":
      return (<svg {...p}><path d="M14 7h2V4h-2.5A3.5 3.5 0 0 0 10 7.5V10H8v3h2v7h3v-7h2.2l.8-3H13V7.6c0-.4.3-.6.6-.6H14z" {...s} /></svg>);
    case "telegram":
      return (<svg {...p}><path d="M21 5L3 12l5 2 2 5 3-3 4 3 4-14z" {...s} /><path d="M8 14l8-6" {...s} /></svg>);
    case "github":
      return (<svg {...p}><path d="M9 19c-4 1.2-4-2-6-2.5m12 4.5v-3.2c0-1 .3-1.7-.4-2.4 3-.3 4.4-1.4 4.4-5a3.9 3.9 0 0 0-1-2.7 3.6 3.6 0 0 0-.1-2.7s-1-.3-3 1a12 12 0 0 0-6 0C6 4 5 4.3 5 4.3a3.6 3.6 0 0 0-.1 2.7A3.9 3.9 0 0 0 4 9.7c0 3.6 1.4 4.7 4.4 5-.7.7-.6 1.4-.6 2.4V21" {...s} /></svg>);
    case "whatsapp":
      return (<svg {...p}><path d="M4 20l1.3-4A8 8 0 1 1 9 19l-5 1z" {...s} /><path d="M9 9c0 4 2 6 6 6 1-1 1-1.5.5-2L14 12l-1.5 1c-1-.5-2-1.5-2.5-2.5L11 9 9.5 7.5C9 7 8.5 7 8 8" {...s} /></svg>);
    default:
      return (<svg {...p}><path d="M10 14a4 4 0 0 0 6 0l2-2a4 4 0 0 0-6-6l-1 1" {...s} /><path d="M14 10a4 4 0 0 0-6 0l-2 2a4 4 0 0 0 6 6l1-1" {...s} /></svg>);
  }
}

/* ---------- helpers ---------- */

function timeAgo(iso) {
  const d = new Date(iso).getTime();
  const s = Math.max(1, Math.floor((Date.now() - d) / 1000));
  if (s < 60) return s + "d";
  const m = Math.floor(s / 60);
  if (m < 60) return m + "m";
  const h = Math.floor(m / 60);
  if (h < 24) return h + "j";
  return Math.floor(h / 24) + "h";
}
function formatFull(iso) {
  try {
    return new Date(iso).toLocaleString("id-ID");
  } catch {
    return iso;
  }
}
