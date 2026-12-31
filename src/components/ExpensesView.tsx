import { useMemo, useState } from 'react';
import {
  IndianRupee,
  Plus,
  Search,
  Trash2,
  Edit3,
  X,
  Wallet,
  HardHat,
  Car,
  Calendar,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MiscExpense,
  SolarLead,
  TeamUser,
  formatInr,
} from '../types';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface ExpensesViewProps {
  expenses: MiscExpense[];
  leads: SolarLead[];
  staffs: TeamUser[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onSaveExpense: (
    data: Omit<MiscExpense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
}

const CATEGORY_BADGE: Record<ExpenseCategory, string> = {
  'Civil Work': 'bg-amber-100 text-amber-800 border-amber-200',
  'Travel Expenses': 'bg-blue-100 text-blue-800 border-blue-200',
  Conveyance: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  'Site Labour': 'bg-orange-100 text-orange-800 border-orange-200',
  'Food & Refreshments': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Tools & Consumables': 'bg-slate-100 text-slate-800 border-slate-200',
  'Courier & Freight': 'bg-cyan-100 text-cyan-800 border-cyan-200',
  'Other Miscellaneous': 'bg-purple-100 text-purple-800 border-purple-200',
};

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function ExpensesView({
  expenses,
  leads,
  staffs,
  canCreate,
  canEdit,
  canDelete,
  onSaveExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseCategory>('ALL');
  const [sort, setSort] = useState<SortState | null>({ key: 'date', dir: 'desc' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<MiscExpense | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [expenseNumber, setExpenseNumber] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayIso());
  const [category, setCategory] = useState<ExpenseCategory>('Civil Work');
  const [description, setDescription] = useState('');
  const [amountInr, setAmountInr] = useState('');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Card'>('Cash');
  const [paidBy, setPaidBy] = useState('');
  const [leadId, setLeadId] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const nextExpenseNumber = useMemo(() => {
    const maxNum = expenses.reduce((max, e) => {
      const m = e.expenseNumber.match(/(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    return `EXP-${String(maxNum + 1).padStart(4, '0')}`;
  }, [expenses]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setExpenseNumber(nextExpenseNumber);
    setExpenseDate(getTodayIso());
    setCategory('Civil Work');
    setDescription('');
    setAmountInr('');
    setPaymentMode('Cash');
    setPaidBy('');
    setLeadId('');
    setReferenceNumber('');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (exp: MiscExpense) => {
    setEditingExpense(exp);
    setExpenseNumber(exp.expenseNumber);
    setExpenseDate(exp.expenseDate);
    setCategory(exp.category);
    setDescription(exp.description);
    setAmountInr(String(exp.amountInr));
    setPaymentMode(exp.paymentMode);
    setPaidBy(exp.paidBy || '');
    setLeadId(exp.leadId || '');
    setReferenceNumber(exp.referenceNumber || '');
    setNotes(exp.notes || '');
    setError('');
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.expenseNumber.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.paidBy || '').toLowerCase().includes(q) ||
        (e.customerName || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, search, categoryFilter]);

  const sorted = useMemo(
    () =>
      sortRows(filtered, sort, {
        date: (e) => e.expenseDate || e.expenseNumber,
        category: (e) => e.category,
        description: (e) => e.description,
        paidBy: (e) => e.paidBy || '',
        mode: (e) => e.paymentMode,
        amount: (e) => e.amountInr || 0,
      }),
    [filtered, sort]
  );

  const stats = useMemo(() => {
    const curMonth = getTodayIso().slice(0, 7);
    const total = expenses.reduce((s, e) => s + (e.amountInr || 0), 0);
    const civilWork = expenses
      .filter((e) => e.category === 'Civil Work')
      .reduce((s, e) => s + (e.amountInr || 0), 0);
    const travelConv = expenses
      .filter((e) => e.category === 'Travel Expenses' || e.category === 'Conveyance')
      .reduce((s, e) => s + (e.amountInr || 0), 0);
    const thisMonth = expenses
      .filter((e) => e.expenseDate.startsWith(curMonth))
      .reduce((s, e) => s + (e.amountInr || 0), 0);
    return { total, civilWork, travelConv, thisMonth };
  }, [expenses]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Number(amountInr);
    if (!description.trim()) {
      setError('Please enter a description for this expense.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Please enter a valid non-zero amount in ₹.');
      return;
    }
    const selectedLead = leads.find((l) => l.id === leadId);
    setSaving(true);
    try {
      await onSaveExpense(
        {
          expenseNumber: expenseNumber.trim() || nextExpenseNumber,
          expenseDate: expenseDate || getTodayIso(),
          category,
          description: description.trim(),
          amountInr: Math.round(amt * 100) / 100,
          paymentMode,
          paidBy: paidBy.trim() || undefined,
          leadId: selectedLead?.id || undefined,
          customerName: selectedLead?.contactName || undefined,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        editingExpense?.id
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="h-5 w-5 text-amber-600" />
            Miscellaneous Expenses (Non-GST)
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              0% GST · No Input Tax Credit
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Record non-GST operational expenses such as Civil Work, Travel Expenses, Conveyance, Site Labour, and Food &amp; Refreshments.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Add Misc. Expense
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Misc. Expenses</span>
            <IndianRupee className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-slate-900">
            {formatInr(stats.total)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {expenses.length} non-GST voucher{expenses.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Civil Work</span>
            <HardHat className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-amber-700">
            {formatInr(stats.civilWork)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Non-GST site civil</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Travel &amp; Conveyance</span>
            <Car className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-blue-700">
            {formatInr(stats.travelConv)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Field visits &amp; fuel</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>This Month</span>
            <Calendar className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-emerald-700">
            {formatInr(stats.thisMonth)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Current month spend</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search voucher, description, paid by, or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-amber-500 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as 'ALL' | ExpenseCategory)
          }
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <SortableTh label="Date & Voucher" sortKey="date" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
              <SortableTh label="Category" sortKey="category" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} className="px-3 py-3" />
              <SortableTh label="Description & Site" sortKey="description" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} className="px-3 py-3" />
              <SortableTh label="Paid By" sortKey="paidBy" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} className="px-3 py-3" />
              <SortableTh label="Mode" sortKey="mode" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} className="px-3 py-3" />
              <SortableTh label="Amount (No GST)" sortKey="amount" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} className="px-3 py-3" align="right" />
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  No miscellaneous expenses recorded yet. Click &ldquo;Add Misc. Expense&rdquo; to log civil work, travel, or conveyance.
                </td>
              </tr>
            ) : (
              sorted.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-bold text-slate-900">{exp.expenseNumber}</div>
                    <div className="text-[11px] text-slate-500">{exp.expenseDate}</div>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        CATEGORY_BADGE[exp.category] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {exp.category}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium text-slate-900">{exp.description}</div>
                    {exp.customerName && (
                      <div className="text-[11px] text-amber-700 font-medium">
                        Site: {exp.customerName}
                      </div>
                    )}
                    {exp.referenceNumber && (
                      <div className="text-[11px] text-slate-400">
                        Ref: {exp.referenceNumber}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    {exp.paidBy || '—'}
                  </td>
                  <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                    {exp.paymentMode}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                    {formatInr(exp.amountInr)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(exp)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Edit expense"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp.id)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Delete expense"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingExpense ? 'Edit Miscellaneous Expense' : 'Add Miscellaneous Expense'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Non-GST expense voucher (0% GST)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Voucher #
                  </label>
                  <input
                    type="text"
                    value={expenseNumber}
                    onChange={(e) => setExpenseNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Expense Date
                  </label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-medium"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Amount (₹) · No GST
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="e.g. 2500"
                    value={amountInr}
                    onChange={(e) => setAmountInr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cement & civil footing work / Petrol conveyance for site survey"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(
                        e.target.value as 'Cash' | 'UPI' | 'Bank Transfer' | 'Card'
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Paid By (Staff)
                  </label>
                  <input
                    type="text"
                    list="expense-staff-list"
                    placeholder="Staff name"
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <datalist id="expense-staff-list">
                    {staffs.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Customer / Site (Optional)
                  </label>
                  <select
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="">General / Office Expense</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.contactName} {l.city ? `(${l.city})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Reference / UPI Ref (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ref # or Bill #"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingExpense ? 'Update Expense' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
