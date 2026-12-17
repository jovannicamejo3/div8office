import Image from "next/image";

// Official Division Eight logos, from div8windowsanddoors.com (public/brand/).
// "orange" is for light backgrounds, "white" for dark ones.
const LOGOS = {
  orange: { src: "/brand/logo-horizontal-orange.png", width: 2364, height: 410 },
  white: { src: "/brand/logo-white-accent.png", width: 2182, height: 592 },
} as const;

export function Logo({
  variant = "orange",
  className,
  priority,
}: {
  variant?: keyof typeof LOGOS;
  className?: string;
  priority?: boolean;
}) {
  const logo = LOGOS[variant];
  return (
    <Image
      src={logo.src}
      width={logo.width}
      height={logo.height}
      alt="Division Eight Windows & Doors"
      className={`w-auto ${className ?? ""}`}
      priority={priority}
    />
  );
}

// Square brand mark (the site's favicon icon).
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image src="/brand/icon.png" width={814} height={688} alt="" aria-hidden className={className} />
  );
}
