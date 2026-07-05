import TmailApp from "@/components/TmailApp";

// Opens a specific inbox from the URL, e.g. /arya159@c3b1.biz.id
export default function AddressPage({ params }) {
  let addr = "";
  try {
    addr = decodeURIComponent(params.address || "");
  } catch {
    addr = params.address || "";
  }
  return <TmailApp initialAddress={addr} />;
}
