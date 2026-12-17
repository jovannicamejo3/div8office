import Link from "next/link";
import { Logo } from "@/components/logo";

// Placeholder for the public lead website (phase 2). See CLAUDE.md.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-brand-soft px-6 py-16 text-center">
      <Logo className="h-16 sm:h-20" priority />
      <div className="max-w-md space-y-3">
        <h1 className="text-3xl font-bold sm:text-4xl">Built for protection, backed by quality.</h1>
        <p>Impact windows and doors for residential and commercial projects across Miami and South Florida.</p>
      </div>
      <Link href="/login" className="btn-secondary">
        Staff sign in
      </Link>
    </main>
  );
}
