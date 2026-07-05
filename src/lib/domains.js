// Domains are read from a public env var so the browser can show the picker.
// Set NEXT_PUBLIC_DOMAINS in Vercel, e.g. "c3b1.biz.id,c3b1.web.id"
export function getDomains() {
  const raw = process.env.NEXT_PUBLIC_DOMAINS || "";
  const list = raw
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return list.length ? list : ["example.com"];
}

// Short, natural-looking handles, e.g. "rama284", "maya71"
const NAMES = [
  "arya", "budi", "dimas", "eka", "fajar", "gilang", "hadi", "intan",
  "joko", "kira", "lana", "maya", "nadia", "oki", "putri", "rama",
  "sari", "tari", "vina", "wira", "yoga", "zaki", "leo", "nico",
  "rafa", "sena", "tama", "dani", "ayu", "bima", "cahya", "rizki",
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// name + 2-3 digits → e.g. "rama284"
export function randomLocalPart() {
  const n = Math.floor(Math.random() * 900 + 10);
  return `${pick(NAMES)}${n}`;
}

export function buildAddress(domain) {
  return `${randomLocalPart()}@${domain}`;
}

export function isValidLocalPart(s) {
  return /^[a-z0-9](?:[a-z0-9._-]{0,30}[a-z0-9])?$/.test(s);
}
