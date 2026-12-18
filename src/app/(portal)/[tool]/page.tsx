import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { ToolGlyph } from "@/components/icons";
import { PLACEHOLDER_TOOLS } from "@/lib/tools";

// One placeholder page per tool in the menu that isn't built yet. Other names 404.

export function generateStaticParams() {
  return PLACEHOLDER_TOOLS.map((t) => ({ tool: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[tool]">): Promise<Metadata> {
  const { tool } = await params;
  return { title: PLACEHOLDER_TOOLS.find((t) => t.slug === tool)?.label ?? "Not found" };
}

export default async function ToolPlaceholder({ params }: PageProps<"/[tool]">) {
  const { tool: slug } = await params;
  const tool = PLACEHOLDER_TOOLS.find((t) => t.slug === slug);
  if (!tool) notFound();

  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div className="max-w-md">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl border border-line bg-panel [&_svg]:size-7 [&_svg]:fill-none [&_svg]:stroke-brand [&_svg]:stroke-[1.8]">
          <ToolGlyph icon={tool.icon} />
        </div>
        <h1 className="font-display mb-2 text-[28px] text-ink">{tool.label}</h1>
        <p className="text-mute">This tool gets built in a later phase. The menu and sign-in are ready now.</p>
        <ButtonLink href="/" className="mx-auto mt-5">
          Back to dashboard
        </ButtonLink>
      </div>
    </div>
  );
}
