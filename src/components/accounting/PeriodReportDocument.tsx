"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Download, X } from "lucide-react";
import type { PeriodReport } from "@/lib/accounting-period-report";
import { downloadElementAsPdf } from "@/lib/download-period-report-pdf";
import { formatCad } from "@/lib/money";

type Props = {
  report: PeriodReport;
  onClose: () => void;
  showSalaryDetails?: boolean;
};

const REPORT_STYLES = `
.period-report { color: #0f172a; font-size: 13px; line-height: 1.5; }
.period-report .report-hero {
  margin-bottom: 28px; padding: 24px 28px;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%);
  border-radius: 14px; color: #f8fafc;
}
.period-report .report-hero h1 { font-size: 1.5rem; font-weight: 700; margin: 0 0 8px; letter-spacing: -0.02em; }
.period-report .report-hero .period { color: #e2e8f0; font-size: 1.05rem; margin: 0 0 10px; font-weight: 500; }
.period-report .report-hero .meta { color: #94a3b8; font-size: 12px; margin: 0; line-height: 1.5; }
.period-report .report-kpi-row {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 28px;
}
@media (max-width: 720px) {
  .period-report .report-kpi-row { grid-template-columns: 1fr; }
}
.period-report .report-kpi {
  border-radius: 12px; padding: 16px 18px; border: 1px solid #e2e8f0; background: #fff;
}
.period-report .report-kpi .kpi-label {
  font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin: 0 0 6px;
}
.period-report .report-kpi .kpi-value {
  font-size: 1.35rem; font-weight: 800; margin: 0; font-variant-numeric: tabular-nums;
}
.period-report .report-kpi.kpi-revenue { border-color: #a7f3d0; background: #ecfdf5; }
.period-report .report-kpi.kpi-revenue .kpi-value { color: #047857; }
.period-report .report-kpi.kpi-expense { border-color: #fecdd3; background: #fff1f2; }
.period-report .report-kpi.kpi-expense .kpi-value { color: #be123c; }
.period-report .report-kpi.kpi-net { border-color: #cbd5e1; background: #f8fafc; }
.period-report .report-kpi.kpi-net .kpi-value.positive { color: #047857; }
.period-report .report-kpi.kpi-net .kpi-value.negative { color: #be123c; }
.period-report .report-section { margin-top: 36px; }
.period-report .report-section-title {
  display: flex; align-items: center; gap: 10px;
  font-size: 14px; font-weight: 700; color: #1e293b; margin: 0 0 6px;
  padding-left: 12px; border-left: 4px solid #3b82f6;
  letter-spacing: 0.01em;
}
.period-report .report-section-hint {
  font-size: 12px; color: #64748b; margin: 0 0 14px; line-height: 1.45; padding-left: 16px;
}
.period-report .report-card-label {
  font-size: 12px; font-weight: 600; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 0.06em;
}
.period-report .report-card-label.revenue { color: #047857; }
.period-report .report-card-label.expense { color: #be123c; }
.period-report .report-summary-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 20px;
}
@media (max-width: 640px) {
  .period-report .report-summary-grid { grid-template-columns: 1fr; }
}
.period-report .report-net {
  margin-top: 24px; padding: 20px 24px; text-align: center;
  background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
  border: 1px solid #e2e8f0; border-radius: 12px;
}
.period-report .report-net .label { font-size: 12px; color: #64748b; margin: 0 0 4px; text-transform: uppercase; letter-spacing: 0.05em; }
.period-report .report-net .value { font-size: 1.75rem; font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; }
.period-report .report-net .value.positive { color: #047857; }
.period-report .report-net .value.negative { color: #be123c; }
.period-report .report-table-wrap {
  overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 10px;
  background: #fff; -webkit-overflow-scrolling: touch;
}
.period-report .report-table {
  width: 100%; min-width: 100%; border-collapse: collapse; table-layout: auto;
}
.period-report .report-table thead th {
  background: #f8fafc; padding: 10px 14px; text-align: left; vertical-align: bottom;
  font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;
  color: #64748b; border-bottom: 1px solid #e2e8f0; white-space: nowrap;
}
.period-report .report-table thead th.num { text-align: right; }
.period-report .report-table tbody td {
  padding: 10px 14px; border-bottom: 1px solid #f1f5f9; vertical-align: middle;
  color: #1e293b;
}
.period-report .report-table tbody tr:last-child td { border-bottom: none; }
.period-report .report-table tbody tr:nth-child(even) td { background: #fafbfc; }
.period-report .report-table tbody td.num {
  text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap;
  font-weight: 500; color: #0f172a;
}
.period-report .report-table tbody td.muted { color: #64748b; font-size: 12px; white-space: nowrap; }
.period-report .report-table tbody td.text { max-width: 220px; word-break: break-word; }
.period-report .report-table tfoot td {
  background: #f1f5f9; font-weight: 700; padding: 12px 14px;
  border-top: 2px solid #e2e8f0; color: #0f172a;
}
.period-report .report-table tfoot td.num {
  text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap;
}
.period-report .report-table--payroll { min-width: 880px; }
.period-report .report-table--payroll thead th:nth-child(1) { min-width: 100px; }
.period-report .report-table--payroll thead th.num { min-width: 88px; }
.period-report .report-table--holiday { min-width: 720px; }
.period-report .report-table--holiday thead th:nth-child(2) { min-width: 108px; }
.period-report .report-table--holiday thead th:nth-child(4) { min-width: 200px; }
.period-report .report-section--compact { margin-top: 28px; }
.period-report .report-section--compact .report-section-title { font-size: 13px; }
.period-report .report-expense-legend {
  font-size: 11px; color: #475569; margin: 0 0 12px; padding: 10px 12px 10px 28px;
  background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; line-height: 1.5;
}
.period-report .report-expense-legend li { margin-bottom: 4px; }
.period-report .report-expense-legend li:last-child { margin-bottom: 0; }
.period-report .report-expense-compact-wrap { max-width: 100%; }
.period-report .report-table--expense-compact { font-size: 11px; }
.period-report .report-table--expense-compact thead th { padding: 6px 10px; font-size: 10px; }
.period-report .report-table--expense-compact tbody td { padding: 6px 10px; vertical-align: top; }
.period-report .report-table--expense-compact tfoot td { padding: 8px 10px; font-size: 11px; }
.period-report .report-type-badge {
  display: inline-block; font-size: 9px; font-weight: 700; padding: 2px 5px;
  border-radius: 4px; letter-spacing: 0.03em; text-transform: uppercase;
}
.period-report .report-type-badge.variable { background: #e0e7ff; color: #3730a3; }
.period-report .report-type-badge.fixe { background: #f3e8ff; color: #6b21a8; }
.period-report .report-expense-label { font-weight: 500; color: #1e293b; }
.period-report .report-expense-sub { font-size: 10px; color: #64748b; margin-top: 3px; line-height: 1.35; max-width: 420px; }
.period-report .report-expense-empty { font-size: 11px; color: #64748b; padding: 8px 0; }
.period-report .report-footer { margin-top: 40px; font-size: 11px; color: #94a3b8; }
@media print {
  .period-report .report-table-wrap { border: 1px solid #cbd5e1; break-inside: avoid; }
  .period-report .report-section { break-inside: avoid-page; }
}
`;

type ColAlign = "left" | "right";

function ReportTable({
  headers,
  rows,
  foot,
  tableClassName = "",
  cellClass,
}: {
  headers: { label: string; align?: ColAlign }[];
  rows: (string | number)[][];
  foot?: (string | number)[];
  tableClassName?: string;
  /** Optional per-column td class (e.g. num, muted, text) */
  cellClass?: (colIndex: number, rowIndex: number) => string | undefined;
}) {
  const defaultCellClass = (j: number): string | undefined => {
    if (headers[j]?.align === "right") return "num";
    return undefined;
  };

  return (
    <div className="report-table-wrap">
      <table className={`report-table ${tableClassName}`.trim()}>
        <thead>
          <tr>
            {headers.map((h) => (
              <th
                key={h.label}
                className={h.align === "right" ? "num" : undefined}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => {
                const extra =
                  cellClass?.(j, i) ?? defaultCellClass(j);
                return (
                  <td key={j} className={extra}>
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {foot && (
          <tfoot>
            <tr>
              {foot.map((cell, j) => (
                <td
                  key={j}
                  className={headers[j]?.align === "right" ? "num" : undefined}
                >
                  {cell}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

type ExpenseDetailLine = {
  sortKey: string;
  kind: "variable" | "fixe";
  dateLabel: string;
  label: string;
  hint?: string;
  amount: string;
};

function expenseHints(parts: (string | undefined)[]): string | undefined {
  const p = parts.map((x) => x?.trim()).filter((x) => x && x !== "—") as string[];
  return p.length > 0 ? p.join(" · ") : undefined;
}

function ExpenseDetailCompactTable({
  lines,
  totalLabel,
}: {
  lines: ExpenseDetailLine[];
  totalLabel: string;
}) {
  if (lines.length === 0) {
    return (
      <p className="report-expense-empty">
        Aucune dépense (hors salaires) enregistrée sur cette période.
      </p>
    );
  }
  return (
    <div className="report-table-wrap report-expense-compact-wrap">
      <table className="report-table report-table--expense-compact">
        <thead>
          <tr>
            <th>Type</th>
            <th>Date</th>
            <th>Dépense</th>
            <th className="num">Montant</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, i) => (
            <tr key={`${line.sortKey}-${line.label}-${i}`}>
              <td>
                <span className={`report-type-badge ${line.kind}`}>
                  {line.kind === "variable" ? "Var." : "Fixe"}
                </span>
              </td>
              <td className="muted">{line.dateLabel}</td>
              <td className="text">
                <span className="report-expense-label">{line.label}</span>
                {line.hint ? (
                  <div className="report-expense-sub">{line.hint}</div>
                ) : null}
              </td>
              <td className="num">{line.amount}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Total (hors salaires)</td>
            <td className="num">{totalLabel}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function PeriodReportDocument({
  report,
  onClose,
  showSalaryDetails = true,
}: Props) {
  const periodLabel = `${format(parseISO(report.from), "d MMMM yyyy", { locale: fr })} — ${format(parseISO(report.to), "d MMMM yyyy", { locale: fr })}`;

  const payroll = report.educatorPayroll ?? [];

  const payrollRows =
    payroll.length > 0
      ? payroll.map((e) => [
          e.educatorName,
          e.totalHours > 0 ? e.totalHours.toLocaleString("fr-CA") : "—",
          formatCad(e.totalGrossCents),
          `${e.vacationIndemnityPercent} %`,
          formatCad(e.vacationIndemnityCents),
          formatCad(e.sickLeaveIndemnityCents),
          formatCad(e.employerCotisationCents),
          formatCad(e.holidayIndemnityCents),
        ])
      : [["Aucune heure saisie pour cette période", "—", "—", "—", "—", "—", "—", "—"]];

  const revenueItems = report.revenueLineItems ?? [];
  const journalExpItems = report.journalExpenseItems ?? [];

  const payrollFoot =
    payroll.length > 0
      ? [
          "Total",
          "",
          formatCad(report.expenses.educatorGrossCents),
          "",
          formatCad(report.expenses.vacationIndemnityCents),
          formatCad(report.expenses.sickLeaveIndemnityCents),
          formatCad(report.expenses.employerCotisationCents),
          formatCad(report.expenses.statutoryHolidayCents),
        ]
      : undefined;

  const revenueRows =
    revenueItems.length > 0
      ? revenueItems.map((r) => [r.label, formatCad(r.amountCents)])
      : [["Aucun revenu saisi", "—"]];

  const expenseDetailLines: ExpenseDetailLine[] = [];

  for (const e of journalExpItems) {
    const dateIso = e.journalDate ?? "";
    const dateLabel = dateIso
      ? format(parseISO(dateIso), "d MMM yy", { locale: fr })
      : "—";
    const periodStart = e.accountingPeriodStart ?? "";
    const periodEnd = e.accountingPeriodEnd ?? "";
    const periodSpan =
      periodStart && periodEnd
        ? periodStart === periodEnd
          ? periodStart
          : `${periodStart} → ${periodEnd}`
        : undefined;
    const spreadOverMonths = Boolean(e.splitGroupId);
    expenseDetailLines.push({
      sortKey: dateIso,
      kind: "variable",
      dateLabel,
      label: e.label,
      amount: formatCad(e.amountCents),
      hint: expenseHints([
        spreadOverMonths
          ? "Montant réparti sur plusieurs mois"
          : periodSpan && periodSpan !== dateIso
            ? `Comptabilisé sur la période ${periodSpan}`
            : undefined,
        e.sourceName ? `Fournisseur : ${e.sourceName}` : undefined,
        e.note ?? undefined,
      ]),
    });
  }

  for (const f of report.fixedExpenses) {
    const dateIso = f.invoiceDate ?? f.periodStart;
    const dateLabel = dateIso
      ? format(parseISO(dateIso), "d MMM yy", { locale: fr })
      : "—";
    const periodSpan =
      f.periodStart === f.periodEnd
        ? f.periodStart
        : `${f.periodStart} → ${f.periodEnd}`;
    expenseDetailLines.push({
      sortKey: dateIso,
      kind: "fixe",
      dateLabel,
      label: f.label,
      amount: formatCad(f.amountCents),
      hint: expenseHints([
        f.splitGroupId || f.periodStart !== f.periodEnd
          ? `Tranche comptable : ${periodSpan}`
          : undefined,
        f.sourceName ? `Fournisseur : ${f.sourceName}` : undefined,
        f.note ?? undefined,
      ]),
    });
  }

  expenseDetailLines.sort((a, b) => {
    const d = a.sortKey.localeCompare(b.sortKey);
    if (d !== 0) return d;
    return a.label.localeCompare(b.label, "fr");
  });

  const expenseDetailTotalCents =
    report.expenses.otherDailyCents + report.expenses.fixedExpensesCents;

  const payrollTotalCents =
    report.expenses.educatorGrossCents +
    report.expenses.employerCotisationCents +
    report.expenses.vacationIndemnityCents +
    report.expenses.sickLeaveIndemnityCents +
    report.expenses.statutoryHolidayCents;

  const expenseSummaryRows: (string | number)[][] = showSalaryDetails
    ? [
        ["Salaires bruts (éducatrices)", formatCad(report.expenses.educatorGrossCents)],
        ["Cotisations employeur (QC)", formatCad(report.expenses.employerCotisationCents)],
        ["Indemnités vacances", formatCad(report.expenses.vacationIndemnityCents)],
        ["Provision maladie (0,8 %)", formatCad(report.expenses.sickLeaveIndemnityCents)],
        ["Indemnités jours fériés", formatCad(report.expenses.statutoryHolidayCents)],
        ["Autres dépenses (journal)", formatCad(report.expenses.otherDailyCents)],
        ["Dépenses fixes", formatCad(report.expenses.fixedExpensesCents)],
      ]
    : [
        ["Charges de personnel (total)", formatCad(payrollTotalCents)],
        ["Autres dépenses (journal)", formatCad(report.expenses.otherDailyCents)],
        ["Dépenses fixes", formatCad(report.expenses.fixedExpensesCents)],
      ];

  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const downloadReportPdf = async () => {
    const root = document.getElementById("period-report-document-body");
    if (!root || pdfBusy) return;
    setPdfBusy(true);
    setPdfError("");
    try {
      await downloadElementAsPdf(
        root,
        `rapport-comptable_${report.from}_${report.to}.pdf`
      );
    } catch (e) {
      setPdfError(
        e instanceof Error ? e.message : "Impossible de créer le PDF. Réessayez."
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const netPositive = report.netCents >= 0;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-slate-900/60 backdrop-blur-sm"
      role="dialog"
      aria-modal
      aria-labelledby="period-report-title"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 shadow-sm">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 truncate" id="period-report-title">
            Rapport détaillé
          </p>
          <p className="text-xs text-slate-500 truncate">{periodLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            className="btn-primary inline-flex items-center gap-2 disabled:opacity-60"
            onClick={() => void downloadReportPdf()}
            disabled={pdfBusy}
          >
            <Download className={`h-4 w-4 ${pdfBusy ? "animate-pulse" : ""}`} />
            {pdfBusy ? "Création du PDF…" : "Télécharger (PDF)"}
          </button>
          <button
            type="button"
            className="btn-secondary inline-flex items-center gap-2"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
            Fermer
          </button>
        </div>
      </div>

      {pdfError ? (
        <p className="shrink-0 bg-rose-50 text-rose-800 text-sm px-4 py-2 border-b border-rose-100">
          {pdfError}
        </p>
      ) : null}

      <div className="flex-1 overflow-y-auto bg-gradient-to-b from-slate-100 to-slate-200/80 p-4 sm:p-6">
        <div
          id="period-report-document-body"
          className="period-report mx-auto max-w-5xl bg-white rounded-2xl shadow-lg ring-1 ring-slate-200/80 p-6 sm:p-10"
        >
          <style dangerouslySetInnerHTML={{ __html: REPORT_STYLES }} />

          <header className="report-hero">
            <h1>Rapport comptable</h1>
            <p className="period">Les Amis Bout de Choux · {periodLabel}</p>
            <p className="meta">
              {report.daysWithJournal} jour(s) avec journal saisi ·{" "}
              {report.statutoryHolidayDates.length} jour(s) férié(s) dans le calcul
              {report.statutoryHolidayDates.length > 0
                ? ` (${report.statutoryHolidayDates.join(", ")})`
                : ""}
            </p>
          </header>

          <div className="report-kpi-row" aria-label="Synthèse rapide">
            <div className="report-kpi kpi-revenue">
              <p className="kpi-label">Total revenus</p>
              <p className="kpi-value">{formatCad(report.revenue.totalCents)}</p>
            </div>
            <div className="report-kpi kpi-expense">
              <p className="kpi-label">Total dépenses</p>
              <p className="kpi-value">{formatCad(report.expenses.totalCents)}</p>
            </div>
            <div className="report-kpi kpi-net">
              <p className="kpi-label">Résultat net</p>
              <p className={`kpi-value ${netPositive ? "positive" : "negative"}`}>
                {formatCad(report.netCents)}
              </p>
            </div>
          </div>

          <section className="report-section">
            <h2 className="report-section-title">1. Budget global</h2>
            <p className="report-section-hint">
              Vue d&apos;ensemble revenus / dépenses par grande catégorie (même totaux que les
              cartes ci-dessus).
            </p>
            <div className="report-summary-grid">
              <div>
                <p className="report-card-label revenue">Revenus</p>
                <ReportTable
                  headers={[
                    { label: "Poste" },
                    { label: "Montant", align: "right" },
                  ]}
                  rows={revenueRows}
                  foot={["Total revenus", formatCad(report.revenue.totalCents)]}
                  cellClass={(j) => (j === 0 ? "text" : j === 1 ? "num" : undefined)}
                />
              </div>
              <div>
                <p className="report-card-label expense">Dépenses</p>
                <ReportTable
                  headers={[
                    { label: "Poste" },
                    { label: "Montant", align: "right" },
                  ]}
                  rows={expenseSummaryRows}
                  foot={["Total dépenses", formatCad(report.expenses.totalCents)]}
                  cellClass={(j) => (j === 0 ? "text" : j === 1 ? "num" : undefined)}
                />
              </div>
            </div>
            <div className="report-net">
              <p className="label">Résultat net</p>
              <p className={`value ${netPositive ? "positive" : "negative"}`}>
                {formatCad(report.netCents)}
              </p>
            </div>
          </section>

          {showSalaryDetails && (
            <section className="report-section">
              <h2 className="report-section-title">
                2. Salaires et charges par employée
              </h2>
              <p className="report-section-hint">
                Heures payables, brut, indemnités vacances, maladie, cotisations employeur et
                fériés pour la période choisie.
              </p>
              <ReportTable
                tableClassName="report-table--payroll"
                headers={[
                  { label: "Employée" },
                  { label: "Heures payables", align: "right" },
                  { label: "Salaire brut", align: "right" },
                  { label: "Vac.", align: "right" },
                  { label: "Indem. vacances", align: "right" },
                  { label: "Maladie 0,8 %", align: "right" },
                  { label: "Cotis. employeur", align: "right" },
                  { label: "Fériés", align: "right" },
                ]}
                rows={payrollRows}
                foot={payrollFoot}
                cellClass={(j) => {
                  if (j === 0) return "text";
                  if (j >= 1) return "num";
                  return undefined;
                }}
              />
            </section>
          )}

          <section className="report-section">
            <h2 className="report-section-title">
              {showSalaryDetails ? "3. Revenus détaillés" : "2. Revenus détaillés"}
            </h2>
            <p className="report-section-hint">
              Chaque ligne de revenu enregistrée dans les journaux de la période.
            </p>
            <ReportTable
              headers={[
                { label: "Description" },
                { label: "Montant ($)", align: "right" },
              ]}
              rows={revenueRows}
              foot={["Total", formatCad(report.revenue.totalCents)]}
              cellClass={(j) => (j === 0 ? "text" : "num")}
            />
          </section>

          <section className="report-section report-section--compact">
            <h2 className="report-section-title">
              {showSalaryDetails ? "4. Autres dépenses (hors paie)" : "3. Autres dépenses (hors paie)"}
            </h2>
            <ul className="report-expense-legend">
              <li>
                <strong>Var.</strong> — Dépense du jour au journal (achat ponctuel, frais
                courants).
              </li>
              <li>
                <strong>Fixe</strong> — Dépense enregistrée comme « fixe » au journal (loyer,
                abonnement, facture récurrente).
              </li>
              <li>
                Les <strong>salaires</strong> et cotisations sont dans la section paie ; elles ne
                sont pas listées ici.
              </li>
            </ul>
            <ExpenseDetailCompactTable
              lines={expenseDetailLines}
              totalLabel={formatCad(expenseDetailTotalCents)}
            />
          </section>

          {showSalaryDetails && report.holidayIndemnityLines.length > 0 && (
            <section className="report-section">
              <h2 className="report-section-title">
                5. Jours fériés (Québec)
              </h2>
              <p className="report-section-hint">
                Indemnité = 1/20 du salaire brut des 4 semaines complètes avant la semaine du
                férié.
              </p>
              <ReportTable
                tableClassName="report-table--holiday"
                headers={[
                  { label: "Employée" },
                  { label: "Date férié" },
                  { label: "Salaire ref. (4 sem.)", align: "right" },
                  { label: "Période ref." },
                  { label: "Indemnité", align: "right" },
                ]}
                rows={report.holidayIndemnityLines.map((h) => [
                  h.educatorName,
                  format(parseISO(h.holidayDate), "d MMM yyyy", { locale: fr }),
                  formatCad(h.referenceGrossCents),
                  `${h.referenceFrom} → ${h.referenceTo}`,
                  formatCad(h.indemnityCents),
                ])}
                foot={[
                  "Total",
                  "",
                  "",
                  "",
                  formatCad(report.expenses.statutoryHolidayCents),
                ]}
                cellClass={(j) => {
                  if (j === 0) return "text";
                  if (j === 1 || j === 3) return "muted";
                  if (j === 2 || j === 4) return "num";
                  return undefined;
                }}
              />
            </section>
          )}

          <p className="report-footer">
            Généré depuis la plateforme —{" "}
            {format(new Date(), "d MMM yyyy HH:mm", { locale: fr })}
          </p>
        </div>
      </div>
    </div>
  );
}
