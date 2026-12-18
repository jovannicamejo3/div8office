// The sign-off sheet as paper. One component for the builder's live preview,
// the GC's signing page, the view-only link and the PDF (printed by headless
// Chromium from this exact markup), so marks and signatures land in the same
// place everywhere. No hooks: it also renders on the server for the PDF.
// Styles are self-contained (SHEET_CSS) so the PDF needs no Tailwind.
import type { ReactNode } from "react";
import { OPENING_STATUS_LABEL, sectionLabel, type Stroke } from "@/lib/signoffs/model";
import type { PaperModel, SignatureStrokes } from "@/lib/signoffs/view";

/** Paper width in CSS px (US letter at 96 dpi). Marks are stored in these coordinates. */
export const PAPER_WIDTH = 816;

export function strokesToPath(strokes: Stroke[]): string {
  return strokes
    .map((s) =>
      s.length === 1
        ? `M${s[0][0]} ${s[0][1]}l0.6 0.6`
        : `M${s.map((p) => `${round(p[0])} ${round(p[1])}`).join("L")}`,
    )
    .join(" ");
}
const round = (n: number) => Math.round(n * 10) / 10;

export function SignatureSvg({ sig, className }: { sig: SignatureStrokes; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${sig.w} ${sig.h}`} preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <path d={strokesToPath(sig.strokes)} fill="none" stroke="#111" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SheetPaper({
  model,
  logoSrc = "/brand/logo-horizontal-orange.png",
  overlay,
  marksStrokes,
}: {
  model: PaperModel;
  logoSrc?: string;
  /** Pen layer (client) drawn on top; when absent, saved marks are drawn statically. */
  overlay?: ReactNode;
  /** Strokes to draw statically (defaults to model.marks). */
  marksStrokes?: Stroke[];
}) {
  const m = model;
  let n = 0;
  const num = () => ++n;
  const strokes = marksStrokes ?? m.marks;

  return (
    <div className="sp" data-sheet-paper>
      <style dangerouslySetInnerHTML={{ __html: SHEET_CSS }} />
      <header className="sp-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} alt="Division Eight Windows & Doors" className="sp-logo" />
        <div className="sp-titleblock">
          <h1 className="sp-title">{m.templateName}</h1>
          <p className="sp-num">
            Sheet {m.number} · Template v{m.templateVersion}
            {m.locked ? " · Locked" : ""}
          </p>
        </div>
      </header>

      <table className="sp-facts">
        <tbody>
          <tr>
            <th>Job</th>
            <td>{m.job.name}</td>
            <th>GC</th>
            <td>{m.job.gc ?? "—"}</td>
          </tr>
          <tr>
            <th>Address</th>
            <td>{m.job.address ?? "—"}</td>
            <th>Proposal</th>
            <td>{m.job.proposal ?? "—"}</td>
          </tr>
          <tr>
            <th>Date</th>
            <td>{m.date}</td>
            <th>Area covered</th>
            <td>{m.areaLabel}</td>
          </tr>
        </tbody>
      </table>

      {m.sections.map((key) => {
        const title = `${num()}. ${sectionLabel(key)}`;
        switch (key) {
          case "openings":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                {m.openings.length === 0 ? (
                  <p className="sp-empty">No area picked yet.</p>
                ) : (
                  <table className="sp-table">
                    <thead>
                      <tr>
                        <th>Mark</th>
                        <th>Room</th>
                        <th>Type</th>
                        <th>Size</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.openings.map((o) => (
                        <tr key={o.id}>
                          <td className="sp-mark">{o.mark}</td>
                          <td>{o.room}</td>
                          <td>{o.type}</td>
                          <td>{o.size}</td>
                          <td>
                            <span className={`sp-status sp-${o.status}`}>{OPENING_STATUS_LABEL[o.status]}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            );
          case "plan":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                {m.plans.length === 0 ? (
                  <p className="sp-empty">{m.openings.length ? "No plan sheet uploaded for these rooms yet." : "Pick an area to show its plan sheet."}</p>
                ) : (
                  m.plans.map((p) => (
                    <figure key={p.id} className="sp-plan">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={`Plan sheet ${p.label}`} width={p.width ?? undefined} height={p.height ?? undefined} />
                      <figcaption>{p.label}</figcaption>
                    </figure>
                  ))
                )}
              </section>
            );
          case "checklist":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                <ul className="sp-checks">
                  {m.checklist.map((c, i) => (
                    <li key={i}>
                      <span className={`sp-box ${c.checked ? "sp-yes" : "sp-no"}`}>{c.checked ? "✓" : "✗"}</span>
                      <span>
                        {c.text}
                        {!c.checked && (
                          <em className="sp-why">{c.explanation ? ` Not checked: ${c.explanation}` : " Not checked. Explanation still needed."}</em>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          case "punch":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                {m.punch.length === 0 ? (
                  <p className="sp-empty">No open punch items.</p>
                ) : (
                  <ul className="sp-list">
                    {m.punch.map((p) => (
                      <li key={p.mark}>
                        <b>{p.mark}</b> ({p.room}): needs work before acceptance. See issues and marks.
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          case "photos":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                {(m.extra.photos ?? []).length === 0 ? (
                  <p className="sp-empty">No photos added.</p>
                ) : (
                  <div className="sp-photos">
                    {(m.extra.photos ?? []).map((p, i) => (
                      <figure key={p.path}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={p.caption || `Photo ${i + 1}`} />
                        <figcaption>{p.caption || `Photo ${i + 1}`}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </section>
            );
          case "materials":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                {(m.extra.materials ?? []).length === 0 ? (
                  <p className="sp-empty">No materials listed.</p>
                ) : (
                  <table className="sp-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Delivered</th>
                        <th>Damaged</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(m.extra.materials ?? []).map((r, i) => (
                        <tr key={i}>
                          <td>{r.product}</td>
                          <td>{r.delivered}</td>
                          <td>{r.damaged}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            );
          case "tm":
            return (
              <section key={key} className="sp-sec">
                <h2>{title}</h2>
                <table className="sp-table sp-kv">
                  <tbody>
                    <tr>
                      <th>Work description</th>
                      <td>{m.extra.tm?.description || "—"}</td>
                    </tr>
                    <tr>
                      <th>Crew hours</th>
                      <td>{m.extra.tm?.hours || "—"}</td>
                    </tr>
                    <tr>
                      <th>Materials used</th>
                      <td>{m.extra.tm?.materials || "—"}</td>
                    </tr>
                  </tbody>
                </table>
              </section>
            );
          default:
            return null;
        }
      })}

      {m.issues.length > 0 && (
        <section className="sp-sec">
          <h2>{num()}. Damage, missing parts and issues</h2>
          <table className="sp-table sp-issues">
            <thead>
              <tr>
                <th>#</th>
                <th>Opening</th>
                <th>Problem</th>
                <th>Cause</th>
                <th>Next step</th>
              </tr>
            </thead>
            <tbody>
              {m.issues.map((x) => [
                <tr key={`${x.num}a`}>
                  <td>{x.num}</td>
                  <td className="sp-mark">{x.opening}</td>
                  <td>{x.problem}</td>
                  <td>{x.cause}</td>
                  <td>{x.nextStep}</td>
                </tr>,
                <tr key={`${x.num}b`} className="sp-detail">
                  <td />
                  <td colSpan={4}>
                    {x.fromChecklist && <span className="sp-from">Checklist: {x.fromChecklist}. </span>}
                    {x.details || <span className="sp-empty">No details yet.</span>}
                    {x.photoUrls.length > 0 && (
                      <span className="sp-thumbs">
                        {x.photoUrls.map((u) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={u} src={u} alt={`Issue ${x.num} photo`} />
                        ))}
                      </span>
                    )}
                  </td>
                </tr>,
              ])}
            </tbody>
          </table>
        </section>
      )}

      <section className="sp-sec">
        <h2>{num()}. Notes</h2>
        <p className="sp-notes">{m.notes.trim() || <span className="sp-empty">No notes.</span>}</p>
      </section>

      {m.completion && <p className={`sp-complete ${m.completion.complete ? "sp-ok" : "sp-bad"}`}>{m.completion.text}</p>}

      <section className="sp-sec sp-ack">
        <h2>Acknowledgment</h2>
        <p>{m.acknowledgment}</p>
      </section>

      <section className="sp-sec sp-terms">
        <h2>
          {m.terms.title}
          {m.terms.is_draft && <span className="sp-draft"> (draft, terms v{m.terms.version})</span>}
        </h2>
        <ol>
          {m.terms.clauses.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ol>
      </section>

      <section className="sp-sigs">
        <div className="sp-sig">
          <div className="sp-sigline">{m.preparedBy ? <span className="sp-typed">{m.preparedBy}</span> : null}</div>
          <p>
            <b>{m.preparedBy ?? "______________"}</b>, Division Eight
          </p>
        </div>
        <div className="sp-sig">
          <div className="sp-sigline">{m.signatures[0] ? <SignatureSvg sig={m.signatures[0].strokes} className="sp-sigsvg" /> : null}</div>
          <p>
            <b>{m.signatures[0]?.name ?? "______________"}</b>, {m.signatures[0]?.role ?? "GC superintendent"}
          </p>
        </div>
      </section>

      {m.audit && (
        <section className="sp-sec sp-audit">
          <h2>Audit trail</h2>
          {m.audit.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </section>
      )}

      {overlay ??
        (strokes.length > 0 && (
          <svg className="sp-marks" aria-label={`${strokes.length} marks drawn on the sheet`}>
            <path d={strokesToPath(strokes)} />
          </svg>
        ))}
    </div>
  );
}

/** Self-contained paper styles (used on screen and in the PDF). */
export const SHEET_CSS = `
.sp{position:relative;box-sizing:border-box;width:${PAPER_WIDTH}px;background:#fff;color:#474747;padding:44px 48px 48px;font:13px/1.5 "Spline Sans",system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-align:left}
.sp *{box-sizing:border-box}
.sp-head{display:flex;align-items:center;justify-content:space-between;gap:24px;border-bottom:2px solid #FF8200;padding-bottom:14px;margin-bottom:14px}
.sp-logo{height:34px;width:auto}
.sp-titleblock{text-align:right}
.sp-title{margin:0;font:400 20px/1.15 "Cremona",Georgia,serif;letter-spacing:.06em;text-transform:uppercase;color:#111}
.sp-num{margin:4px 0 0;font-size:11px;color:#6b6b6b}
.sp-facts{width:100%;border-collapse:collapse;margin-bottom:6px;font-size:12px}
.sp-facts th{width:84px;text-align:left;color:#6b6b6b;font-weight:600;padding:3px 8px 3px 0;vertical-align:top}
.sp-facts td{color:#111;padding:3px 16px 3px 0;vertical-align:top}
.sp-sec{margin-top:18px;break-inside:avoid}
.sp-sec h2{margin:0 0 8px;font:400 14px/1.2 "Cremona",Georgia,serif;letter-spacing:.06em;text-transform:uppercase;color:#111;border-bottom:1px solid #e0e0e0;padding-bottom:5px}
.sp-empty{color:#8a8a8a;font-style:italic;margin:0}
.sp-table{width:100%;border-collapse:collapse;font-size:12px}
.sp-table th{text-align:left;font-weight:600;color:#6b6b6b;border-bottom:1px solid #d8d8d8;padding:4px 6px}
.sp-table td{border-bottom:1px solid #eee;padding:4px 6px;color:#333;vertical-align:top}
.sp-kv th{width:150px}
.sp-mark{font-weight:600;color:#111;white-space:nowrap}
.sp-status{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:600;border:1px solid}
.sp-installed{color:#1e7a35;border-color:#9fd3ab;background:#eefaf0}
.sp-punch{color:#9a4b00;border-color:#f3c48a;background:#fff4e5}
.sp-not_ready{color:#555;border-color:#cfcfcf;background:#f4f4f4}
.sp-plan{margin:0 0 10px}
.sp-plan img{display:block;width:100%;height:auto;border:1px solid #ddd}
.sp-plan figcaption,.sp-photos figcaption{font-size:11px;color:#6b6b6b;margin-top:3px}
.sp-checks{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.sp-checks li{display:flex;gap:8px;align-items:flex-start}
.sp-box{flex:none;width:16px;height:16px;border:1.5px solid #444;display:grid;place-items:center;font-size:11px;line-height:1;margin-top:2px}
.sp-yes{background:#111;color:#fff;border-color:#111}
.sp-no{color:#b91c1c;border-color:#b91c1c}
.sp-why{color:#b91c1c;font-style:normal}
.sp-list{margin:0;padding-left:18px}
.sp-photos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.sp-photos img{width:100%;height:150px;object-fit:cover;border:1px solid #ddd}
.sp-photos figure{margin:0}
.sp-issues .sp-detail td{border-bottom:1px solid #d8d8d8;color:#474747;padding-bottom:8px}
.sp-from{color:#6b6b6b}
.sp-thumbs{display:flex;gap:6px;margin-top:6px}
.sp-thumbs img{width:90px;height:68px;object-fit:cover;border:1px solid #ddd}
.sp-notes{white-space:pre-wrap;margin:0;color:#333}
.sp-complete{margin:18px 0 0;padding:10px 12px;font-weight:700;border:2px solid;font-size:13px}
.sp-ok{color:#15803d;border-color:#15803d;background:#f0fdf4}
.sp-bad{color:#b91c1c;border-color:#b91c1c;background:#fef2f2}
.sp-ack p{margin:0;color:#111;font-weight:500}
.sp-terms ol{margin:0;padding-left:18px;display:grid;gap:4px;font-size:11.5px}
.sp-draft{font:italic 11px "Spline Sans",sans-serif;text-transform:none;letter-spacing:0;color:#9a4b00}
.sp-sigs{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:26px;break-inside:avoid}
.sp-sigline{height:64px;border-bottom:1.5px solid #333;display:flex;align-items:flex-end}
.sp-sigsvg{width:100%;height:60px}
.sp-typed{font:italic 20px Georgia,serif;color:#222;padding-bottom:4px}
.sp-sig p{margin:6px 0 0;font-size:12px}
.sp-audit{font-size:10.5px;color:#555;border-top:1px dashed #ccc;padding-top:10px}
.sp-audit h2{font-size:12px}
.sp-audit p{margin:0 0 3px}
.sp-marks{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.sp-marks path{fill:none;stroke:#e11d1d;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
`;
