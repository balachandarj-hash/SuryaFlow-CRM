import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Zap,
  MapPin,
  Phone,
  Calendar,
  IndianRupee,
  GripVertical,
  Sparkles,
  Mail,
  Clock,
} from 'lucide-react';
import {
  INDIAN_STATES,
  LeadPriority,
  PipelineStage,
  SolarLead,
  STAGE_COLOR_CLASSES,
  formatInr,
  getContactedToSurveyTatStatus,
  getNewLeadTatStatus,
} from '../types';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface PipelineViewProps {
  stages: PipelineStage[];
  leads: SolarLead[];
  onAddLead: (defaultStageId?: string) => void;
  onEditLead: (lead: SolarLead) => void;
  onMoveLeadStage: (leadId: string, newStageId: string) => Promise<void>;
  onOpenStageManager: () => void;
  onLoadSampleLeads: () => Promise<void>;
}

const PRIORITY_BADGE: Record<LeadPriority, string> = {
  Hot: 'bg-rose-50 text-rose-700 border-rose-200',
  Warm: 'bg-amber-50 text-amber-800 border-amber-200',
  Cold: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function PipelineView({
  stages,
  leads,
  onAddLead,
  onEditLead,
  onMoveLeadStage,
  onOpenStageManager,
  onLoadSampleLeads,
}: PipelineViewProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [mobileStageFilter, setMobileStageFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | LeadPriority>('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [sort, setSort] = useState<SortState | null>(null);
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const newLeadStageId = useMemo(
    () =>
      stages.find((s) => s.name.trim().toLowerCase() === 'new lead')?.id ||
      stages[0]?.id,
    [stages]
  );

  const contactedStageId = useMemo(
    () => stages.find((s) => s.name.trim().toLowerCase() === 'contacted')?.id,
    [stages]
  );

  const handleBoardDragOver = (e: React.DragEvent) => {
    const el = boardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const threshold = 90;
    if (e.clientX - rect.left < threshold) {
      el.scrollLeft -= 18;
    } else if (rect.right - e.clientX < threshold) {
      el.scrollLeft += 18;
    }
  };

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (priorityFilter !== 'ALL' && l.priority !== priorityFilter) return false;
      if (stateFilter !== 'ALL' && l.state !== stateFilter) return false;
      if (!q) return true;
      return (
        l.contactName.toLowerCase().includes(q) ||
        l.contactPhone.toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.locality || '').toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.discomName || '').toLowerCase().includes(q) ||
        (l.consumerNumber || '').toLowerCase().includes(q) ||
        (l.pincode || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, priorityFilter, stateFilter]);

  const sortedLeads = useMemo(
    () =>
      sortRows(filteredLeads, sort, {
        contact: (l) => l.contactName,
        location: (l) => l.city || l.locality || l.state || '',
        stage: (l) => stages.find((s) => s.id === l.stageId)?.name || '',
        system: (l) => l.proposedCapacityKw || 0,
        bill: (l) => l.avgMonthlyBillInr || 0,
        quote: (l) => l.quotedAmountInr || 0,
        priority: (l) => ({ Hot: 1, Warm: 2, Cold: 3 }[l.priority] || 4),
      }),
    [filteredLeads, sort, stages]
  );

  const totals = useMemo(() => {
    let totalKw = 0;
    let totalValue = 0;
    for (const l of filteredLeads) {
      totalKw += l.proposedCapacityKw || 0;
      totalValue += l.quotedAmountInr || 0;
    }
    return { count: filteredLeads.length, totalKw, totalValue };
  }, [filteredLeads]);

  const stageMap = useMemo(() => {
    const m = new Map<string, PipelineStage>();
    for (const s of stages) m.set(s.id, s);
    return m;
  }, [stages]);

  const handleDrop = async (e: React.DragEvent, targetStageId: string) => {
    e.preventDefault();
    setDragOverStageId(null);
    const idFromTransfer = e.dataTransfer.getData('text/plain');
    const resolvedId = idFromTransfer || draggedLeadId;
    setDraggedLeadId(null);
    if (!resolvedId) return;
    const lead = leads.find((l) => l.id === resolvedId);
    if (!lead || lead.stageId === targetStageId) return;
    await onMoveLeadStage(lead.id, targetStageId);
  };

  const handleLoadSamplesClick = async () => {
    setLoadingSamples(true);
    try {
      await onLoadSampleLeads();
    } finally {
      setLoadingSamples(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary & Controls Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:min-w-[220px] sm:flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, city, PIN, EB no..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | LeadPriority)}
            className="flex-1 sm:flex-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Priorities</option>
            <option value="Hot">Hot</option>
            <option value="Warm">Warm</option>
            <option value="Cold">Cold</option>
          </select>

          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="flex-1 sm:flex-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All States</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div className="hidden items-center gap-4 border-l border-slate-200 pl-4 text-xs text-slate-600 xl:flex">
            <span>
              <strong className="text-slate-900">{totals.count}</strong> leads
            </span>
            <span>
              <strong className="text-slate-900">{totals.totalKw.toFixed(1)} kW</strong>{' '}
              total capacity
            </span>
            <span>
              <strong className="text-slate-900">{formatInr(totals.totalValue)}</strong>{' '}
              pipeline value
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'kanban'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          {leads.length === 0 && (
            <button
              type="button"
              onClick={handleLoadSamplesClick}
              disabled={loadingSamples}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              title="Add 5 sample Indian residential solar leads"
            >
              <Sparkles className="h-4 w-4" />
              {loadingSamples ? 'Adding...' : 'Load 5 Sample Leads'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenStageManager}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Manage Stages
          </button>

          <button
            type="button"
            onClick={() => onAddLead(stages[0]?.id)}
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Native Mobile Pipeline View (< md) */}
      <div className="space-y-3 md:hidden">
        {/* Scrollable Stage Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setMobileStageFilter('ALL')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
              mobileStageFilter === 'ALL'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            All ({filteredLeads.length})
          </button>
          {stages.map((st) => {
            const count = filteredLeads.filter((l) => l.stageId === st.id).length;
            const colorStyle =
              STAGE_COLOR_CLASSES[st.color] || STAGE_COLOR_CLASSES.slate;
            const active = mobileStageFilter === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setMobileStageFilter(st.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? 'border-amber-600 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${colorStyle.dot}`} />
                {st.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Native Lead Cards */}
        {(() => {
          const mobileLeads =
            mobileStageFilter === 'ALL'
              ? filteredLeads
              : filteredLeads.filter((l) => l.stageId === mobileStageFilter);
          if (mobileLeads.length === 0) {
            return (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No solar leads in this stage yet. Tap <strong>+</strong> to add a lead.
              </div>
            );
          }
          return (
            <div className="space-y-2.5">
              {mobileLeads.map((lead) => {
                const st = stageMap.get(lead.stageId);
                const colorStyle =
                  STAGE_COLOR_CLASSES[st?.color || 'slate'] ||
                  STAGE_COLOR_CLASSES.slate;
                return (
                  <div
                    key={lead.id}
                    onClick={() => onEditLead(lead)}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs active:scale-[0.99] transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {lead.contactName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {lead.contactPhone}
                          </span>
                          {lead.city && <span>· {lead.city}</span>}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          PRIORITY_BADGE[lead.priority]
                        }`}
                      >
                        {lead.priority}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <div className="flex items-center gap-2 text-xs">
                        {lead.proposedCapacityKw ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                            <Zap className="h-3 w-3" />
                            {lead.proposedCapacityKw} kW
                          </span>
                        ) : null}
                        {lead.quotedAmountInr ? (
                          <span className="font-semibold text-slate-800">
                            {formatInr(lead.quotedAmountInr)}
                          </span>
                        ) : null}
                        {lead.stageId === newLeadStageId && (() => {
                          const tat = getNewLeadTatStatus(lead.createdAt, nowMs);
                          return (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                tat.isBreached
                                  ? 'bg-rose-600 text-white'
                                  : tat.isDueSoon
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {tat.shortLabel}
                            </span>
                          );
                        })()}
                        {lead.stageId === contactedStageId && (() => {
                          const tat = getContactedToSurveyTatStatus(lead, nowMs);
                          return (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                tat.isBreached
                                  ? 'bg-rose-600 text-white'
                                  : tat.isDueSoon
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {tat.shortLabel}
                            </span>
                          );
                        })()}
                      </div>

                      <select
                        value={lead.stageId}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          onMoveLeadStage(lead.id, e.target.value);
                        }}
                        className={`max-w-[170px] truncate rounded-lg border px-2 py-1 text-[11px] font-semibold ${colorStyle.badge}`}
                      >
                        {stages.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Native Mobile FAB */}
        <button
          type="button"
          onClick={() =>
            onAddLead(
              mobileStageFilter !== 'ALL' ? mobileStageFilter : stages[0]?.id
            )
          }
          aria-label="Add Solar Lead"
          className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-600/30 active:scale-95 transition md:hidden"
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>

      {/* Desktop Kanban Board / List */}
      <div className="hidden md:block">
      {viewMode === 'kanban' ? (
        <div
          ref={boardRef}
          onDragOver={handleBoardDragOver}
          className="kanban-scroll flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-4 sm:snap-none"
        >
          {stages.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stageId === stage.id);
            const stageKw = stageLeads.reduce(
              (sum, l) => sum + (l.proposedCapacityKw || 0),
              0
            );
            const colorStyle =
              STAGE_COLOR_CLASSES[stage.color] || STAGE_COLOR_CLASSES.slate;
            const isDragOver = dragOverStageId === stage.id;

            return (
              <div
                key={stage.id}
                onDragEnter={(e) => {
                  e.preventDefault();
                  if (dragOverStageId !== stage.id) {
                    setDragOverStageId(stage.id);
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverStageId !== stage.id) {
                    setDragOverStageId(stage.id);
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverStageId(null);
                  }
                }}
                onDrop={(e) => handleDrop(e, stage.id)}
                className={`flex w-[82vw] sm:w-76 shrink-0 snap-start flex-col rounded-xl border border-slate-200 border-t-4 ${
                  colorStyle.border
                } bg-slate-100/70 transition ${
                  isDragOver ? 'ring-2 ring-amber-500 bg-amber-50/40' : ''
                }`}
              >
                {/* Column Header */}
                <div className={`rounded-t-lg px-3.5 py-3 ${colorStyle.headerBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorStyle.dot}`}
                      />
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {stage.name}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-slate-700 shadow-2xs">
                      {stageLeads.length}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{stageKw > 0 ? `${stageKw.toFixed(1)} kW` : '0 kW'}</span>
                    <button
                      type="button"
                      onClick={() => onAddLead(stage.id)}
                      className="font-medium text-amber-700 hover:text-amber-800"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                {/* Cards */}
                <div className="flex-1 space-y-2.5 p-2.5 min-h-[160px]">
                  {stageLeads.length === 0 ? (
                    <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300/80 text-xs text-slate-400">
                      Drop lead here
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', lead.id);
                          e.dataTransfer.effectAllowed = 'move';
                          requestAnimationFrame(() => setDraggedLeadId(lead.id));
                        }}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStageId(null);
                        }}
                        onClick={() => onEditLead(lead)}
                        className={`cursor-grab active:cursor-grabbing rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-amber-300 hover:shadow-md ${
                          draggedLeadId === lead.id
                            ? 'opacity-50 ring-2 ring-amber-400'
                            : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-1.5 min-w-0">
                            <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-slate-900 text-sm">
                                {lead.contactName}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <Phone className="h-3 w-3" />
                                <span>{lead.contactPhone}</span>
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              PRIORITY_BADGE[lead.priority]
                            }`}
                          >
                            {lead.priority}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                          {lead.proposedCapacityKw ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                              <Zap className="h-3 w-3" />
                              {lead.proposedCapacityKw} kW{' '}
                              {lead.systemType ? `· ${lead.systemType}` : ''}
                            </span>
                          ) : null}
                          {lead.quotedAmountInr ? (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                              {formatInr(lead.quotedAmountInr)}
                            </span>
                          ) : null}
                          {lead.stageId === newLeadStageId && (() => {
                            const tat = getNewLeadTatStatus(lead.createdAt, nowMs);
                            return (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  tat.isBreached
                                    ? 'bg-rose-600 text-white'
                                    : tat.isDueSoon
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                {tat.shortLabel}
                              </span>
                            );
                          })()}
                          {lead.stageId === contactedStageId && (() => {
                            const tat = getContactedToSurveyTatStatus(lead, nowMs);
                            return (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  tat.isBreached
                                    ? 'bg-rose-600 text-white'
                                    : tat.isDueSoon
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                {tat.shortLabel}
                              </span>
                            );
                          })()}
                        </div>

                        {(lead.city || lead.discomName) && (
                          <div className="mt-2 flex items-center gap-1 truncate text-xs text-slate-500">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {[lead.city, lead.discomName].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                        )}

                        {lead.followUpDate && (
                          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
                            <Calendar className="h-3 w-3" />
                            <span>Follow-up: {lead.followUpDate}</span>
                          </div>
                        )}

                        {/* Quick stage switcher */}
                        <div
                          className="mt-2.5 border-t border-slate-100 pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={lead.stageId}
                            onChange={(e) => onMoveLeadStage(lead.id, e.target.value)}
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-amber-500 focus:outline-none"
                          >
                            {stages.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Unified Contact + Lead List View */
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <SortableTh label="Homeowner & Contact" sortKey="contact" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Location" sortKey="location" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Stage" sortKey="stage" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="System & Roof" sortKey="system" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="DISCOM & EB Bill" sortKey="bill" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Quote & Subsidy" sortKey="quote" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Priority" sortKey="priority" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedLeads.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No leads found. Click "Add Lead" or "Load 5 Sample Leads" to get
                      started.
                    </td>
                  </tr>
                ) : (
                  sortedLeads.map((lead) => {
                    const st = stageMap.get(lead.stageId);
                    const colorStyle =
                      STAGE_COLOR_CLASSES[st?.color || 'slate'] ||
                      STAGE_COLOR_CLASSES.slate;
                    const locationParts = [lead.locality, lead.city, lead.state]
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => onEditLead(lead)}
                        className="cursor-pointer hover:bg-slate-50"
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-semibold text-slate-900">
                            {lead.contactName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                            <Phone className="h-3 w-3 text-slate-400" />
                            <span>{lead.contactPhone}</span>
                          </div>
                          {lead.email && (
                            <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                              <Mail className="h-3 w-3 text-slate-400" />
                              <span>{lead.email}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="text-slate-800">{locationParts || '—'}</div>
                          {lead.pincode && (
                            <div className="text-xs text-slate-500">
                              PIN: {lead.pincode}
                            </div>
                          )}
                        </td>
                        <td
                          className="px-4 py-3.5 align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={lead.stageId}
                            onChange={(e) => onMoveLeadStage(lead.id, e.target.value)}
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${colorStyle.badge}`}
                          >
                            {stages.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-medium text-slate-800">
                            {lead.proposedCapacityKw ? `${lead.proposedCapacityKw} kW` : '—'}{' '}
                            {lead.systemType || ''}
                          </div>
                          <div className="text-xs text-slate-500">
                            {lead.roofType || 'Roof not set'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="text-slate-800">{lead.discomName || '—'}</div>
                          <div className="text-xs text-slate-500">
                            {lead.avgMonthlyBillInr
                              ? `Bill: ${formatInr(lead.avgMonthlyBillInr)}/mo`
                              : 'Bill not set'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-center gap-0.5 font-semibold text-slate-900">
                            <IndianRupee className="h-3.5 w-3.5 text-slate-400" />
                            <span>
                              {lead.quotedAmountInr
                                ? formatInr(lead.quotedAmountInr).replace('₹', '')
                                : '—'}
                            </span>
                          </div>
                          {lead.estimatedSubsidyInr ? (
                            <div className="text-xs text-emerald-700">
                              Subsidy: {formatInr(lead.estimatedSubsidyInr)}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              PRIORITY_BADGE[lead.priority]
                            }`}
                          >
                            {lead.priority}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
