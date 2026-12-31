import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  IndianRupee,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  PayrollRecord,
  StaffProfile,
  TeamUser,
  formatInr,
} from '../types';

interface PayslipsViewProps {
  payrollRecords: PayrollRecord[];
  staffs: TeamUser[];
  staffProfiles: StaffProfile[];
  currentStaff: TeamUser | null;
  canViewAll: boolean;
  onOpenPayrollRun?: () => void;
}

function formatMonthLabel(monthIso: string): string {
  const [y, m] = monthIso.split('-').map(Number);
  if (!y || !m) return monthIso;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function downloadPayslipPdf(
  pr: PayrollRecord,
  profile?: StaffProfile
): void {
  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) return;
  const monthLabel = formatMonthLabel(pr.month);
  const grossEarnings = (pr.earnedSalaryInr || 0) + (pr.incentiveInr || 0);
  const totalDeductions = pr.deductionInr || 0;

  win.document.write(`<!doctype html>
<html>
<head>
  <title>Payslip - ${pr.userName} (${monthLabel})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; line-height: 1.45; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 20px; color: #0f172a; letter-spacing: 0.3px; }
    .sub { font-size: 12px; color: #475569; margin-top: 3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; font-size: 13px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
    th { background: #1e293b; color: #fff; font-weight: 600; }
    .amt { text-align: right; font-weight: 600; }
    .muted { color: #64748b; font-size: 12px; }
    .total { background: #fef3c7; font-weight: 700; font-size: 14px; }
    .note { border: 1px solid #bbf7d0; background: #f0fdf4; color: #166534; padding: 10px 14px; border-radius: 8px; font-size: 12px; margin-top: 8px; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>REVGENPRO SOLUTIONS PVT LTD</h1>
      <div class="sub">GSTIN: 33AANCR4371D1ZF · RGP Solar CRM · Monthly Salary Payslip</div>
      <div class="sub">Regd. Office: No. 14, SGS Adhitya Phase 2, Bedrapalli, Hosur, TN 635126</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div><strong>Pay Period:</strong> ${monthLabel} (${pr.month})</div>
      <div><strong>Payroll Status:</strong> ${pr.status}</div>
    </div>
  </div>

  <div class="grid">
    <div>
      <div><strong>Employee Name:</strong> ${pr.userName}</div>
      <div><strong>Designation / Role:</strong> ${pr.roleName}</div>
      ${profile?.bankAccount ? `<div><strong>Bank A/c:</strong> ${profile.bankAccount}</div>` : ''}
      ${profile?.upiId ? `<div><strong>UPI ID:</strong> ${profile.upiId}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div><strong>Base Monthly Salary:</strong> ${formatInr(pr.monthlySalaryInr)}</div>
      <div><strong>Payment Mode:</strong> ${pr.paymentMode || 'Bank Transfer'}</div>
      <div><strong>Paid Date:</strong> ${pr.paidDate || 'Pending'}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Attendance &amp; Leave Summary</th>
        <th class="amt">Days</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Days in Month</td><td class="amt">${pr.daysInMonth}</td></tr>
      <tr><td>Present Days</td><td class="amt">${pr.presentDays}</td></tr>
      <tr><td>Half Days</td><td class="amt">${pr.halfDays}</td></tr>
      <tr><td>Paid Leave</td><td class="amt">${pr.leaveDays}</td></tr>
      <tr><td>Weekly Offs (Paid)</td><td class="amt">${pr.weeklyOffDays}</td></tr>
      <tr><td>Company Holidays (Paid)</td><td class="amt">${pr.holidayDays ?? 0}</td></tr>
      <tr><td>Absent / Unpaid (LOP)</td><td class="amt">${pr.absentDays}</td></tr>
      <tr class="total"><td>Total Paid Days</td><td class="amt">${pr.paidDays} / ${pr.daysInMonth}</td></tr>
    </tbody>
  </table>

  <table>
    <thead>
      <tr>
        <th>Earnings &amp; Deductions</th>
        <th class="amt">Amount (INR)</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Earned Salary (Pro-rata Paid Days)</td><td class="amt">${formatInr(pr.earnedSalaryInr)}</td></tr>
      <tr><td>Bonus / Solar Incentives</td><td class="amt">${formatInr(pr.incentiveInr)}</td></tr>
      <tr><td><strong>Gross Earnings</strong></td><td class="amt"><strong>${formatInr(grossEarnings)}</strong></td></tr>
      <tr><td>Provident Fund (PF) <span class="muted">— No PF Deducted</span></td><td class="amt">₹0</td></tr>
      <tr><td>Medical Insurance / ESIC <span class="muted">— No Medical Insurance Deducted</span></td><td class="amt">₹0</td></tr>
      <tr><td>Advances / Other Deductions</td><td class="amt">- ${formatInr(totalDeductions)}</td></tr>
      <tr class="total"><td>Net Payable Salary</td><td class="amt">${formatInr(pr.netPayableInr)}</td></tr>
    </tbody>
  </table>

  <div class="note">
    <strong>Deduction Policy:</strong> No Provident Fund (PF) or Medical Insurance is deducted from employee salary. This is a system-generated payslip.
  </div>

  <script>window.onload = () => window.print();</script>
</body>
</html>`);
  win.document.close();
}

export function PayslipsView({
  payrollRecords,
  staffs,
  staffProfiles,
  currentStaff,
  canViewAll,
  onOpenPayrollRun,
}: PayslipsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [selectedUserId, setSelectedUserId] = useState<string>('ALL');

  const profileByUserId = useMemo(() => {
    const map = new Map<string, StaffProfile>();
    for (const p of staffProfiles) {
      map.set(p.userId, p);
    }
    return map;
  }, [staffProfiles]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    payrollRecords.forEach((p) => {
      if (p.month) set.add(p.month);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [payrollRecords]);

  const visiblePayslips = useMemo(() => {
    return payrollRecords
      .filter((pr) => {
        if (!canViewAll && currentStaff && pr.userId !== currentStaff.id) {
          return false;
        }
        if (canViewAll && selectedUserId !== 'ALL' && pr.userId !== selectedUserId) {
          return false;
        }
        if (selectedMonth !== 'ALL' && pr.month !== selectedMonth) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const monthCmp = b.month.localeCompare(a.month);
        if (monthCmp !== 0) return monthCmp;
        return a.userName.localeCompare(b.userName);
      });
  }, [payrollRecords, canViewAll, currentStaff, selectedUserId, selectedMonth]);

  const totalNetShown = useMemo(
    () => visiblePayslips.reduce((sum, p) => sum + (p.netPayableInr || 0), 0),
    [visiblePayslips]
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-amber-600" />
            Monthly Payslips
          </h2>
          <p className="text-xs text-slate-500">
            Download your monthly salary payslip after the payroll run is completed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            No PF or Medical Insurance Deducted
          </span>
          {canViewAll && onOpenPayrollRun && (
            <button
              type="button"
              onClick={onOpenPayrollRun}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Run Payroll in Attendance
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Month:</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Months ({availableMonths.length})</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)} ({m})
                </option>
              ))}
            </select>
          </div>

          {canViewAll && (
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-400" />
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
              >
                <option value="ALL">All Staffs</option>
                {staffs.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.roleName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1">
            Payslips: {visiblePayslips.length}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-amber-800">
            <IndianRupee className="h-3.5 w-3.5" />
            Total Net: {formatInr(totalNetShown)}
          </span>
        </div>
      </div>

      {/* Payslips List */}
      {visiblePayslips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-2 text-sm font-bold text-slate-900">
            No Payslips Available Yet
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Monthly payslips appear here automatically once the payroll run is completed for that month.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {visiblePayslips.map((pr) => {
            const profile = profileByUserId.get(pr.userId);
            return (
              <div
                key={pr.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {formatMonthLabel(pr.month)}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {pr.month}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          pr.status === 'Paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {pr.status === 'Paid' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {pr.status === 'Paid' ? 'Paid' : 'Payroll Generated'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{pr.userName}</span> · {pr.roleName}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      Net Payable
                    </div>
                    <div className="text-base font-extrabold text-emerald-700">
                      {formatInr(pr.netPayableInr)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-[10px] text-slate-500">Paid Days</div>
                    <div className="font-bold text-slate-900">
                      {pr.paidDays} / {pr.daysInMonth}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Earned + Bonus</div>
                    <div className="font-bold text-slate-900">
                      {formatInr((pr.earnedSalaryInr || 0) + (pr.incentiveInr || 0))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">PF / Medical Ins.</div>
                    <div className="font-bold text-emerald-700">₹0 (Nil)</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Other Deductions</div>
                    <div className="font-bold text-rose-600">
                      {formatInr(pr.deductionInr || 0)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                  <div>
                    Mode: <strong className="text-slate-700">{pr.paymentMode || 'Bank Transfer'}</strong>
                    {pr.paidDate ? (
                      <>
                        {' '}
                        · Paid: <strong className="text-slate-700">{pr.paidDate}</strong>
                      </>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => downloadPayslipPdf(pr, profile)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Payslip PDF
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
