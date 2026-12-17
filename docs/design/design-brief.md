# Division Eight office portal: design brief for Claude Code

This is an **internal office site, not a public website**. Staff open it with an access key sent to them by email; every tool sits behind that key.

Reference feel: the inkstudents.xyz sign-in screen (studied Dec 17 2026). Copy the *feel*, never its text, logo or brand. Working prototype: `index.html` in this folder.

## Brand
- Logo files: https://www.div8windowsanddoors.com/Logo_white-accent.png (dark bg), /Logo_horizontal_orange.png (light bg), /Icon.png (mark only). Put them in `/public`.
- Orange `#FF8200` (gradient stops `#FFA53D → #FF8200 → #E06E00` on buttons). Dark ground `#0A0C11`, light ground `#F6F6F8`, gray text `#474747` on light.
- Fonts: Spline Sans for UI and headlines (700, tight -0.035em tracking); Marcellus or the brand's Cremona only for the wordmark.

## What makes the reference feel premium (measured from its CSS)
1. **One centered glass card** as the hero: `backdrop-filter: blur(16px)`, background ~`rgba(16,18,27,.9)`, radius 22px, shadow `0 30px 80px -20px rgba(0,0,0,.45)` plus a 1px hairline ring at 7% white.
2. **Night sky behind it**: soft light rays from the top center, a colored glow, and a canvas of slow drifting particles (theirs is snow; ours is dust plus optional storm rain, which suits impact windows).
3. **Glowing app-icon tile** above the headline, with two faint concentric rounded rings and a slow float.
4. **Huge bold headline** (~72px), short gray subline.
5. **Segmented key boxes**: a fixed `D8` prefix box, then three 4-character boxes (`D8-XXXX-XXXX-XXXX`) with auto-advance, backspace-to-previous, paste-to-fill, and an orange focus ring `0 0 0 4px rgba(255,130,0,.16)`.
6. **Glossy gradient button**: vertical 3-stop gradient, inset top highlight `inset 0 1px 0 rgba(255,255,255,.4)`, colored drop glow, lifts 1px on hover, presses down on click.
7. **Pill chips** under the card, and small square icon buttons top right (effects toggle, sound, theme).
8. **Snappy timing**: almost everything is 0.15s (color, border, shadow, transform). Bigger moves (step changes, the sliding segment pill) use ~0.35s with a slight overshoot curve.
9. Light and dark themes are the same layout, just swapped grounds.

## Sidebar menu (from Ink's signed-in menu, Dec 17 2026)
No top nav links and no bottom pill. A **Menu** button (top left, shows a `M` key hint) opens a large glass panel that slides in from the left over a blurred scrim.
- Big logo centered at the top, with a gray hint under it: "Press M any time, or type a page's number or name".
- A full-width **search bar** (56px tall, rounded 16px, `/` key hint on the right) that filters the tiles as you type; Enter opens the first match.
- Pages grouped in **columns with small gray headings** (ours: Start, Products, Services, Company).
- Each page is a **tile**: rounded 16px, hairline border, faint top-lit gradient, colored line icon on the left, bold label, and a small **number badge** on the right. Tiles lift 2px on hover with an orange glow.
- The **current page tile is filled** with the glossy orange button gradient and dark text.
- A footer row under a divider: square icon buttons (storm, sound, theme) and wide pill buttons (Call, Start an estimate).
- Keyboard: `M` toggles, `/` focuses search, number keys jump to a page, `Esc` closes. Focus returns to the Menu button on close.
- Slide-in uses ~0.45s with a soft ease-out; everything inside keeps the 0.15s snappy hovers.

## Access keys (how the real sign-in should work)
- Admin page to create a key per person, email it with Resend, and revoke it any time. Store only a hash of each key in Supabase, never the key itself.
- A valid key sets a long-lived, httpOnly session cookie so people don't re-enter it every visit. Wrong keys get a short shake and a rate limit.
- Every page and API route checks the session server-side (Next.js middleware). Add `noindex` and keep the site out of search engines.
- Simpler alternative worth considering: Supabase magic-link email sign-in does the same job with less custom code.

## Rules
- Forms and tool screens stay high-contrast and readable; glass is decoration, never behind small text.
- Respect `prefers-reduced-motion` (stop canvas, transitions).
- Mobile first: test the card at 375px wide.
- Build the sign-in screen and sidebar shell first, check it on a phone and an iPad, then add tools one at a time.

## Prompt to paste into Claude Code
Put `index.html` and this file in the repo under `docs/design/`, then send:

> Read `docs/design/design-brief.md` and open `docs/design/index.html` (a working prototype). Rebuild this look in our Next.js + Tailwind app using Framer Motion for the sign-in to dashboard transition and the sidebar slide-in. Make reusable components: `GlassCard`, `GlowButton`, `KeyInput` (D8 key boxes), `SideMenu` (with search, grouped numbered tiles and keyboard shortcuts), and a canvas `SkyBackground` with dust and an optional storm-rain mode. Use the brand tokens in the brief (orange #FF8200, Spline Sans) and the real logo files from div8windowsanddoors.com in `/public`. This is a private staff portal: build the key sign-in screen (`KeyInput` with the D8 prefix, hashed keys in Supabase, session cookie, middleware protecting every route) and the sidebar shell first, with placeholder pages for each tool in the menu. Keep every form field high-contrast, respect prefers-reduced-motion, and check it at 375px wide before moving on.
