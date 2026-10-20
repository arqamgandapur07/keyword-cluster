import Link from "next/link";
import { KeyRound } from "lucide-react";
import Logo from "./Logo";

export default function SetupRequired() {
  return <main className="grid min-h-screen place-items-center p-5"><div className="card max-w-xl p-8 text-center sm:p-12"><Logo /><KeyRound className="mx-auto mt-9 text-brand" size={38} /><h1 className="mt-5 text-3xl font-black">Connect Supabase to continue</h1><p className="mt-3 leading-7 text-[#716c65]">The app foundation is ready, but the protected dashboard needs your public Supabase publishable key. Copy <code>.env.example</code> to <code>.env.local</code>, enter the key, then restart the development server.</p><Link href="/" className="btn-secondary mt-7">Back to home</Link></div></main>;
}
