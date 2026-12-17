import Link from "next/link";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/login/actions";

export default function StaffLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-10 border-b-2 border-brand bg-black pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <Link href="/jobs" aria-label="Division Eight jobs">
            <Logo variant="white" className="h-9" priority />
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/jobs" className="font-semibold text-white hover:text-brand">
              Jobs
            </Link>
            <form action={signOut}>
              <button type="submit" className="text-neutral-400 hover:text-white">
                Sign out
              </button>
            </form>
          </nav>
        </div>
      </header>
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {children}
      </div>
    </>
  );
}
