Make these changes to the div8office app. Work through them in order, run the app locally after each part, and check every change at 375px (phone), 820px (iPad) and desktop width before moving on.

## 1. Fix: the page scrolls past its content
On the signed-in home screen (and any other page that has it), you can keep scrolling past the end of the content into empty background. Find the cause and fix it. Likely suspects: a `100vh`/`min-h-screen` section plus header height or padding, a fixed or absolute background layer (sky, rays or particle canvas) that's taller than the page, a missing `overflow-x: clip`, or html/body heights fighting each other. When you're done, the page should end exactly at the footer, with no extra scroll on desktop, iPhone Safari or iPad. Keep the fixed sky background behind everything.

## 2. Switch to Division Eight's own buttons and fonts
Match the public site at https://www.div8windowsanddoors.com, and replace the Ink-style blue/glossy look wherever it's left.
- Fonts: **Cremona** for headings. It's in uppercase on the public site: thin, wide, high-contrast serif caps. Use **Spline Sans** for body, labels and buttons. Load Spline Sans from Google Fonts. Get Cremona from the public site's own font files (check its CSS for the @font-face URL) and self-host it in `/public/fonts` with `next/font/local`. If you can't get it, tell me and use Marcellus as the fallback.
- Primary button: solid orange `#FF8200`, black text, **square corners (border-radius 0)**, soft orange glow `box-shadow: 0 18px 42px -22px rgba(255,130,0,.65)`. On hover, lift 1px and strengthen the glow. On press, push down. Use 0.15s transitions.
- Secondary button: transparent background, 1px white border (dark border on light theme), white text, square corners.
- Inputs: radius 16px, 1px `#E0E0E0`-style border at low opacity on dark, orange focus ring `0 0 0 4px rgba(255,130,0,.16)`.
- Cards and panels: radius 16px, frosted glass, hairline border. Keep the dark glass portal background.
- Header logo: use the real horizontal logo file (`Logo_white-accent.png` on dark). Make sure "DIVISION EIGHT" sits beside the mark and doesn't collide with it like it does now.
- Make one shared `Button` component (variants: primary, secondary, ghost) and use it everywhere, including the sign-in screen and sidebar footer.

## 3. New home screen layout (after sign-in)
- **Header:** menu icon at the far left (opens the existing sidebar; keep the M shortcut). Logo next to it. On the right, **only a profile button**: avatar with initials, which opens a small menu with Account, Theme (light/dark) and Sign out. Remove the storm/rain button and the sound button completely, including their code and audio.
- Remove the centered "Office / Outside office hours" bar.
- **Greeting:** left-aligned near the top: "Hello, {first name}" in Cremona caps, with today's date under it in Spline Sans gray.
- **Main area, two columns on desktop/iPad** (stacked on phone, Jobs first):
  - **Right, wide (about 60%): Jobs / Calendar panel.** A segmented toggle switches between **Calendar** (week view by default, month toggle; each job is a block showing job name, address and crew; click it to open the job) and **Jobs** (list of active jobs with status chip, address, next date). Use the existing Jobs data. Today is highlighted in orange.
  - **Left, narrower (about 40%):**
    - **Needs attention:** short list of what's waiting on someone: sign-offs not yet signed, punch list items due, new leads not contacted. Each row has a count, a label and an arrow that goes to that tool. Show a friendly empty state when everything's clear.
    - **Quick actions:** three or four primary/secondary buttons: New daily log, Request sign-off, Add lead, Upload photos.
- **Below, when you scroll (fills the space under the fold):**
  - **Recent activity:** latest sign-offs, daily logs and photo uploads across jobs, newest first, with who and when.
  - **Recent job photos:** a horizontal scroll strip of thumbnails that link to their job.
  - Footer.
- Where a tool doesn't have real data yet (sign-offs, punch lists, leads, photos), wire the section to an empty state with a "Coming soon" note instead of fake numbers. Don't invent data.

## 4. Rebuild the menu as a left drawer
Clicking the three-line menu icon (or pressing M) opens a **drawer that slides in from the left**. It replaces the current wide tile grid.
- Width about 360px on desktop and iPad and full width on phone, full height, dark frosted glass, with a blurred scrim over the page behind it. Click the scrim or press Esc to close. Slide in over about 0.35s with ease-out.
- Top: logo and a close (X) button, then the search box (filters the list as you type, `/` focuses it).
- Then **every page in the app as its own full-width button**, stacked vertically and grouped under small gray headings: Home (Dashboard, Jobs / Calendar); Field (Sign-offs, Daily logs, Job photos, Punch lists); Sales (Leads, Estimate calculator, Site visits); Office (Job chats, Documents, ADP sign-off sheets). Each button has an icon, a label and a chevron, is at least 52px tall with a 16px radius, and highlights on hover. The current page is filled orange (#FF8200, black text). Pull the list from one shared config so the drawer and routes never drift apart.
- Bottom, pinned: a wide profile block with avatar, name and role, and Account and Sign out buttons.
- Keep the keyboard shortcuts (M to toggle, Esc to close, arrow keys move through the buttons, Enter opens) and return focus to the menu icon on close.

## 5. Keep
Access-key sign-in, search in the menu, the jobs data, and the dark sky background (minus rain). Respect `prefers-reduced-motion`.

When you're done, list what you changed per section, anything you couldn't do (like the Cremona font), and the URL of the preview deploy.
