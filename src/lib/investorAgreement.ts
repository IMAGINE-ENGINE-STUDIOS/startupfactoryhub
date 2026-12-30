import { AGREEMENT_BLOCKS } from "./investorAgreementText";

/**
 * Builds the populated Accelerator Venture Consulting Agreement — INVESTOR
 * VERSION html from the verbatim source blocks (investorAgreementText.ts).
 *
 * Substitution map (source placeholder -> value):
 *   Effective Date        -> the signing date, long form (e.g. December 29, 2026)
 *   INVESTOR LEGAL NAME   -> profile.investor_legal_name
 *   form of entity        -> profile.entity_form
 *   State                 -> profile.org_state
 *   Address               -> profile.principal_address
 *   Notices INSERT block  -> legal name / principal address / "Email: <notices email>"
 *
 * The INVESTOR signature block is rendered from the profile: Legal Name is
 * filled, Name/Title come from the signer fields, Date is the signing date,
 * and the "By:" line carries the drawn signature image once signed. The
 * SERVICE PROVIDER block is rendered exactly as in the source (blank).
 */

export interface InvestorProfileData {
  investor_legal_name: string;
  entity_form: string;
  org_state: string;
  principal_address: string;
  signer_name: string;
  signer_title: string;
  notices_email: string;
}

export interface BuildAgreementOptions {
  /** PNG data URL of the drawn signature; null/omitted renders the blank line. */
  signatureImage?: string | null;
  /** Signer name/title as confirmed at signing (default: profile values). */
  signerName?: string;
  signerTitle?: string;
  /** Long-form date string; defaults to today (America/New_York). */
  dateStr?: string;
}

export function formatAgreementDate(d: Date = new Date()): string {
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  });
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const P = "margin:0 0 10px;";
const H = "font-size:15px;font-weight:700;margin:20px 0 8px;";
const LINE = "margin:0;";

export function buildAgreementHtml(
  profile: InvestorProfileData,
  opts: BuildAgreementOptions = {},
): string {
  const dateStr = opts.dateStr ?? formatAgreementDate();
  const signerName = (opts.signerName ?? profile.signer_name) || "";
  const signerTitle = (opts.signerTitle ?? profile.signer_title) || "";
  const sigImg =
    opts.signatureImage && opts.signatureImage.startsWith("data:image/")
      ? opts.signatureImage
      : null;

  const substitute = (text: string): string => {
    let out = text;
    out = out.split("[Effective Date]").join(dateStr);
    out = out.split("[INVESTOR LEGAL NAME]").join(profile.investor_legal_name);
    out = out.split("[form of entity]").join(profile.entity_form);
    out = out.split("[State]").join(profile.org_state);
    out = out.split("[Address]").join(profile.principal_address);
    if (out.trim() === "[INSERT]") {
      out = `${profile.investor_legal_name}\n${profile.principal_address}\nEmail: ${profile.notices_email}`;
    }
    return out;
  };

  const renderText = (text: string): string =>
    esc(substitute(text)).replace(/\n/g, "<br/>");

  const parts: string[] = [];
  parts.push(
    `<div style="font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;background:#ffffff;line-height:1.55;font-size:14px;padding:32px 28px;">`,
  );

  let i = 0;
  while (i < AGREEMENT_BLOCKS.length) {
    const block = AGREEMENT_BLOCKS[i];

    if (block.k === "sp" || block.k === "inv") {
      // Gather the whole signature block group.
      const group: string[] = [];
      const kind = block.k;
      while (i < AGREEMENT_BLOCKS.length && AGREEMENT_BLOCKS[i].k === kind) {
        group.push(AGREEMENT_BLOCKS[i].t);
        i++;
      }
      if (kind === "sp") {
        // Service Provider block: exactly as in the source (blank lines).
        group.forEach((line, idx) => {
          const bold = idx < 2 ? "font-weight:700;" : "";
          parts.push(`<p style="${LINE}${bold}">${esc(line)}</p>`);
        });
        parts.push(`<p style="${P}"></p>`);
      } else {
        // Investor block: Legal Name / Name / Title / Date filled from the
        // profile; the By line carries the signature once signed.
        group.forEach((line) => {
          if (line.trim() === "INVESTOR") {
            parts.push(`<p style="${LINE}font-weight:700;">INVESTOR</p>`);
          } else if (line.startsWith("Legal Name:")) {
            parts.push(
              `<p style="${LINE}">Legal Name: ${esc(profile.investor_legal_name)}</p>`,
            );
          } else if (line.startsWith("By:")) {
            if (sigImg) {
              parts.push(
                `<p style="${LINE}">By: <img src="${sigImg}" alt="Investor signature" style="height:48px;vertical-align:middle;"/></p>`,
              );
            } else {
              parts.push(`<p style="${LINE}">${esc(line)}</p>`);
            }
          } else if (line.startsWith("Name:")) {
            parts.push(
              `<p style="${LINE}">Name: ${esc(signerName) || "________________________________"}</p>`,
            );
          } else if (line.startsWith("Title:")) {
            parts.push(
              `<p style="${LINE}">Title: ${esc(signerTitle) || "__________________________________"}</p>`,
            );
          } else if (line.startsWith("Date:")) {
            parts.push(`<p style="${LINE}">Date: ${esc(dateStr)}</p>`);
          } else {
            parts.push(`<p style="${LINE}">${esc(line)}</p>`);
          }
        });
        parts.push(`<p style="${P}"></p>`);
      }
      continue;
    }

    switch (block.k) {
      case "title":
        parts.push(
          `<h1 style="font-size:17px;font-weight:700;text-align:center;margin:0 0 16px;">${renderText(block.t)}</h1>`,
        );
        break;
      case "h":
        parts.push(`<h2 style="${H}">${renderText(block.t)}</h2>`);
        break;
      case "li":
        parts.push(`<p style="margin:0 0 6px 24px;">${renderText(block.t)}</p>`);
        break;
      case "line":
        parts.push(`<p style="${LINE}">${renderText(block.t)}</p>`);
        break;
      case "attach":
        parts.push(
          `<p style="margin:24px 0 0;font-weight:700;">${renderText(block.t)}</p>`,
        );
        break;
      default:
        parts.push(`<p style="${P}">${renderText(block.t)}</p>`);
    }
    i++;
  }

  parts.push(`</div>`);
  return parts.join("\n");
}
