# Build: Sign-off sheets (Division Eight office portal)

You are working in the private repo `jovannicamejo/div8office`. Build the first module of the internal office portal: **sign-off sheets**. A clickable prototype of the whole flow exists (Claude Design canvas "Sign-off sheet builder prototype"); match its behavior. Stack: Next.js (App Router, TypeScript) on Vercel + Supabase (Postgres, Auth, Storage). If the repo already has a different setup, follow what's there and tell me.

## Brand
Dark "matte minimal" UI: background #0A0A0A with fine grain and soft orange corner glows, charcoal glass panels, primary orange #FF8200 (glow rgba(255,130,0,.65)), body text #474747 on white sheets. Fonts: Cremona (headings), Spline Sans (body). Logos at https://www.div8windowsanddoors.com/Logo_horizontal_orange.png and /Logo_white-accent.png. Sheets themselves render white, like paper. Mobile first: crews use personal phones, office uses iPads. Tap targets 44px+.

## Flow (tabs): 1 Template · 2 Area · 3 Sign · Unsigned · History
A live preview of the sheet (what becomes the PDF) sits beside the steps on desktop, below them on mobile.

### 1 Template
- Templates: **Installation sign-off** (openings, floor plan, checklist, punch), **Area completion sign-off** (same + photos), **Materials delivered** (materials, photos), **Punch list close-out** (punch, plan, photos), **Final acceptance** (openings).
- Section library the foreman can add, remove and reorder: Opening list, Floor plan markup, Install checklist, Punch items, Photos, Materials received, Extra work (T&M hours, materials).
- Locked, always on every sheet: Header; **Notes**; **Damage, missing parts and issues** (shown when any exist); Acknowledgment; **Acceptance and limitation of liability** terms; Signatures.
- Templates are versioned JSON stored in the DB; a signed sheet keeps the template version it used.

### 2 Area
- Job data comes from a job setup import (CSV now, OneDrive later): Building > Floor > Room > Opening (mark, type, size, model, NOA). Seed with `/seed/job-setup-551-bay-point-demo.csv` (38 openings; I'll add it). Areas: Floor 1, Floor 2, Ancillary bldg.
- Pick a floor (selects all its rooms) or single rooms. Openings for those rooms load; tap status to cycle **Installed / Punch / Not ready**. Openings marked Punch fill the Punch items section.
- **Floor plan markup:** show the job's real architect plan sheet image for the selected rooms (room -> sheet mapping stored per job; if rooms span sheets, show tabs to switch). The office uploads plan images per job.
- **Install checklist** (yes/no): Anchors per approved product drawings; Shims and fastener spacing checked; Sealant and backer rod complete; Units operate and lock; Glass and frames free of damage; Area cleaned.
- **Every unchecked checklist item must be explained.** Under it show "Not checked. Explain why and how we fix it", which creates an issue linked to that item. Re-checking the item removes its linked issues.
- **Damage, missing parts and issues:** each issue has opening (or "Whole area"), problem (Damaged / Missing piece / Won't operate or lock / Other), cause (Our install / Other trade / Manufacturer / Not sure yet), next step (Repair on site / Order part / Replace unit / GC or other trade to fix), details text, optional photos. "+ Add damaged or missing item" adds one without a checklist link. Prints on the sheet as a table.
- **Notes** text box on every sheet (also editable by the GC on the Sign step).
- Area completion template shows a status box: COMPLETE (green) only when every opening is Installed, no punch items and no open issues; otherwise NOT COMPLETE with counts.

### Drawing
"Draw on sheet" pen layer (red) over the whole sheet preview, with Undo and Clear. Marks are saved as vectors and burned into the PDF.

### 3 Sign
- Methods: **Foreman's phone**, **GC's own phone** (default: QR code opens a one-time link to this sheet on the GC's phone, no portal login; GC walks a room list, taps Accept per room, then signs), **Email for signature** (for GC not on site / refused to sign on site / asked to review first; reason required).
- Before signing: GC name, a required checkbox "I have read the acceptance and limitation of liability terms on this sheet and agree to them", and a signature pad (signature_pad). "Sign and lock" stays disabled until name, signature and checkbox are done, and **while any unchecked checklist item is unexplained** (show a warning telling them to go back to Area).
- On sign: lock the sheet (immutable; a fix = new sheet linked to the old one), render PDF (pdf-lib or @react-pdf/renderer) with marks and signatures, store in Supabase Storage, email the PDF to the GC and office, and write an audit trail: signer, contact, time, device/user agent, IP, method, rooms accepted, mark count, PDF SHA-256. Florida UETA (s.668.50) applies to e-signatures.

### Acknowledgment text (by template)
- Installation: "By signing, I confirm the openings listed above were installed and inspected as of the date shown, except the punch items, listed issues and marks on this sheet, and I agree to the terms below."
- Area completion: "By signing, I confirm the area listed above is complete and accepted as of the date shown, except the punch items, listed issues and marks on this sheet, and I agree to the terms below."

### Acceptance and limitation of liability (locked, above signatures; DRAFT, attorney must review; store as versioned text)
1. When this sheet is signed, the work in the areas listed is accepted as installed and in good condition, except the punch items, listed issues and marks shown. Anything not listed or marked is considered accepted.
2. Division Eight Windows & Doors is not responsible for damage, defects or problems that appear after this sign-off from causes outside its own work. This includes damage by other trades, the owner or occupants; construction activity, cleaning or alterations; misuse or lack of maintenance; building movement or settlement; water entering through other parts of the building; and storms beyond the product's rated design pressure.
3. Any later claim about this work is limited to the written warranty in the contract and the manufacturer's product warranty. Nothing here limits rights that the law does not allow to be waived.
4. The person signing confirms they are authorized to accept this work for the general contractor.
5. If this sheet is emailed for signature and is not signed, or disputed in writing listing specific items, within 5 business days of delivery, the work listed is considered accepted and Division Eight may proceed.

### Unsigned tab ("Awaiting signature")
- Lists sheets emailed for signature: id, template, area, reason not signed on site, status **Waiting / Opened / Disputed / Deemed accepted**, deemed-accepted date (5 business days after delivery, skip weekends and US holidays).
- Detail view: sent to, reason, deadline, a status box explaining what happens next, and a timeline (emailed, opened, reminders, dispute, deemed accepted).
- Buttons: Send reminder now; Copy signing link.
- Automatic reminders on business days 2 and 4 (scheduled job). Log every send and open (email open + link open) as proof of delivery.
- GC can sign, or **dispute in writing listing specific items**: disputed items go to a new punch sheet; the rest stays accepted.
- After 5 business days with no signature and no dispute: mark **Deemed accepted**, lock, generate PDF with the email log, file in History.

### History tab
- All completed sheets for the job (later: all jobs, filter by job): search by sheet number, room, floor, opening mark or signer; filters All / Signed / Deemed accepted / Has punch.
- Locked record card (status, area, signer, date, method, openings, punch and marks, audit trail), Open PDF, Copy view-only link.
- **Share** by Email or Text with optional note: recipient gets the PDF and a view-only link (expires 30 days). Share log shows each send and open.

## Data model (Supabase)
jobs, buildings, floors, rooms, openings, plan_sheets (job, image, label, rooms), templates (versioned JSON), sheets (job, template_version, status: draft/sent/signed/deemed_accepted/void, area selection, opening statuses, checklist, notes, reason_unsigned, deadline_at, pdf_path, pdf_sha256), sheet_issues (sheet, check_index nullable, opening, problem, cause, next_step, details, photos), sheet_marks (vector JSON), signatures, sign_links (one-time tokens, expiry), sheet_events (sent, opened, reminder, disputed, deemed_accepted, signed), sheet_shares (via, to, note, sent_at, opened_at), audit_log. Row-level security on everything; GC signing pages are reached only by token.

## Services
Resend for email. Twilio for text (needs A2P 10DLC registration; build behind a flag until approved). Signing links and share links are signed, single-purpose tokens.

## Out of scope for now
Telegram bot, OneDrive sync (we'll import CSVs), GPS check-in (dropped), payroll.

## Deliver
1. Short plan first, then build in small commits on a feature branch and open a PR.
2. Seed the 551 Bay Point Rd job (GC Mocca Group, proposal 1091479 rev 8) so I can click through everything.
3. Tests for: unexplained-checklist blocks signing, area completion logic, deemed-acceptance date math, sheet lock immutability.
4. A README section on env vars (Supabase, Resend, Twilio) and how to run locally.
