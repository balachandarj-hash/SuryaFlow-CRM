import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  IndianRupee,
  RefreshCw,
  Save,
  Settings2,
  UserCheck,
  Users,
  Wallet,
  MapPin,
  Sparkles,
  Trash2,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  CompanyHoliday,
  GpsLocation,
  LeaveRequest,
  PayrollRecord,
  StaffProfile,
  TeamUser,
  WEEKDAY_NAMES,
  WeekdayName,
  formatInr,
  isLeaveAutoApproved,
} from '../types';

interface AttendanceViewProps {
  staffs: TeamUser[];
  staffProfiles: StaffProfile[];
  attendanceRecords: AttendanceRecord[];
  payrollRecords: PayrollRecord[];
  holidays?: CompanyHoliday[];
  leaveRequests?: LeaveRequest[];
  currentStaff?: TeamUser | null;
  isLeaveApprover?: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete?: boolean;
  onSaveStaffProfile: (
    user: TeamUser,
    data: {
      weeklyOffDays: WeekdayName[];
      monthlySalaryInr: number;
      bankAccount?: string;
      upiId?: string;
      notes?: string;
    }
  ) => Promise<void>;
  onSaveAttendance: (
    user: TeamUser,
    date: string,
    data: {
      status: AttendanceStatus;
      checkIn?: string;
      checkOut?: string;
      checkInLocation?: GpsLocation;
      checkOutLocation?: GpsLocation;
      notes?: string;
    }
  ) => Promise<void>;
  onSavePayroll: (
    data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onApplyLeave?: (
    data: Omit<
      LeaveRequest,
      | 'id'
      | 'ownerId'
      | 'status'
      | 'autoApproveAt'
      | 'reviewedBy'
      | 'reviewedAt'
      | 'reviewNotes'
      | 'createdAt'
      | 'updatedAt'
    >
  ) => Promise<void>;
  onReviewLeave?: (
    leave: LeaveRequest,
    decision: 'Approved' | 'Rejected',
    reviewNotes?: string
  ) => Promise<void>;
  onDeleteLeave?: (id: string) => Promise<void>;
  onSaveHoliday?: (date: string, name: string) => Promise<void>;
  onDeleteHoliday?: (id: string) => Promise<void>;
  onSaveShiftHours?: (
    user: TeamUser,
    shiftStart: string,
    shiftEnd: string
  ) => Promise<void>;
  onOpenStaffs: () => void;
}

type AttendanceSubTab = 'daily' | 'monitor' | 'leaves' | 'weekly_offs' | 'payroll';

const STATUS_OPTIONS: {
  value: AttendanceStatus;
  short: string;
  badgeClass: string;
  activeBtnClass: string;
}[] = [
  {
    value: 'Present',
    short: 'P',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-600 shadow-2xs',
  },
  {
    value: 'Half Day',
    short: 'HD',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    activeBtnClass: 'bg-amber-500 text-white border-amber-500 shadow-2xs',
  },
  {
    value: 'Leave',
    short: 'L',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    activeBtnClass: 'bg-blue-600 text-white border-blue-600 shadow-2xs',
  },
  {
    value: 'Weekly Off',
    short: 'WO',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    activeBtnClass: 'bg-indigo-600 text-white border-indigo-600 shadow-2xs',
  },
  {
    value: 'Holiday',
    short: 'H',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    activeBtnClass: 'bg-purple-600 text-white border-purple-600 shadow-2xs',
  },
  {
    value: 'Absent',
    short: 'A',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    activeBtnClass: 'bg-rose-600 text-white border-rose-600 shadow-2xs',
  },
];

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getWeekdayName(dateIso: string): WeekdayName {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return WEEKDAY_NAMES[dt.getDay()] || 'Sunday';
}

function getDaysInMonth(monthIso: string): number {
  const [y, m] = monthIso.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

function shiftDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function AttendanceView({
  staffs,
  staffProfiles,
  attendanceRecords,
  payrollRecords,
  holidays = [],
  leaveRequests = [],
  currentStaff = null,
  isLeaveApprover = false,
  canCreate,
  canEdit,
  canDelete = false,
  onSaveStaffProfile,
  onSaveAttendance,
  onSavePayroll,
  onApplyLeave,
  onReviewLeave,
  onDeleteLeave,
  onSaveHoliday,
  onDeleteHoliday,
  onSaveShiftHours,
  onOpenStaffs,
}: AttendanceViewProps) {
  const [subTab, setSubTab] = useState<AttendanceSubTab>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getTodayIso().slice(0, 7)
  );
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [generatingPayroll, setGeneratingPayroll] = useState(false);
  const [newHolidayDate, setNewHolidayDate] = useState('2027-01-01');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [savingHoliday, setSavingHoliday] = useState(false);

  const [leaveUserId, setLeaveUserId] = useState<string>(
    () => currentStaff?.id || ''
  );
  const [leaveStartDate, setLeaveStartDate] = useState<string>(getTodayIso);
  const [leaveEndDate, setLeaveEndDate] = useState<string>(getTodayIso);
  const [leaveIsPaid, setLeaveIsPaid] = useState<boolean>(true);
  const [leaveReason, setLeaveReason] = useState<string>('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<
    'All' | 'Pending' | 'Approved' | 'Rejected'
  >('All');
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [reviewNotesById, setReviewNotesById] = useState<Record<string, string>>(
    {}
  );

  const pendingLeavesCount = useMemo(
    () =>
      leaveRequests.filter(
        (r) => r.status === 'Pending' && !isLeaveAutoApproved(r)
      ).length,
    [leaveRequests]
  );

  // Local editable drafts for Weekly Offs & Salary
  const [profileDrafts, setProfileDrafts] = useState<
    Record<
      string,
      {
        weeklyOffDays: WeekdayName[];
        monthlySalaryInr: string;
        bankAccount: string;
        upiId: string;
        shiftStart: string;
        shiftEnd: string;
      }
    >
  >({});

  // Local editable drafts for Daily Check-In / Out / Notes
  const [dailyMetaDrafts, setDailyMetaDrafts] = useState<
    Record<string, { checkIn: string; checkOut: string; notes: string }>
  >({});

  // Local editable drafts for Payroll Incentives & Deductions
  const [payrollDrafts, setPayrollDrafts] = useState<
    Record<
      string,
      {
        incentiveInr: string;
        deductionInr: string;
        paymentMode: 'Bank Transfer' | 'UPI' | 'Cash' | 'Cheque';
        notes: string;
      }
    >
  >({});

  const activeStaffs = useMemo(
    () => staffs.filter((u) => u.active),
    [staffs]
  );

  const profileByUserId = useMemo(() => {
    const map = new Map<string, StaffProfile>();
    for (const p of staffProfiles) {
      map.set(p.userId, p);
    }
    return map;
  }, [staffProfiles]);

  const selectedWeekday = useMemo(
    () => getWeekdayName(selectedDate),
    [selectedDate]
  );

  const dayRecordByUserId = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendanceRecords) {
      if (rec.date === selectedDate) {
        map.set(rec.userId, rec);
      }
    }
    return map;
  }, [attendanceRecords, selectedDate]);

  const monthRecordsByUser = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const rec of attendanceRecords) {
      if (rec.date.startsWith(selectedMonth)) {
        const list = map.get(rec.userId) || [];
        list.push(rec);
        map.set(rec.userId, list);
      }
    }
    return map;
  }, [attendanceRecords, selectedMonth]);

  const monthPayrollByUser = useMemo(() => {
    const map = new Map<string, PayrollRecord>();
    for (const pr of payrollRecords) {
      if (pr.month === selectedMonth) {
        map.set(pr.userId, pr);
      }
    }
    return map;
  }, [payrollRecords, selectedMonth]);

  const daysInSelectedMonth = useMemo(
    () => getDaysInMonth(selectedMonth),
    [selectedMonth]
  );

  const holidayByDate = useMemo(() => {
    const map = new Map<string, CompanyHoliday>();
    for (const h of holidays) {
      map.set(h.date, h);
    }
    return map;
  }, [holidays]);

  const selectedHoliday = useMemo(
    () => holidayByDate.get(selectedDate) || null,
    [holidayByDate, selectedDate]
  );

  const getWeeklyOffsForUser = (userId: string): WeekdayName[] => {
    if (profileDrafts[userId]) return profileDrafts[userId].weeklyOffDays;
    return profileByUserId.get(userId)?.weeklyOffDays || ['Sunday'];
  };

  const todayStats = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let leave = 0;
    let weeklyOff = 0;
    let holiday = 0;
    let absent = 0;
    let unmarked = 0;

    for (const st of activeStaffs) {
      const rec = dayRecordByUserId.get(st.id);
      if (!rec) {
        if (selectedHoliday) {
          holiday++;
        } else if (getWeeklyOffsForUser(st.id).includes(selectedWeekday)) {
          weeklyOff++;
        } else {
          unmarked++;
        }
      } else if (rec.status === 'Present') present++;
      else if (rec.status === 'Half Day') halfDay++;
      else if (rec.status === 'Leave') leave++;
      else if (rec.status === 'Weekly Off') weeklyOff++;
      else if (rec.status === 'Holiday') holiday++;
      else if (rec.status === 'Absent') absent++;
    }
    return { present, halfDay, leave, weeklyOff, holiday, absent, unmarked };
  }, [activeStaffs, dayRecordByUserId, selectedHoliday, selectedWeekday, profileDrafts, profileByUserId]);

  const computeMonthlySummary = (userId: string) => {
    const recs = monthRecordsByUser.get(userId) || [];
    const byDate = new Map(recs.map((r) => [r.date, r]));
    const weeklyOffs = getWeeklyOffsForUser(userId);

    let presentDays = 0;
    let halfDays = 0;
    let leaveDays = 0;
    let weeklyOffDays = 0;
    let holidayDays = 0;
    let absentDays = 0;

    for (let day = 1; day <= daysInSelectedMonth; day++) {
      const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
      const r = byDate.get(dateStr);
      if (r) {
        if (r.status === 'Present') presentDays++;
        else if (r.status === 'Half Day') halfDays++;
        else if (r.status === 'Leave') leaveDays++;
        else if (r.status === 'Weekly Off') weeklyOffDays++;
        else if (r.status === 'Holiday') holidayDays++;
        else if (r.status === 'Absent') absentDays++;
      } else if (holidayByDate.has(dateStr)) {
        holidayDays++;
      } else if (weeklyOffs.includes(getWeekdayName(dateStr))) {
        weeklyOffDays++;
      }
    }

    const paidDays =
      presentDays + leaveDays + weeklyOffDays + holidayDays + halfDays * 0.5;
    const markedDays =
      presentDays + halfDays + leaveDays + weeklyOffDays + holidayDays + absentDays;
    const workingMarkedDays = presentDays + halfDays + leaveDays + absentDays;
    const attendancePct =
      workingMarkedDays > 0
        ? Math.round(((presentDays + halfDays * 0.5) / workingMarkedDays) * 100)
        : 0;

    return {
      presentDays,
      halfDays,
      leaveDays,
      weeklyOffDays,
      holidayDays,
      absentDays,
      paidDays,
      markedDays,
      attendancePct: Math.min(100, Math.max(0, attendancePct)),
      records: recs,
    };
  };

  const computeLeaveBalance = (userId: string) => {
    const staff = staffs.find((u) => u.id === userId);
    const todayMonth = getTodayIso().slice(0, 7);
    const refMonth = selectedMonth > todayMonth ? selectedMonth : todayMonth;
    const startMonth =
      staff?.createdAt && staff.createdAt.length >= 7
        ? staff.createdAt.slice(0, 7)
        : todayMonth;
    const [sy, sm] = startMonth.split('-').map(Number);
    const [ry, rm] = refMonth.split('-').map(Number);
    const accruedMonths = Math.max(
      1,
      ((ry || 2026) - (sy || 2026)) * 12 + ((rm || 12) - (sm || 12)) + 1
    );

    const usedPaid = leaveRequests
      .filter(
        (r) =>
          r.userId === userId &&
          (r.status === 'Approved' || isLeaveAutoApproved(r)) &&
          r.isPaidLeave
      )
      .reduce((sum, r) => sum + (r.paidDaysUsed || 0), 0);

    const pendingPaid = leaveRequests
      .filter(
        (r) =>
          r.userId === userId &&
          r.status === 'Pending' &&
          !isLeaveAutoApproved(r) &&
          r.isPaidLeave
      )
      .reduce((sum, r) => sum + (r.paidDaysUsed || 0), 0);

    const availablePaid = Math.max(0, accruedMonths - usedPaid);
    return {
      accruedPaid: accruedMonths,
      usedPaid,
      pendingPaid,
      availablePaid,
    };
  };

  const countWorkingLeaveDays = (
    userId: string,
    startDate: string,
    endDate: string
  ): number => {
    if (!startDate || !endDate || endDate < startDate) return 0;
    const weeklyOffs = getWeeklyOffsForUser(userId);
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ey, em, ed] = endDate.split('-').map(Number);
    const cur = new Date(sy, (sm || 1) - 1, sd || 1);
    const end = new Date(ey, (em || 1) - 1, ed || 1);
    let count = 0;
    let guard = 0;
    while (cur <= end && guard < 62) {
      const dateStr = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(cur.getDate()).padStart(2, '0')}`;
      const weekday = getWeekdayName(dateStr);
      if (!holidayByDate.has(dateStr) && !weeklyOffs.includes(weekday)) {
        count++;
      }
      cur.setDate(cur.getDate() + 1);
      guard++;
    }
    return count;
  };

  const getSalaryForUser = (userId: string): number => {
    if (profileDrafts[userId]) {
      return Number(profileDrafts[userId].monthlySalaryInr) || 0;
    }
    return profileByUserId.get(userId)?.monthlySalaryInr || 0;
  };

  const handleGenerateAllPayrolls = async () => {
    if (!canCreate && !canEdit) return;
    setGeneratingPayroll(true);
    try {
      for (const staff of activeStaffs) {
        const summary = computeMonthlySummary(staff.id);
        const profile = profileByUserId.get(staff.id);
        const monthlySalaryInr = profile?.monthlySalaryInr || 0;
        const earnedSalaryInr =
          daysInSelectedMonth > 0
            ? Math.round((monthlySalaryInr / daysInSelectedMonth) * summary.paidDays)
            : 0;
        const existing = monthPayrollByUser.get(staff.id);
        const incentiveInr = existing?.incentiveInr || 0;
        const deductionInr = existing?.deductionInr || 0;
        const netPayableInr = Math.max(
          0,
          earnedSalaryInr + incentiveInr - deductionInr
        );

        await onSavePayroll(
          {
            userId: staff.id,
            userName: staff.name,
            roleName: staff.roleName,
            month: selectedMonth,
            daysInMonth: daysInSelectedMonth,
            presentDays: summary.presentDays,
            halfDays: summary.halfDays,
            leaveDays: summary.leaveDays,
            weeklyOffDays: summary.weeklyOffDays,
            holidayDays: summary.holidayDays,
            absentDays: summary.absentDays,
            paidDays: summary.paidDays,
            monthlySalaryInr,
            earnedSalaryInr,
            incentiveInr,
            deductionInr,
            netPayableInr,
            status: existing?.status || 'Pending',
            paymentMode: existing?.paymentMode || 'Bank Transfer',
            paidDate: existing?.paidDate,
            notes: existing?.notes,
          },
          existing?.id
        );
      }
    } finally {
      setGeneratingPayroll(false);
    }
  };

  const handleDownloadPayslip = (pr: PayrollRecord) => {
    const win = window.open('', '_blank', 'width=820,height=900');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
<head>
  <title>Payslip - ${pr.userName} (${pr.month})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 20px; color: #0f172a; }
    .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
    th { background: #1e293b; color: #fff; font-weight: 600; }
    .amt { text-align: right; font-weight: 600; }
    .total { background: #fef3c7; font-weight: 700; font-size: 14px; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>REVGENPRO SOLUTIONS PVT LTD</h1>
      <div class="sub">RGP Solar CRM · Staff Salary Payslip</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div><strong>Pay Period:</strong> ${pr.month}</div>
      <div><strong>Status:</strong> ${pr.status}</div>
    </div>
  </div>
  <div class="grid">
    <div><strong>Employee:</strong> ${pr.userName}<br/><strong>Role:</strong> ${pr.roleName}</div>
    <div style="text-align:right;"><strong>Payment Mode:</strong> ${pr.paymentMode || 'Bank Transfer'}<br/><strong>Paid Date:</strong> ${pr.paidDate || 'Pending'}</div>
  </div>
  <table>
    <thead><tr><th>Attendance Summary</th><th class="amt">Days</th></tr></thead>
    <tbody>
      <tr><td>Days in Month</td><td class="amt">${pr.daysInMonth}</td></tr>
      <tr><td>Present Days</td><td class="amt">${pr.presentDays}</td></tr>
      <tr><td>Half Days</td><td class="amt">${pr.halfDays}</td></tr>
      <tr><td>Paid Leave</td><td class="amt">${pr.leaveDays}</td></tr>
      <tr><td>Weekly Offs</td><td class="amt">${pr.weeklyOffDays}</td></tr>
      <tr><td>Absent Days</td><td class="amt">${pr.absentDays}</td></tr>
      <tr class="total"><td>Total Paid Days</td><td class="amt">${pr.paidDays}</td></tr>
    </tbody>
  </table>
  <table>
    <thead><tr><th>Salary Component</th><th class="amt">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Monthly Base Salary</td><td class="amt">${formatInr(pr.monthlySalaryInr)}</td></tr>
      <tr><td>Earned Salary (Pro-rata Paid Days)</td><td class="amt">${formatInr(pr.earnedSalaryInr)}</td></tr>
      <tr><td>Bonus / Solar Incentives</td><td class="amt">${formatInr(pr.incentiveInr)}</td></tr>
      <tr><td>Deductions / Advances</td><td class="amt">- ${formatInr(pr.deductionInr)}</td></tr>
      <tr class="total"><td>Net Payable Salary</td><td class="amt">${formatInr(pr.netPayableInr)}</td></tr>
    </tbody>
  </table>
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  const totalMonthPayroll = useMemo(
    () =>
      payrollRecords
        .filter((p) => p.month === selectedMonth)
        .reduce((s, p) => s + (p.netPayableInr || 0), 0),
    [payrollRecords, selectedMonth]
  );

  return (
    <div className="space-y-4">
      {/* Header & Sub-navigation */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-amber-600" />
            Staff Attendance, Weekly Offs &amp; Payroll
          </h2>
          <p className="text-xs text-slate-500">
            Staff list is synced from Staffs. Mark daily attendance, configure weekly offs, monitor monthly presence, and process payroll.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('daily')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'daily'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Mark Attendance
          </button>
          <button
            type="button"
            onClick={() => setSubTab('monitor')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'monitor'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Monitor
          </button>
          <button
            type="button"
            onClick={() => setSubTab('leaves')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'leaves'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarOff className="h-3.5 w-3.5" />
            Leaves
            {pendingLeavesCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {pendingLeavesCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('weekly_offs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'weekly_offs'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            Weekly Offs, Holidays &amp; Salary
          </button>
          <button
            type="button"
            onClick={() => setSubTab('payroll')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'payroll'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            Payroll
          </button>
        </div>
      </div>

      {activeStaffs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-2 text-sm font-bold text-slate-900">
            No Active Staffs Found
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Add your team members in the Staffs module first to mark attendance, assign weekly offs, and run payroll.
          </p>
          <button
            type="button"
            onClick={onOpenStaffs}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <Users className="h-4 w-4" />
            Go to Staffs
          </button>
        </div>
      ) : null}

      {/* SUB-TAB 1: DAILY ATTENDANCE */}
      {activeStaffs.length > 0 && subTab === 'daily' && (
        <div className="space-y-4">
          {/* Date Controls & Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateIso(d, -1))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                title="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800"
              />
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateIso(d, 1))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                title="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(getTodayIso())}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Today
              </button>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 border border-amber-200">
                {selectedWeekday}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedHoliday && (
                <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-800">
                  <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                  Holiday: {selectedHoliday.name} (Auto-Paid · No Marking Needed)
                </span>
              )}
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                Present: {todayStats.present}
              </span>
              {todayStats.holiday > 0 && (
                <span className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700">
                  Holiday: {todayStats.holiday}
                </span>
              )}
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                Weekly Off: {todayStats.weeklyOff}
              </span>
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                Absent: {todayStats.absent}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                Unmarked: {todayStats.unmarked}
              </span>
            </div>
          </div>

          {/* Staff Daily Register */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {activeStaffs.map((staff) => {
              const rec = dayRecordByUserId.get(staff.id);
              const weeklyOffs = getWeeklyOffsForUser(staff.id);
              const isScheduledOff = weeklyOffs.includes(selectedWeekday);
              const meta = dailyMetaDrafts[staff.id] || {
                checkIn: rec?.checkIn || staff.shiftStart || '09:30',
                checkOut: rec?.checkOut || staff.shiftEnd || '18:30',
                notes: rec?.notes || '',
              };

              return (
                <div
                  key={staff.id}
                  className={`rounded-2xl border bg-white p-4 shadow-2xs transition ${
                    selectedHoliday
                      ? 'border-purple-200 bg-purple-50/20'
                      : isScheduledOff
                      ? 'border-indigo-200 bg-indigo-50/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {staff.name}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {staff.roleName}
                        </span>
                        {selectedHoliday ? (
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-bold text-purple-700">
                            {selectedHoliday.name}
                          </span>
                        ) : isScheduledOff ? (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            Weekly Off Day
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        Weekly Off: {weeklyOffs.length > 0 ? weeklyOffs.join(', ') : 'None'} · {staff.phone || staff.email}
                      </div>
                      {!rec && (selectedHoliday || isScheduledOff) && (
                        <div className="mt-1 text-[11px] font-medium text-slate-500">
                          Marking not necessary — automatically counted as paid{' '}
                          {selectedHoliday ? 'Holiday' : 'Weekly Off'}.
                        </div>
                      )}
                    </div>

                    {rec ? (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          STATUS_OPTIONS.find((s) => s.value === rec.status)
                            ?.badgeClass || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {rec.status}
                      </span>
                    ) : selectedHoliday ? (
                      <span className="rounded-full border border-purple-200 bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-800">
                        Auto: Holiday
                      </span>
                    ) : isScheduledOff ? (
                      <span className="rounded-full border border-indigo-200 bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                        Auto: Weekly Off
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                        Not Marked
                      </span>
                    )}
                  </div>

                  {/* Quick Status Buttons */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map((opt) => {
                      const isActive = rec?.status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={
                            (!canCreate && !canEdit) ||
                            savingKey === `${staff.id}_${opt.value}`
                          }
                          onClick={async () => {
                            setSavingKey(`${staff.id}_${opt.value}`);
                            try {
                              await onSaveAttendance(staff, selectedDate, {
                                status: opt.value,
                                checkIn: meta.checkIn,
                                checkOut: meta.checkOut,
                                notes: meta.notes,
                              });
                            } finally {
                              setSavingKey(null);
                            }
                          }}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            isActive
                              ? opt.activeBtnClass
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {opt.value}
                        </button>
                      );
                    })}
                  </div>

                  {/* Check-In / Check-Out / Notes */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-1 text-xs text-slate-600">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="time"
                        value={meta.checkIn}
                        onChange={(e) =>
                          setDailyMetaDrafts((prev) => ({
                            ...prev,
                            [staff.id]: { ...meta, checkIn: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                      <span>to</span>
                      <input
                        type="time"
                        value={meta.checkOut}
                        onChange={(e) =>
                          setDailyMetaDrafts((prev) => ({
                            ...prev,
                            [staff.id]: { ...meta, checkOut: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Shift / site note..."
                      value={meta.notes}
                      onChange={(e) =>
                        setDailyMetaDrafts((prev) => ({
                          ...prev,
                          [staff.id]: { ...meta, notes: e.target.value },
                        }))
                      }
                      className="min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                    />
                    {(canCreate || canEdit) && rec && (
                      <button
                        type="button"
                        disabled={savingKey === `${staff.id}_meta`}
                        onClick={async () => {
                          setSavingKey(`${staff.id}_meta`);
                          try {
                            await onSaveAttendance(staff, selectedDate, {
                              status: rec.status,
                              checkIn: meta.checkIn,
                              checkOut: meta.checkOut,
                              notes: meta.notes,
                            });
                          } finally {
                            setSavingKey(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Save className="h-3 w-3" />
                        Save
                      </button>
                    )}
                  </div>

                  {(rec?.checkInLocation || rec?.checkOutLocation) && (
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-blue-700">
                      {rec.checkInLocation && (
                        <a
                          href={`https://maps.google.com/?q=${rec.checkInLocation.lat},${rec.checkInLocation.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium hover:underline"
                        >
                          <MapPin className="h-3 w-3" />
                          In GPS: {rec.checkInLocation.lat.toFixed(4)}, {rec.checkInLocation.lng.toFixed(4)}
                        </a>
                      )}
                      {rec.checkOutLocation && (
                        <a
                          href={`https://maps.google.com/?q=${rec.checkOutLocation.lat},${rec.checkOutLocation.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium hover:underline"
                        >
                          <MapPin className="h-3 w-3" />
                          Out GPS: {rec.checkOutLocation.lat.toFixed(4)}, {rec.checkOutLocation.lng.toFixed(4)}
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: MONITOR ATTENDANCE */}
      {activeStaffs.length > 0 && subTab === 'monitor' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">
                Monitoring Month:
              </span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800"
              />
              <span className="text-xs text-slate-500">
                ({daysInSelectedMonth} days)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">P = Present</span>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">HD = Half Day</span>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-blue-800">L = Paid Leave</span>
              <span className="rounded bg-indigo-100 px-2 py-0.5 text-indigo-800">WO = Weekly Off</span>
              <span className="rounded bg-purple-100 px-2 py-0.5 text-purple-800">H = Holiday</span>
              <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-800">A = Absent</span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Staff</th>
                  <th className="px-3 py-3">Weekly Off</th>
                  <th className="px-3 py-3 text-center">Present</th>
                  <th className="px-3 py-3 text-center">Half Day</th>
                  <th className="px-3 py-3 text-center">Leave</th>
                  <th className="px-3 py-3 text-center">Weekly Offs</th>
                  <th className="px-3 py-3 text-center">Holiday</th>
                  <th className="px-3 py-3 text-center">Absent</th>
                  <th className="px-3 py-3 text-center">Paid Days</th>
                  <th className="px-3 py-3 text-center">Attendance %</th>
                  <th className="px-4 py-3 text-right">Daily Grid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeStaffs.map((staff) => {
                  const sum = computeMonthlySummary(staff.id);
                  const weeklyOffs = getWeeklyOffsForUser(staff.id);
                  const isExpanded = expandedUserId === staff.id;
                  const byDate = new Map(sum.records.map((r) => [r.date, r]));

                  return (
                    <>
                      <tr key={staff.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{staff.name}</div>
                          <div className="text-[11px] text-slate-500">{staff.roleName}</div>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {weeklyOffs.length > 0 ? weeklyOffs.join(', ') : '—'}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-emerald-700">
                          {sum.presentDays}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-amber-700">
                          {sum.halfDays}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-blue-700">
                          {sum.leaveDays}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-indigo-700">
                          {sum.weeklyOffDays}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-purple-700">
                          {sum.holidayDays}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-rose-700">
                          {sum.absentDays}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-slate-900">
                          {sum.paidDays}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-800">
                            {sum.attendancePct}%
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUserId((cur) =>
                                cur === staff.id ? null : staff.id
                              )
                            }
                            className="text-xs font-semibold text-amber-700 hover:underline"
                          >
                            {isExpanded ? 'Hide Calendar' : 'View Calendar'}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr key={`${staff.id}_cal`} className="bg-slate-50/70">
                          <td colSpan={11} className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {Array.from(
                                { length: daysInSelectedMonth },
                                (_, i) => i + 1
                              ).map((dayNum) => {
                                const dateStr = `${selectedMonth}-${String(
                                  dayNum
                                ).padStart(2, '0')}`;
                                const rec = byDate.get(dateStr);
                                const holiday = holidayByDate.get(dateStr);
                                const isAutoWeeklyOff =
                                  !holiday && weeklyOffs.includes(getWeekdayName(dateStr));
                                const effectiveStatus: AttendanceStatus | undefined =
                                  rec?.status ??
                                  (holiday
                                    ? 'Holiday'
                                    : isAutoWeeklyOff
                                    ? 'Weekly Off'
                                    : undefined);
                                const opt = STATUS_OPTIONS.find(
                                  (o) => o.value === effectiveStatus
                                );
                                const titleText = rec
                                  ? `${dateStr}: ${rec.status}`
                                  : holiday
                                  ? `${dateStr}: Holiday (${holiday.name}) · Auto`
                                  : isAutoWeeklyOff
                                  ? `${dateStr}: Weekly Off · Auto`
                                  : `${dateStr}: Unmarked`;
                                return (
                                  <div
                                    key={dateStr}
                                    title={titleText}
                                    className={`flex h-9 w-9 flex-col items-center justify-center rounded-lg border text-[10px] font-bold ${
                                      opt
                                        ? opt.badgeClass
                                        : 'border-slate-200 bg-white text-slate-400'
                                    }`}
                                  >
                                    <span>{dayNum}</span>
                                    <span className="text-[9px]">
                                      {opt ? opt.short : '—'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: WEEKLY OFFS, HOLIDAYS & SALARY SETUP */}
      {activeStaffs.length > 0 && subTab === 'weekly_offs' && (
        <div className="space-y-4">
          {/* Company Holidays (2027) */}
          <div className="rounded-2xl border border-purple-200 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-purple-600" />
                  Company Holidays ({holidays.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Paid company holidays for staffs. Auto-seeded with 2027 Holidays and editable anytime.
                </p>
              </div>
              {(canCreate || canEdit) && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-800"
                  />
                  <input
                    type="text"
                    placeholder="Holiday name (e.g. Pongal)"
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                    className="h-8 min-w-[180px] rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800"
                  />
                  <button
                    type="button"
                    disabled={savingHoliday || !newHolidayDate || !newHolidayName.trim() || !onSaveHoliday}
                    onClick={async () => {
                      if (!newHolidayDate || !newHolidayName.trim() || !onSaveHoliday) return;
                      setSavingHoliday(true);
                      try {
                        await onSaveHoliday(newHolidayDate, newHolidayName.trim());
                        setNewHolidayDate('');
                        setNewHolidayName('');
                      } finally {
                        setSavingHoliday(false);
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-purple-600 px-3 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {savingHoliday ? 'Adding...' : 'Add Holiday'}
                  </button>
                </div>
              )}
            </div>

            {holidays.length === 0 ? (
              <p className="text-xs text-slate-500">No holidays configured yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[...holidays]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-purple-100 bg-purple-50/50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {h.name}
                        </div>
                        <div className="text-[11px] font-medium text-purple-700">
                          {h.date} · {getWeekdayName(h.date)}
                        </div>
                      </div>
                      {canDelete && onDeleteHoliday && (
                        <button
                          type="button"
                          onClick={() => onDeleteHoliday(h.id)}
                          title="Remove holiday"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeStaffs.map((staff) => {
            const existing = profileByUserId.get(staff.id);
            const draft = profileDrafts[staff.id] || {
              weeklyOffDays: existing?.weeklyOffDays || ['Sunday'],
              monthlySalaryInr: String(existing?.monthlySalaryInr ?? 18000),
              bankAccount: existing?.bankAccount || '',
              upiId: existing?.upiId || '',
              shiftStart: staff.shiftStart || '09:30',
              shiftEnd: staff.shiftEnd || '18:30',
            };

            const toggleDay = (day: WeekdayName) => {
              const next = draft.weeklyOffDays.includes(day)
                ? draft.weeklyOffDays.filter((d) => d !== day)
                : [...draft.weeklyOffDays, day];
              setProfileDrafts((prev) => ({
                ...prev,
                [staff.id]: { ...draft, weeklyOffDays: next },
              }));
            };

            return (
              <div
                key={staff.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {staff.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {staff.roleName} · {staff.email}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    {formatInr(Number(draft.monthlySalaryInr) || 0)}/mo
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Shift Start Time
                    </label>
                    <input
                      type="time"
                      value={draft.shiftStart}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [staff.id]: { ...draft, shiftStart: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Shift End Time
                    </label>
                    <input
                      type="time"
                      value={draft.shiftEnd}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [staff.id]: { ...draft, shiftEnd: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Weekly Off Day(s)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_NAMES.map((day) => {
                      const active = draft.weeklyOffDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Monthly Salary (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draft.monthlySalaryInr}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [staff.id]: {
                            ...draft,
                            monthlySalaryInr: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Bank Account / IFSC
                    </label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={draft.bankAccount}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [staff.id]: { ...draft, bankAccount: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      UPI ID
                    </label>
                    <input
                      type="text"
                      placeholder="name@upi"
                      value={draft.upiId}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [staff.id]: { ...draft, upiId: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {(canCreate || canEdit) && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={savingKey === `profile_${staff.id}`}
                      onClick={async () => {
                        setSavingKey(`profile_${staff.id}`);
                        try {
                          await onSaveStaffProfile(staff, {
                            weeklyOffDays: draft.weeklyOffDays,
                            monthlySalaryInr: Math.max(
                              0,
                              Number(draft.monthlySalaryInr) || 0
                            ),
                            bankAccount: draft.bankAccount,
                            upiId: draft.upiId,
                          });
                          if (onSaveShiftHours) {
                            await onSaveShiftHours(
                              staff,
                              draft.shiftStart || '09:30',
                              draft.shiftEnd || '18:30'
                            );
                          }
                        } finally {
                          setSavingKey(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingKey === `profile_${staff.id}`
                        ? 'Saving...'
                        : 'Save Staff Settings'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PAYROLL */}
      {activeStaffs.length > 0 && subTab === 'payroll' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Payroll Month:
                </span>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800"
                />
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <IndianRupee className="h-3.5 w-3.5" />
                Total Month Payroll: {formatInr(totalMonthPayroll)}
              </div>
            </div>

            {(canCreate || canEdit) && (
              <button
                type="button"
                disabled={generatingPayroll}
                onClick={handleGenerateAllPayrolls}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${generatingPayroll ? 'animate-spin' : ''}`}
                />
                {generatingPayroll
                  ? 'Calculating...'
                  : 'Generate / Sync Payroll from Attendance'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {activeStaffs.map((staff) => {
              const pr = monthPayrollByUser.get(staff.id);
              const summary = computeMonthlySummary(staff.id);
              const baseSalary = getSalaryForUser(staff.id);
              const earnedSalary = pr
                ? pr.earnedSalaryInr
                : daysInSelectedMonth > 0
                ? Math.round((baseSalary / daysInSelectedMonth) * summary.paidDays)
                : 0;

              const draft = payrollDrafts[staff.id] || {
                incentiveInr: String(pr?.incentiveInr ?? 0),
                deductionInr: String(pr?.deductionInr ?? 0),
                paymentMode: pr?.paymentMode || 'Bank Transfer',
                notes: pr?.notes || '',
              };

              const inc = Math.max(0, Number(draft.incentiveInr) || 0);
              const ded = Math.max(0, Number(draft.deductionInr) || 0);
              const netPayable = Math.max(0, earnedSalary + inc - ded);

              const savePayrollRow = async (markPaid: boolean) => {
                setSavingKey(`payroll_${staff.id}_${markPaid ? 'paid' : 'save'}`);
                try {
                  await onSavePayroll(
                    {
                      userId: staff.id,
                      userName: staff.name,
                      roleName: staff.roleName,
                      month: selectedMonth,
                      daysInMonth: daysInSelectedMonth,
                      presentDays: pr?.presentDays ?? summary.presentDays,
                      halfDays: pr?.halfDays ?? summary.halfDays,
                      leaveDays: pr?.leaveDays ?? summary.leaveDays,
                      weeklyOffDays: pr?.weeklyOffDays ?? summary.weeklyOffDays,
                      holidayDays: pr?.holidayDays ?? summary.holidayDays,
                      absentDays: pr?.absentDays ?? summary.absentDays,
                      paidDays: pr?.paidDays ?? summary.paidDays,
                      monthlySalaryInr: pr?.monthlySalaryInr ?? baseSalary,
                      earnedSalaryInr: earnedSalary,
                      incentiveInr: inc,
                      deductionInr: ded,
                      netPayableInr: netPayable,
                      status: markPaid ? 'Paid' : pr?.status || 'Pending',
                      paymentMode: draft.paymentMode,
                      paidDate: markPaid
                        ? getTodayIso()
                        : pr?.paidDate,
                      notes: draft.notes,
                    },
                    pr?.id
                  );
                } finally {
                  setSavingKey(null);
                }
              };

              return (
                <div
                  key={staff.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {staff.name}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {staff.roleName}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        Base: {formatInr(baseSalary)} · Paid Days:{' '}
                        <strong>{summary.paidDays}</strong>/{daysInSelectedMonth} (P:{summary.presentDays}, WO:{summary.weeklyOffDays}, L:{summary.leaveDays}, HD:{summary.halfDays})
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        pr?.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {pr?.status || 'Draft'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                      <div className="text-[10px] text-slate-500">Earned Salary</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {formatInr(earnedSalary)}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Incentive / Bonus (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.incentiveInr}
                        onChange={(e) =>
                          setPayrollDrafts((prev) => ({
                            ...prev,
                            [staff.id]: { ...draft, incentiveInr: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Deduction / Adv (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.deductionInr}
                        onChange={(e) =>
                          setPayrollDrafts((prev) => ({
                            ...prev,
                            [staff.id]: { ...draft, deductionInr: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-2.5 border border-emerald-200">
                      <div className="text-[10px] text-emerald-700 font-semibold">
                        Net Payable
                      </div>
                      <div className="font-bold text-emerald-900 mt-0.5">
                        {formatInr(netPayable)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center gap-2">
                      <select
                        value={draft.paymentMode}
                        onChange={(e) =>
                          setPayrollDrafts((prev) => ({
                            ...prev,
                            [staff.id]: {
                              ...draft,
                              paymentMode: e.target.value as
                                | 'Bank Transfer'
                                | 'UPI'
                                | 'Cash'
                                | 'Cheque',
                            },
                          }))
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium"
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                      </select>
                      {pr && (
                        <button
                          type="button"
                          onClick={() => handleDownloadPayslip(pr)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-3 w-3" />
                          Payslip PDF
                        </button>
                      )}
                    </div>

                    {(canCreate || canEdit) && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingKey === `payroll_${staff.id}_save`}
                          onClick={() => savePayrollRow(false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Save className="h-3 w-3" />
                          Save
                        </button>
                        {pr?.status !== 'Paid' && (
                          <button
                            type="button"
                            disabled={savingKey === `payroll_${staff.id}_paid`}
                            onClick={() => savePayrollRow(true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Mark Paid
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 5: LEAVES & APPROVALS */}
      {subTab === 'leaves' && (() => {
        const effectiveLeaveUserId =
          isLeaveApprover || canCreate || canEdit
            ? leaveUserId || currentStaff?.id || activeStaffs[0]?.id || ''
            : currentStaff?.id || activeStaffs[0]?.id || '';
        const selectedLeaveStaff =
          activeStaffs.find((s) => s.id === effectiveLeaveUserId) ||
          currentStaff ||
          activeStaffs[0] ||
          null;
        const leaveBalance = selectedLeaveStaff
          ? computeLeaveBalance(selectedLeaveStaff.id)
          : { accruedPaid: 1, usedPaid: 0, pendingPaid: 0, availablePaid: 1 };
        const requestedWorkingDays = selectedLeaveStaff
          ? countWorkingLeaveDays(
              selectedLeaveStaff.id,
              leaveStartDate,
              leaveEndDate
            )
          : 0;
        const estimatedPaidUsed = leaveIsPaid
          ? Math.min(requestedWorkingDays, leaveBalance.availablePaid)
          : 0;
        const estimatedUnpaidDays = Math.max(
          0,
          requestedWorkingDays - estimatedPaidUsed
        );

        const visibleLeaves = leaveRequests
          .filter((req) => {
            const effectiveStatus = isLeaveAutoApproved(req)
              ? 'Approved'
              : req.status;
            if (leaveStatusFilter !== 'All' && effectiveStatus !== leaveStatusFilter) {
              return false;
            }
            if (!isLeaveApprover && !canEdit && currentStaff) {
              return req.userId === currentStaff.id;
            }
            return true;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        return (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Apply for Leave */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <CalendarOff className="h-4 w-4 text-amber-600" />
                  Apply for Leave
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  1 paid leave is credited every month and accumulates if unused. Approvals are handled by Administrator Balachandar (auto-approved after 3 days if pending).
                </p>
              </div>

              {/* Balance Card */}
              <div className="grid grid-cols-4 gap-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-center">
                <div>
                  <div className="text-[10px] font-semibold uppercase text-blue-700">
                    Accrued
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {leaveBalance.accruedPaid}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-600">
                    Used
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {leaveBalance.usedPaid}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-amber-700">
                    Pending
                  </div>
                  <div className="text-base font-bold text-amber-700">
                    {leaveBalance.pendingPaid}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-emerald-700">
                    Available
                  </div>
                  <div className="text-base font-bold text-emerald-700">
                    {leaveBalance.availablePaid}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Staff Member
                  </label>
                  <select
                    value={effectiveLeaveUserId}
                    disabled={!isLeaveApprover && !canCreate && !canEdit}
                    onChange={(e) => setLeaveUserId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 disabled:bg-slate-50"
                  >
                    {activeStaffs.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.roleName})
                      </option>
                    ))}
                    {selectedLeaveStaff &&
                      !activeStaffs.some((s) => s.id === selectedLeaveStaff.id) && (
                        <option value={selectedLeaveStaff.id}>
                          {selectedLeaveStaff.name} ({selectedLeaveStaff.roleName})
                        </option>
                      )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={leaveStartDate}
                      onChange={(e) => {
                        setLeaveStartDate(e.target.value);
                        if (leaveEndDate < e.target.value) {
                          setLeaveEndDate(e.target.value);
                        }
                      }}
                      className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      To Date
                    </label>
                    <input
                      type="date"
                      min={leaveStartDate}
                      value={leaveEndDate}
                      onChange={(e) => setLeaveEndDate(e.target.value)}
                      className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-700">
                    <span>Working Leave Days (excl. Holidays &amp; Weekly Offs):</span>
                    <span className="font-bold text-slate-900">
                      {requestedWorkingDays} day{requestedWorkingDays === 1 ? '' : 's'}
                    </span>
                  </div>
                  {requestedWorkingDays > 0 && (
                    <div className="mt-1 text-[11px] text-slate-600">
                      Breakdown:{' '}
                      <span className="font-semibold text-emerald-700">
                        {estimatedPaidUsed} Paid
                      </span>
                      {estimatedUnpaidDays > 0 && (
                        <>
                          {' '}
                          +{' '}
                          <span className="font-semibold text-rose-600">
                            {estimatedUnpaidDays} Unpaid (LOP)
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leaveIsPaid}
                    onChange={(e) => setLeaveIsPaid(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-600"
                  />
                  Use accumulated Paid Leave balance ({leaveBalance.availablePaid} available)
                </label>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Reason
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Enter reason for leave..."
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <button
                  type="button"
                  disabled={
                    submittingLeave ||
                    !onApplyLeave ||
                    !selectedLeaveStaff ||
                    requestedWorkingDays <= 0 ||
                    !leaveReason.trim()
                  }
                  onClick={async () => {
                    if (
                      !onApplyLeave ||
                      !selectedLeaveStaff ||
                      requestedWorkingDays <= 0 ||
                      !leaveReason.trim()
                    ) {
                      return;
                    }
                    setSubmittingLeave(true);
                    try {
                      await onApplyLeave({
                        userId: selectedLeaveStaff.id,
                        userName: selectedLeaveStaff.name,
                        roleName: selectedLeaveStaff.roleName,
                        startDate: leaveStartDate,
                        endDate: leaveEndDate,
                        daysCount: requestedWorkingDays,
                        isPaidLeave: leaveIsPaid && estimatedPaidUsed > 0,
                        paidDaysUsed: estimatedPaidUsed,
                        reason: leaveReason.trim(),
                      });
                      setLeaveReason('');
                    } finally {
                      setSubmittingLeave(false);
                    }
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {submittingLeave ? 'Submitting...' : 'Submit Leave Application'}
                </button>
              </div>
            </div>

            {/* Leave Requests & Approvals */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Leave Requests &amp; Approvals
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Approver: <span className="font-semibold text-slate-700">Administrator Balachandar</span> · Auto-approved after 3 days if pending.
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                  {(['All', 'Pending', 'Approved', 'Rejected'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setLeaveStatusFilter(st)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          leaveStatusFilter === st
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              {visibleLeaves.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  No leave requests found.
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleLeaves.map((req) => {
                    const autoApproved = isLeaveAutoApproved(req);
                    const effectiveStatus = autoApproved ? 'Approved' : req.status;
                    const deadlineMs = req.autoApproveAt
                      ? new Date(req.autoApproveAt).getTime()
                      : new Date(req.createdAt).getTime() + 3 * 24 * 60 * 60 * 1000;
                    const remainingMs = Math.max(0, deadlineMs - Date.now());
                    const remDays = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
                    const remHours = Math.floor(
                      (remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)
                    );

                    return (
                      <div
                        key={req.id}
                        className="rounded-xl border border-slate-200 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {req.userName}
                              </span>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {req.roleName}
                              </span>
                              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                {req.startDate === req.endDate
                                  ? req.startDate
                                  : `${req.startDate} → ${req.endDate}`}{' '}
                                ({req.daysCount}d)
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-700">{req.reason}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span>
                                Paid: <strong className="text-emerald-700">{req.paidDaysUsed}d</strong>
                                {req.daysCount - req.paidDaysUsed > 0 && (
                                  <>
                                    {' '}
                                    · LOP:{' '}
                                    <strong className="text-rose-600">
                                      {req.daysCount - req.paidDaysUsed}d
                                    </strong>
                                  </>
                                )}
                              </span>
                              {effectiveStatus === 'Pending' && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  <Clock className="h-3 w-3" />
                                  Auto-approves in {remDays}d {remHours}h
                                </span>
                              )}
                              {(req.reviewedBy || autoApproved) && (
                                <span className="text-[11px] text-slate-500">
                                  · {autoApproved ? 'Auto-Approved (3-Day SLA)' : req.reviewedBy}
                                </span>
                              )}
                            </div>
                            {req.reviewNotes && (
                              <div className="mt-1 text-[11px] italic text-slate-500">
                                Note: {req.reviewNotes}
                              </div>
                            )}
                          </div>

                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              effectiveStatus === 'Approved'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : effectiveStatus === 'Rejected'
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {autoApproved ? 'Auto-Approved' : effectiveStatus}
                          </span>
                        </div>

                        {req.status === 'Pending' && !autoApproved && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            {isLeaveApprover && onReviewLeave ? (
                              <div className="flex flex-1 flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  placeholder="Approval / rejection note (optional)"
                                  value={reviewNotesById[req.id] || ''}
                                  onChange={(e) =>
                                    setReviewNotesById((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  className="min-w-[160px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={savingKey === `leave_${req.id}`}
                                  onClick={async () => {
                                    setSavingKey(`leave_${req.id}`);
                                    try {
                                      await onReviewLeave(
                                        req,
                                        'Approved',
                                        reviewNotesById[req.id]
                                      );
                                    } finally {
                                      setSavingKey(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={savingKey === `leave_${req.id}`}
                                  onClick={async () => {
                                    setSavingKey(`leave_${req.id}`);
                                    try {
                                      await onReviewLeave(
                                        req,
                                        'Rejected',
                                        reviewNotesById[req.id]
                                      );
                                    } finally {
                                      setSavingKey(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                Awaiting Administrator Balachandar&apos;s approval
                              </span>
                            )}

                            {onDeleteLeave &&
                              (isLeaveApprover || req.userId === currentStaff?.id) && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteLeave(req.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Cancel
                                </button>
                              )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
