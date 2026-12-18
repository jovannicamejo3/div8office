import type { Metadata, Viewport } from "next";
import { Spline_Sans } from "next/font/google";
import localFont from "next/font/local";
import { AmbienceProvider } from "@/components/ambience";
import { RegisterServiceWorker } from "@/components/register-sw";
import "./globals.css";

// Cremona: the display face on div8windowsanddoors.com (commercial font by
// Chandra Vultype, self-hosted from the site's own file).
const cremona = localFont({
  src: "../../public/fonts/cremona-regular.ttf",
  variable: "--font-cremona",
  weight: "400",
  display: "swap",
  fallback: ["Marcellus", "Georgia", "serif"],
});

const splineSans = Spline_Sans({
  variable: "--font-spline-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "Division Eight Office", template: "%s · Division Eight Office" },
  description: "Private office tools for Division Eight Windows & Doors staff.",
  applicationName: "Division Eight Office",
  // Private portal: keep it out of search engines.
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  appleWebApp: { capable: true, title: "Div 8", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0c11",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Runs before first paint: apply the saved theme (or the system's) so there is no flash.
const themeScript = `try{var t=localStorage.getItem("d8-theme");if(t==="light"||(!t&&matchMedia("(prefers-color-scheme: light)").matches)){document.documentElement.classList.add("light");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#f6f6f8")}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${splineSans.variable} ${cremona.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
        <AmbienceProvider>{children}</AmbienceProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
