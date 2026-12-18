import Image from "next/image";

// Official Division Eight logo files from div8windowsanddoors.com (public/brand/).
const LOGOS = {
  // White wordmark with orange mark: for the dark theme.
  white: { src: "/brand/logo-white-accent.png", width: 2182, height: 592 },
  // Orange horizontal wordmark: for the light theme.
  orange: { src: "/brand/logo-horizontal-orange.png", width: 2364, height: 410 },
} as const;

export function Logo({
  variant,
  className,
  priority,
}: {
  variant: keyof typeof LOGOS;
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

/** Picks the right logo for the current theme with CSS only, so there is no flash. */
export function ThemedLogo({ darkClass, lightClass, priority }: { darkClass: string; lightClass: string; priority?: boolean }) {
  return (
    <>
      <Logo variant="white" className={`${darkClass} light:hidden`} priority={priority} />
      <Logo variant="orange" className={`hidden light:block ${lightClass}`} priority={priority} />
    </>
  );
}

/** The square brand mark (site favicon). */
export function LogoMark({ className }: { className?: string }) {
  return <Image src="/brand/icon.png" width={814} height={688} alt="" aria-hidden className={className} />;
}
