import Link from "next/link";

export default function Logo({ compact = false }) {
  return <Link href="/" className="inline-flex items-center gap-3 font-black tracking-tight text-ink"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white shadow-lg shadow-brand/20">K</span>{!compact && <span className="text-xl">Keyword<span className="text-brand">Cluster</span></span>}</Link>;
}
