import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  MapPin,
  Phone,
  UserCheck,
  Zap,
} from 'lucide-react';
import { SiteSurvey, SurveyStatus } from '../types';

interface CalendarViewProps {
  surveys: SiteSurvey[];
  onBookSurvey: (date?: string, time?: string) => void;
  onEditSurvey: (survey: SiteSurvey) => void;
}

type CalendarMode = 'month' | 'week' | 'day';

const STATUS_STYLE: Record<SurveyStatus, { pill: string; badge: string }> = {
  Scheduled: {
    pill: 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200/70',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  Completed: {
    pill: 'bg-green-100 text-green-900 border-green-400 hover:bg-green-200/80',
    badge: 'bg-green-100 text-green-800 border-green-400',
  },
  Rescheduled: {
    pill: 'bg-blue-100 text-blue-900 border-blue-300 hover:bg-blue-200/70',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  Cancelled: {
    pill: 'bg-slate-100 text-slate-500 border-slate-300 line-through',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 08:00 to 20:00

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function CalendarView({
  surveys,
  onBookSurvey,
  onEditSurvey,
}: CalendarViewProps) {
  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursor, setCursor] = useState<Date>(() => new Date());

  const todayIso = toIsoDate(new Date());

  const surveysByDate = useMemo(() => {
    const map = new Map<string, SiteSurvey[]>();
    for (const s of surveys) {
      const list = map.get(s.surveyDate) || [];
      list.push(s);
      map.set(s.surveyDate, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [surveys]);

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else if (mode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setDate(next.getDate() + dir);
    }
    setCursor(next);
  };

  // Month grid days (Monday-first, 6 weeks = 42 cells)
  const monthDays = useMemo(() => {
    const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = getMonday(firstOfMonth);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  // Week days (Monday-Sunday)
  const weekDays = useMemo(() => {
    const mon = getMonday(cursor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  }, [cursor]);

  const headerTitle = useMemo(() => {
    if (mode === 'month') {
      return cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
    if (mode === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      const startFmt = start.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });
      const endFmt = end.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return `${startFmt} – ${endFmt}`;
    }
    return cursor.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [mode, cursor, weekDays]);

  const cursorIso = toIsoDate(cursor);
  const daySurveys = surveysByDate.get(cursorIso) || [];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 text-slate-600 hover:bg-slate-50 rounded-l-lg"
              title="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="border-x border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="p-2 text-slate-600 hover:bg-slate-50 rounded-r-lg"
              title="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            {headerTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(['month', 'week', 'day'] as CalendarMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onBookSurvey(cursorIso, '10:00')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Book Site Survey
          </button>
        </div>
      </div>

      {/* MONTH VIEW */}
      {mode === 'month' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="min-w-[640px]">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {monthDays.map((d) => {
              const iso = toIsoDate(d);
              const inMonth = d.getMonth() === cursor.getMonth();
              const isToday = iso === todayIso;
              const list = surveysByDate.get(iso) || [];

              return (
                <div
                  key={iso}
                  onClick={() => onBookSurvey(iso, '10:00')}
                  className={`min-h-[115px] cursor-pointer p-2 transition hover:bg-amber-50/30 ${
                    inMonth ? 'bg-white' : 'bg-slate-50/60 text-slate-400'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday
                          ? 'bg-amber-600 text-white'
                          : inMonth
                            ? 'text-slate-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    {list.length > 0 && (
                      <span className="text-[10px] font-medium text-slate-400">
                        {list.length} {list.length === 1 ? 'survey' : 'surveys'}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {list.slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditSurvey(s);
                        }}
                        className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] font-medium ${
                          STATUS_STYLE[s.status].pill
                        }`}
                        title={`${s.startTime} ${s.customerName}`}
                      >
                        <span className="font-semibold">{s.startTime}</span>{' '}
                        {s.customerName}
                      </button>
                    ))}
                    {list.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCursor(d);
                          setMode('day');
                        }}
                        className="text-[11px] font-semibold text-amber-700 hover:underline"
                      >
                        +{list.length - 3} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {mode === 'week' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="min-w-[780px]">
            <div className="grid grid-cols-[72px_repeat(7,1fr)] border-b border-slate-200 bg-slate-50">
              <div className="p-2 text-xs font-semibold text-slate-400">Time</div>
              {weekDays.map((d) => {
                const iso = toIsoDate(d);
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setCursor(d);
                      setMode('day');
                    }}
                    className={`border-l border-slate-200 px-2 py-2.5 text-center transition hover:bg-slate-100 ${
                      isToday ? 'bg-amber-50/70' : ''
                    }`}
                  >
                    <div className="text-[11px] font-semibold uppercase text-slate-500">
                      {d.toLocaleDateString('en-IN', { weekday: 'short' })}
                    </div>
                    <div
                      className={`mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                        isToday ? 'bg-amber-600 text-white' : 'text-slate-800'
                      }`}
                    >
                      {d.getDate()}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-slate-100">
              {HOURS.map((hour) => {
                const hourStr = `${String(hour).padStart(2, '0')}:00`;
                return (
                  <div
                    key={hour}
                    className="grid grid-cols-[72px_repeat(7,1fr)] min-h-[60px]"
                  >
                    <div className="px-2 py-2 text-right text-xs font-medium text-slate-400">
                      {hourStr}
                    </div>
                    {weekDays.map((d) => {
                      const iso = toIsoDate(d);
                      const slotSurveys = (surveysByDate.get(iso) || []).filter((s) => {
                        const sh = Number(s.startTime.split(':')[0]);
                        return sh === hour;
                      });
                      return (
                        <div
                          key={`${iso}-${hour}`}
                          onClick={() => onBookSurvey(iso, hourStr)}
                          className="cursor-pointer border-l border-slate-200 p-1 transition hover:bg-amber-50/40 space-y-1"
                        >
                          {slotSurveys.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditSurvey(s);
                              }}
                              className={`block w-full rounded-md border px-2 py-1 text-left text-[11px] ${
                                STATUS_STYLE[s.status].pill
                              }`}
                            >
                              <div className="font-semibold truncate">
                                {s.startTime}–{s.endTime}
                              </div>
                              <div className="truncate">{s.customerName}</div>
                              {s.city && (
                                <div className="truncate text-[10px] opacity-75">
                                  {s.city}
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DAY VIEW */}
      {mode === 'day' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Hourly Schedule ({daySurveys.length}{' '}
              {daySurveys.length === 1 ? 'appointment' : 'appointments'})
            </span>
            <span className="text-xs text-slate-500">
              Click any time slot to book a site survey
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {HOURS.map((hour) => {
              const hourStr = `${String(hour).padStart(2, '0')}:00`;
              const slotSurveys = daySurveys.filter(
                (s) => Number(s.startTime.split(':')[0]) === hour
              );
              return (
                <div
                  key={hour}
                  onClick={() => onBookSurvey(cursorIso, hourStr)}
                  className="flex min-h-[68px] cursor-pointer transition hover:bg-amber-50/30"
                >
                  <div className="w-20 shrink-0 border-r border-slate-200 px-3 py-3 text-right text-xs font-semibold text-slate-500">
                    {hourStr}
                  </div>
                  <div className="flex-1 p-2.5 space-y-2">
                    {slotSurveys.map((s) => (
                      <div
                        key={s.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditSurvey(s);
                        }}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-amber-300 hover:shadow-md"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {s.customerName}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                STATUS_STYLE[s.status].badge
                              }`}
                            >
                              {s.status}
                            </span>
                            {s.proposedCapacityKw ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                <Zap className="h-3 w-3" />
                                {s.proposedCapacityKw} kW
                              </span>
                            ) : null}
                            {s.sitePhotos && s.sitePhotos.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                📷 {s.sitePhotos.length}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {s.startTime} – {s.endTime}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-slate-400" />
                              {s.customerPhone}
                            </span>
                            {(s.locality || s.city) && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                {[s.locality, s.city, s.pincode]
                                  .filter(Boolean)
                                  .join(', ')}
                              </span>
                            )}
                            {s.engineerName && (
                              <span className="inline-flex items-center gap-1">
                                <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                                {s.engineerName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
