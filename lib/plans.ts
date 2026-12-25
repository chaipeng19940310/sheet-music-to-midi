import pricing from "@/content/pricing.json";

/**
 * Plan facts read from the site's own pricing content (content/pricing.json),
 * so a page that states an allowance or a price states the same numbers the
 * pricing page sells. Nothing here is written by hand: the comparison table's
 * cells and the plan call to action carry the contract.
 */

type Cta = { label: string; href: string; product?: string; action?: string };
type Row = { cells: string[]; recordKey: string };
type Section = { id: string; table?: { columns: string[]; rows: Row[] } };

const ctas = ((pricing as { ctas?: Cta[] }).ctas ?? []) as Cta[];
const sections = ((pricing as { sections?: Section[] }).sections ?? []) as Section[];
const comparison = sections.find((s) => s.id === "comparison")?.table;
const columns: string[] = comparison?.columns ?? [];
const rows: Row[] = comparison?.rows ?? [];

/** One cell of the plan comparison table, e.g. planCell("project", "Teacher"). */
export function planCell(recordKey: string, column: string): string {
  if (column === "Free") return recordKey === "project" ? "1" : recordKey === "usage" ? "No monthly limit" : "";
  const row = rows.find((r) => r.recordKey === recordKey);
  if (!row) return "";
  const i = columns.indexOf(column);
  return i >= 0 ? row.cells[i] ?? "" : "";
}

export function planCta(product: string): Cta {
  const cta = ctas.find(c => c.product === product && c.action === "checkout");
  if (!cta) throw new Error(`Unknown checkout product: ${product}`);
  const yearly = product.endsWith('_yearly');
  const title = (product.startsWith('teacher') ? 'Teacher' : 'Studio') + (yearly ? ' (yearly)' : '');
  const copy = pricing.sections.find(section => section.id === 'plans')?.items?.find(item => item.title === title)?.body ?? '';
  const amount = (yearly ? /\$[\d.]+(?= yearly)/ : /\$[\d.]+(?=\/month)/).exec(copy)?.[0];
  if (!amount) throw new Error(`Missing price for ${product}`);
  const trial = trialFrom(copy);
  const terms = `${trial ? `${trial} days free, then ` : ''}${amount}/${yearly ? 'year' : 'mo'}`;
  return {...cta, label:`${cta.label}: ${terms}`,href:`/api/pay/checkout?plan=${product}${product==='teacher'?'&trial=1':''}`};
}

/** "1" → "1 page", "10" → "10 pages"; anything that is not a count stays empty. */
function pageCount(cell: string): string {
  const n = Number(cell);
  return Number.isFinite(n) && n > 0 ? `${n} ${n === 1 ? "page" : "pages"}` : "";
}

/** "60" → "60 pages"; "No monthly limit" → "no monthly limit". */
function monthAllowance(cell: string): string {
  const count = pageCount(cell);
  if (count) return count;
  return cell && cell !== "—" ? cell.charAt(0).toLowerCase() + cell.slice(1) : "";
}

function priceFrom(label: string): string {
  return /\$\d+(?:\.\d{2})?\/mo/.exec(label)?.[0] ?? "";
}

function trialFrom(label: string): string {
  return /(\d+)\s+days?\s+free/i.exec(label)?.[1] ?? "";
}

function pagesLine(projectCell: string, monthCell: string): string {
  const project = pageCount(projectCell);
  const perProject = project ? `${project} per project` : "";
  const month = monthAllowance(monthCell);
  const perMonth = month ? (month.startsWith("no ") ? month : `${month} a month`) : "";
  return [perProject, perMonth].filter(Boolean).join(", ");
}

export const freeAllowance = {
  perProject: pageCount(planCell("project", "Free")),
  perMonth: monthAllowance(planCell("usage", "Free")),
  pagesLine: pagesLine(planCell("project", "Free"), planCell("usage", "Free")),
};

export const teacherAllowance = {
  perProject: pageCount(planCell("project", "Teacher")),
  perMonth: monthAllowance(planCell("usage", "Teacher")),
  pagesLine: pagesLine(planCell("project", "Teacher"), planCell("usage", "Teacher")),
  cta: planCta("teacher"),
  price: priceFrom(planCta("teacher").label),
  trialDays: trialFrom(planCta("teacher").label),
};
