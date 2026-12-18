import { Suspense } from "react";
import { APP_ROOT_ID, SideMenu } from "@/components/side-menu";
import { SiteFooter } from "@/components/site-footer";
import { TopBar } from "@/components/top-bar";
import { requireSession } from "@/lib/auth/session";
import { signOut } from "./actions";

// Signed-in shell. The proxy already turned away anyone without a valid
// cookie; SessionGuard re-checks the session in Supabase and sends a revoked
// key back to /sign-in.
export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <div id={APP_ROOT_ID} className="relative z-10 flex min-h-dvh flex-col">
      <TopBar menu={<SideMenu signOutAction={signOut} />} />
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-[max(4vw,16px)] pt-7 pb-16">{children}</main>
      <SiteFooter />
      <Suspense fallback={null}>
        <SessionGuard />
      </Suspense>
    </div>
  );
}

async function SessionGuard() {
  await requireSession();
  return null;
}
