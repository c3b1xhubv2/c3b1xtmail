"use client";

import { useCallback, useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";

export default function AdminPage() {
  const [authed, setAuthed] = useState(null);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("inbox");
  const [toast, setToast] = useState("");

  const flash = (t) => {
    setToast(t);
    window.setTimeout(() => setToast(""), 2200);
  };

  const check = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/login", { cache: "no-store" });
      setAuthed((await r.json()).authed);
    } catch {
      setAuthed(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const login = async () => {
    setErr("");
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    if (r.ok) {
      setPw("");
      setAuthed(true);
    } else {
      setErr((await r.json()).error || "Gagal masuk");
    }
  };

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
  };

  if (authed === null) {
    return (
      <Shell>
        <p className="text-sm text-mist">Memuat…</p>
      </Shell>
    );
  }

  if (!authed) {
    return (
      <Shell>
        <div className="glass w-full max-w-sm rounded-3xl p-7">
          <h1 className="grad-text animate-gradientShift font-display text-2xl font-bold">
            {BRAND.name} Admin
          </h1>
          <p className="mt-1 text-sm text-mist">Masuk untuk mengelola layanan.</p>
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && login()}
            placeholder="Password admin"
            className="mt-5 w-full rounded-2xl border border-edge bg-ink/60 px-4 py-3 text-sm text-cloud outline-none transition focus:border-indigo/60"
          />
          {err && <p className="mt-2 text-xs text-red">{err}</p>}
          <button
            onClick={login}
            className="btn-sheen mt-4 w-full rounded-2xl bg-gradient-to-r from-teal via-indigo to-violet px-4 py-3 text-sm font-semibold text-ink transition active:scale-[0.98]"
          >
            Masuk
          </button>
          <a href="/" className="mt-4 block text-center text-xs text-mist hover:text-cloud">
            ← Kembali ke situs
          </a>
        </div>
      </Shell>
    );
  }

  return (
    <Shell wide>
      <div className="w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="grad-text animate-gradientShift font-display text-2xl font-bold">
            {BRAND.name} Admin
          </h1>
          <button
            onClick={logout}
            className="rounded-xl border border-edge bg-panel px-3 py-2 text-xs text-mist transition hover:text-cloud"
          >
            Keluar
          </button>
        </div>

        <div className="mb-6 flex gap-2">
          {[
            ["inbox", "Inbox"],
            ["domains", "Domain"],
            ["password", "Password"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={
                "rounded-xl px-4 py-2 text-sm font-medium transition " +
                (tab === k
                  ? "bg-indigo/15 text-cloud"
                  : "text-mist hover:text-cloud")
              }
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "inbox" && <InboxTab />}
        {tab === "domains" && <DomainsTab flash={flash} />}
        {tab === "password" && <PasswordTab flash={flash} onChanged={check} />}
      </div>

      <div
        className={
          "pointer-events-none fixed inset-x-0 bottom-6 flex justify-center transition-all " +
          (toast ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0")
        }
      >
        <div className="rounded-full border border-edge bg-panel/95 px-4 py-2.5 text-sm text-cloud shadow-xl">
          {toast}
        </div>
      </div>
    </Shell>
  );
}

function InboxTab() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/admin/messages", { cache: "no-store" });
        setRows((await r.json()).messages || []);
      } catch {
        setRows([]);
      }
    })();
  }, []);

  if (rows === null) return <p className="text-sm text-mist">Memuat pesan…</p>;
  if (!rows.length)
    return (
      <div className="glass rounded-2xl p-8 text-center text-sm text-mist">
        Belum ada pesan masuk.
      </div>
    );

  return (
    <div className="overflow-hidden rounded-2xl border border-edge">
      <table className="w-full text-left text-sm">
        <thead className="bg-panel text-xs uppercase tracking-wide text-mist">
          <tr>
            <th className="p-3">Untuk (inbox)</th>
            <th className="p-3">Dari</th>
            <th className="p-3">Subjek</th>
            <th className="p-3 text-right">Waktu</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id} className="border-t border-edge hover:bg-panel/60">
              <td className="p-3">
                <a
                  href={"/" + m.to_address}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-xs text-teal hover:underline"
                >
                  {m.to_address}
                </a>
              </td>
              <td className="p-3 text-mist">{m.from_name || m.from_address}</td>
              <td className="max-w-[200px] truncate p-3 text-cloud">{m.subject}</td>
              <td className="whitespace-nowrap p-3 text-right font-mono text-xs text-mist">
                {new Date(m.received_at).toLocaleString("id-ID")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DomainsTab({ flash }) {
  const [list, setList] = useState(null);
  const [val, setVal] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/domains", { cache: "no-store" });
    setList((await r.json()).domains || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    const r = await fetch("/api/domains", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ domain: val }),
    });
    if (r.ok) {
      setVal("");
      flash("Domain ditambahkan");
      load();
    } else {
      flash((await r.json()).error || "Gagal menambah");
    }
  };

  const remove = async (d) => {
    await fetch(`/api/domains?domain=${encodeURIComponent(d)}`, { method: "DELETE" });
    flash("Domain dihapus");
    load();
  };

  return (
    <div>
      <div className="mb-4 rounded-2xl border border-signal/30 bg-signal/10 p-4 text-xs text-signal">
        Catatan: menambah domain di sini hanya menampilkannya di pemilih alamat.
        Agar email benar-benar masuk, domain itu wajib diaktifkan di Cloudflare
        Email Routing (catch-all → worker).
      </div>

      <div className="mb-5 flex gap-2">
        <input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="mis. mail.domainku.com"
          className="flex-1 rounded-2xl border border-edge bg-ink/60 px-4 py-3 font-mono text-sm text-cloud outline-none focus:border-indigo/60"
        />
        <button
          onClick={add}
          className="btn-sheen rounded-2xl bg-gradient-to-r from-teal via-indigo to-violet px-5 py-3 text-sm font-semibold text-ink active:scale-[0.97]"
        >
          Tambah
        </button>
      </div>

      {list === null ? (
        <p className="text-sm text-mist">Memuat…</p>
      ) : !list.length ? (
        <p className="text-sm text-mist">Belum ada domain.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((d) => (
            <li
              key={d}
              className="flex items-center justify-between rounded-2xl border border-edge bg-panel/70 px-4 py-3"
            >
              <span className="font-mono text-sm text-cloud">@{d}</span>
              <button
                onClick={() => remove(d)}
                className="rounded-lg px-3 py-1.5 text-xs text-mist transition hover:bg-red/10 hover:text-red"
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PasswordTab({ flash, onChanged }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState("");

  const save = async () => {
    setErr("");
    const r = await fetch("/api/admin/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ current: cur, next }),
    });
    if (r.ok) {
      setCur("");
      setNext("");
      flash("Password diperbarui");
      onChanged && onChanged();
    } else {
      setErr((await r.json()).error || "Gagal");
    }
  };

  return (
    <div className="glass max-w-md rounded-2xl p-6">
      <h2 className="font-display text-lg font-semibold text-cloud">Ubah password admin</h2>
      <input
        type="password"
        value={cur}
        onChange={(e) => setCur(e.target.value)}
        placeholder="Password sekarang"
        className="mt-4 w-full rounded-2xl border border-edge bg-ink/60 px-4 py-3 text-sm text-cloud outline-none focus:border-indigo/60"
      />
      <input
        type="password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        placeholder="Password baru (min. 6 karakter)"
        className="mt-3 w-full rounded-2xl border border-edge bg-ink/60 px-4 py-3 text-sm text-cloud outline-none focus:border-indigo/60"
      />
      {err && <p className="mt-2 text-xs text-red">{err}</p>}
      <button
        onClick={save}
        className="btn-sheen mt-4 w-full rounded-2xl bg-gradient-to-r from-teal via-indigo to-violet px-4 py-3 text-sm font-semibold text-ink active:scale-[0.98]"
      >
        Simpan password
      </button>
    </div>
  );
}

function Shell({ children }) {
  return (
    <main className="relative grid min-h-screen place-items-center px-5 py-12">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-ink" />
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-teal/20 blur-[110px]" />
        <div className="absolute bottom-[-8rem] right-1/4 h-96 w-96 rounded-full bg-violet/20 blur-[120px]" />
      </div>
      {children}
    </main>
  );
}
