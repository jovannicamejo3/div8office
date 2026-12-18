import { Suspense } from "react";
import { ProfileMenu } from "@/components/profile-menu";
import { APP_ROOT_ID, SideMenu } from "@/components/side-menu";
import { SiteFooter } from "@/components/site-footer";
import { TopBar } from "@/components/top-bar";
import { requireSession } from "@/lib/auth/session";
import { signOut } from "./actions";

// Signed-in shell. The proxy already turned away anyone without a valid
// cookie; ProfileSlot re-checks the session in Supabase (requireSession) and
// sends a revoked key back to /sign-in.
export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <div id={APP_ROOT_ID} className="relative z-10 flex flex-1 flex-col">
      <TopBar
        menu={
          <Suspense fallback={<span aria-hidden="true" className="block size-10" />}>
            <MenuSlot />
          </Suspense>
        }
        right={
          <Suspense fallback={<span aria-hidden="true" className="block size-9 rounded-full bg-[color-mix(in_srgb,var(--ink)_12%,transparent)]" />}>
            <ProfileSlot />
          </Suspense>
        }
      />
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-[max(4vw,16px)] pt-6 pb-14">{children}</main>
      <SiteFooter />
    </div>
  );
}

async function MenuSlot() {
  const { name, isAdmin } = await requireSession();
  return <SideMenu user={{ name, role: roleLabel(isAdmin) }} signOutAction={signOut} />;
}

const roleLabel = (isAdmin: boolean) => (isAdmin ? "Admin" : "Office staff");

async function ProfileSlot() {
  const { name, isAdmin } = await requireSession();
  return <ProfileMenu name={name} role={roleLabel(isAdmin)} signOutAction={signOut} />;
}
