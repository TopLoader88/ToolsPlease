import { calculateWorkWeek, formatDuration, type WeeklyGoal, type WorkDayInput } from './workTime';

export interface Day {
  id: number;
  mode: 'times' | 'duration';
  startText: string;
  endText: string;
  hoursText: string;
  minutesText: string;
  nextDay: boolean;
  breaks: { id: number; text: string }[];
}

export interface PaySettings {
  enabled: boolean;
  currency: string;
  rate: string;
  daily: boolean;
  dailyHours: string;
  dailyMultiplier: string;
  weekly: boolean;
  weeklyHours: string;
  weeklyMultiplier: string;
}

export interface SavedWeek {
  id: number;
  start: string;
  restored?: boolean;
  goal?: WeeklyGoal;
  days: Day[];
  pay: PaySettings;
}

export interface WeekLibrary {
  version: 1;
  activeId: number;
  weeks: SavedWeek[];
}

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function validDate(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < '1900-01-01' || text > '9998-12-31') return false;
  const date = new Date(`${text}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

export function dayDate(start: string, offset: number) {
  if (!validDate(start)) return '';
  const date = new Date(`${start}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function dayLabel(start: string, offset: number) {
  const date = dayDate(start, offset);
  return date ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  }) : `Day ${offset + 1}`;
}

export function weekRange(start: string) {
  if (!validDate(start)) return 'Date needed';
  const first = new Date(`${start}T12:00:00Z`);
  const last = new Date(`${dayDate(start, 6)}T12:00:00Z`);
  const format = (date: Date, year: boolean) => date.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', ...(year ? { year: 'numeric' as const } : {}), timeZone: 'UTC',
  });
  return `${format(first, first.getUTCFullYear() !== last.getUTCFullYear())} - ${format(last, true)}`;
}

export function weekHistoryLabel(week: SavedWeek, weeks: readonly SavedWeek[]) {
  const suffix = week.restored ? `Restored copy ${week.id + 1}`
    : weeks.some(entry => entry.id !== week.id && entry.start === week.start) ? `Saved entry ${week.id + 1}` : '';
  return `${weekRange(week.start)}${suffix ? ` (${suffix})` : ''}`;
}

export function weekHistory(weeks: readonly SavedWeek[], query = '') {
  const search = query.trim().toLowerCase();
  return weeks.map(week => {
    const label = weekHistoryLabel(week, weeks);
    const evaluation = evaluateWeek(week.days);
    const entered = evaluation.days.filter(day => !day.empty).length;
    const summary = !evaluation.totals ? 'Needs attention - incomplete or invalid hours'
      : entered === 0 ? 'No hours entered'
        : `${formatDuration(evaluation.totals.worked)} net - ${entered} entered ${entered === 1 ? 'day' : 'days'}`;
    return { week, label, summary };
  }).filter(({ week, label }) => !search
    || `${label} ${week.start} ${dayDate(week.start, 6)}`.toLowerCase().includes(search))
    .sort((a, b) => {
      const first = validDate(a.week.start) ? a.week.start : '';
      const second = validDate(b.week.start) ? b.week.start : '';
      return first === second ? b.week.id - a.week.id : first < second ? 1 : -1;
    });
}

export function addWeek(library: WeekLibrary, start: string, copyCurrent = false): WeekLibrary {
  if (!validDate(start)) throw new Error('Enter a real new-week date in YYYY-MM-DD format (1900 to 9998).');
  if (library.weeks.some(week => week.start === start)) {
    throw new Error('That week is already saved. Clear the search and open it in saved weeks.');
  }
  const maximum = library.weeks.reduce((id, week) => Math.max(id, week.id), -1);
  if (maximum >= Number.MAX_SAFE_INTEGER) throw new Error('Cannot assign an ID to a new week. Nothing was added.');
  const id = maximum + 1;
  const source = library.weeks.find(week => week.id === library.activeId);
  if (!source) throw new Error('The current week could not be found. Nothing was added.');
  const next: SavedWeek = copyCurrent ? {
    id, start, days: source.days.map(day => copyDay(day, day)), pay: { ...source.pay },
    ...(source.goal ? { goal: { ...source.goal } } : {}),
  } : createWeek(id, start);
  return { version: 1, activeId: id, weeks: [...library.weeks, next] };
}

export function blankDay(id: number, opening = false): Day {
  return { id, mode: 'times', startText: opening ? '9:00 AM' : '', endText: opening ? '5:00 PM' : '',
    hoursText: '', minutesText: '', nextDay: false, breaks: [] };
}

export function createWeek(id: number, start = localDate(), opening = false): SavedWeek {
  return { id, start, days: [blankDay(0, opening)], pay: {
    enabled: false, currency: 'USD', rate: '', daily: false, dailyHours: '', dailyMultiplier: '',
    weekly: false, weeklyHours: '', weeklyMultiplier: '',
  } };
}

export function initialWeeks(): WeekLibrary {
  return { version: 1, activeId: 0, weeks: [createWeek(0, localDate(), true)] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDay(value: unknown): value is Day {
  return isRecord(value) && Number.isInteger(value.id) && Number(value.id) >= 0 && Number(value.id) < 7
    && (value.mode === 'times' || value.mode === 'duration') && typeof value.nextDay === 'boolean'
    && ['startText', 'endText', 'hoursText', 'minutesText'].every(key => typeof value[key] === 'string')
    && Array.isArray(value.breaks) && value.breaks.every(item => isRecord(item)
      && Number.isSafeInteger(item.id) && Number(item.id) >= 0 && typeof item.text === 'string')
    && new Set(value.breaks.map(item => item.id)).size === value.breaks.length;
}

function isWeek(value: unknown): value is SavedWeek {
  if (!isRecord(value) || !Number.isSafeInteger(value.id) || Number(value.id) < 0
    || (value.restored !== undefined && typeof value.restored !== 'boolean')
    || (value.goal !== undefined && (!isRecord(value.goal) || typeof value.goal.enabled !== 'boolean'
      || typeof value.goal.hours !== 'string' || typeof value.goal.minutes !== 'string'))
    || typeof value.start !== 'string' || !Array.isArray(value.days) || value.days.length < 1 || value.days.length > 7
    || !value.days.every(isDay) || new Set(value.days.map(day => day.id)).size !== value.days.length
    || !isRecord(value.pay)) return false;
  const pay = value.pay;
  return ['enabled', 'daily', 'weekly'].every(key => typeof pay[key] === 'boolean')
    && ['currency', 'rate', 'dailyHours', 'dailyMultiplier', 'weeklyHours', 'weeklyMultiplier'].every(key => typeof pay[key] === 'string');
}

export function readWeeks(raw: string): WeekLibrary {
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.weeks) || !value.weeks.length
    || !value.weeks.every(isWeek) || new Set(value.weeks.map(week => week.id)).size !== value.weeks.length
    || !value.weeks.some(week => week.id === value.activeId)) throw new Error('Invalid saved weeks.');
  return { version: 1, activeId: Number(value.activeId), weeks: value.weeks };
}

export function evaluateWeek(days: Day[]) {
  return calculateWorkWeek(days.map<WorkDayInput>(day => {
    const breaks = day.breaks.map(item => item.text);
    return day.mode === 'duration'
      ? { mode: 'duration', hoursText: day.hoursText, minutesText: day.minutesText, breaks }
      : { mode: 'times', startText: day.startText, endText: day.endText, nextDay: day.nextDay, breaks };
  }));
}

export function copyDay(source: Day, destination: Day): Day {
  return { ...source, id: destination.id, breaks: source.breaks.map(item => ({ ...item })) };
}

export function weekExport(week: SavedWeek) {
  if (!validDate(week.start)) throw new Error('Enter a valid week start date before sharing.');
  const evaluation = evaluateWeek(week.days);
  if (!evaluation.totals) throw new Error('Fix incomplete or invalid days before sharing.');
  const rows = week.days.map((day, index) => {
    const { result, empty } = evaluation.days[index];
    return [dayDate(week.start, day.id), empty ? 'Not entered' : 'Entered',
      String(result?.elapsed ?? 0), String(result?.breakMinutes ?? 0), String(result?.worked ?? 0),
      ((result?.worked ?? 0) / 60).toFixed(2)];
  });
  const totals = evaluation.totals;
  const csv = [['Date', 'Status', 'Before breaks (minutes)', 'Breaks (minutes)', 'Worked (minutes)', 'Decimal hours'],
    ...rows, ['Total', '', String(totals.elapsed), String(totals.breakMinutes), String(totals.worked), (totals.worked / 60).toFixed(2)]]
    .map(row => row.join(',')).join('\r\n') + '\r\n';
  const text = [`Tools, Please - Week of ${week.start}`, ...week.days.map((day, index) =>
    `${dayLabel(week.start, day.id)}: ${evaluation.days[index].empty ? 'Not entered' : formatDuration(evaluation.days[index].result!.worked)}`),
    `Total after breaks: ${formatDuration(totals.worked)} (${(totals.worked / 60).toFixed(2)} hours)`,
    `Breaks: ${formatDuration(totals.breakMinutes)}`].join('\n');
  return { csv, text };
}
