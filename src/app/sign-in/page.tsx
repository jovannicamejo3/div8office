import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggleButton } from "@/components/ambience";
import { TopBar } from "@/components/top-bar";
import { getSession } from "@/lib/auth/session";
import { SignInCard } from "./sign-in-card";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="relative z-10 flex flex-1 flex-col">
      <TopBar homeHref="/sign-in" right={<ThemeToggleButton />} />
      <main className="flex flex-1 flex-col items-center justify-center px-4 pt-14 pb-14">
        <Suspense fallback={<SignInCard />}>
          <WithNext searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function WithNext({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const { next } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  // Already signed in (and the session is still valid in Supabase)? Go straight in.
  if (await getSession()) redirect(target ?? "/");
  return <SignInCard next={target} />;
}
