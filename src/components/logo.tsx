import Image from "next/image";

// Official Division Eight logo files from div8windowsanddoors.com (public/brand/).
// The site's white logo file has its orange mark touching the "DIVISION EIGHT"
// text, so it is split into two files (logo-mark-orange.png and
// logo-wordmark-white.png) and set side by side with a gap.
const ORANGE = { src: "/brand/logo-horizontal-orange.png", width: 2364, height: 410 };
const MARK = { src: "/brand/logo-mark-orange.png", width: 607, height: 544 };
const WORDMARK = { src: "/brand/logo-wordmark-white.png", width: 1505, height: 559 };
const ALT = "Division Eight Windows & Doors";

/**
 * variant "white": orange mark + white "DIVISION EIGHT", for dark backgrounds.
 * variant "orange": the orange horizontal wordmark, for light backgrounds.
 * Size it with a height class (e.g. h-8); the width follows.
 */
export function Logo({
  variant,
  className,
  priority,
}: {
  variant: "white" | "orange";
  className?: string;
  priority?: boolean;
}) {
  if (variant === "orange") {
    return <Image src={ORANGE.src} width={ORANGE.width} height={ORANGE.height} alt={ALT} priority={priority} className={`w-auto ${className ?? ""}`} />;
  }
  return (
    <span role="img" aria-label={ALT} className={`inline-flex items-center gap-[0.32em] ${className ?? ""}`}>
      <Image src={MARK.src} width={MARK.width} height={MARK.height} alt="" priority={priority} className="h-full w-auto" />
      <Image src={WORDMARK.src} width={WORDMARK.width} height={WORDMARK.height} alt="" priority={priority} className="h-[88%] w-auto" />
    </span>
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
