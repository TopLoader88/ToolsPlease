import { readWeeks, type WeekLibrary } from './savedWeeks';

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const FORMAT = 'tools-please-hours';

export interface WeekBackup {
  createdAt: string;
  library: WeekLibrary;
}

function cleanLibrary(library: WeekLibrary): WeekLibrary {
  return {
    version: 1,
    activeId: library.activeId,
    weeks: library.weeks.map(week => ({
      id: week.id, start: week.start,
      ...(week.restored !== undefined ? { restored: week.restored } : {}),
      ...(week.goal !== undefined ? { goal: {
        enabled: week.goal.enabled, hours: week.goal.hours, minutes: week.goal.minutes,
      } } : {}),
      days: week.days.map(day => ({
        id: day.id, mode: day.mode, startText: day.startText, endText: day.endText,
        hoursText: day.hoursText, minutesText: day.minutesText, nextDay: day.nextDay,
        breaks: day.breaks.map(item => ({ id: item.id, text: item.text })),
      })),
      pay: {
        enabled: week.pay.enabled, currency: week.pay.currency, rate: week.pay.rate,
        daily: week.pay.daily, dailyHours: week.pay.dailyHours, dailyMultiplier: week.pay.dailyMultiplier,
        weekly: week.pay.weekly, weeklyHours: week.pay.weeklyHours, weeklyMultiplier: week.pay.weeklyMultiplier,
      },
    })),
  };
}

export function createBackup(library: WeekLibrary, now = new Date()): string {
  const json = JSON.stringify({
    format: FORMAT, version: 1, createdAt: now.toISOString(),
    library: cleanLibrary(readWeeks(JSON.stringify(library))),
  }, null, 2);
  if (new TextEncoder().encode(json).length > MAX_BACKUP_BYTES) {
    throw new Error('This backup exceeds the 5 MB limit. Export individual weeks as CSV and reduce saved history first.');
  }
  return json;
}

export function readBackup(raw: string): WeekBackup {
  if (new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) throw new Error('Choose a backup file no larger than 5 MB.');
  let value: unknown;
  try { value = JSON.parse(raw.replace(/^\uFEFF/, '')); }
  catch { throw new Error('This file is not valid JSON. Choose a Tools, Please hours backup, not a CSV file.'); }
  if (typeof value !== 'object' || value === null || !('format' in value) || value.format !== FORMAT
    || !('version' in value) || value.version !== 1) {
    throw new Error('Unsupported backup format or version. Choose a Tools, Please hours backup.');
  }
  if (!('createdAt' in value) || typeof value.createdAt !== 'string'
    || !Number.isFinite(Date.parse(value.createdAt)) || !('library' in value)) {
    throw new Error('This backup is missing its date or saved weeks.');
  }
  let library: WeekLibrary;
  try { library = cleanLibrary(readWeeks(JSON.stringify(value.library))); }
  catch { throw new Error('This backup contains invalid saved-week data. Nothing was restored.'); }
  return { createdAt: value.createdAt, library };
}

export function mergeBackup(current: WeekLibrary, backup: WeekBackup): WeekLibrary {
  let id = current.weeks.reduce((maximum, week) => Math.max(maximum, week.id), -1);
  if (id > Number.MAX_SAFE_INTEGER - backup.library.weeks.length) {
    throw new Error('Cannot assign IDs to the restored weeks. Nothing was restored.');
  }
  const copies = cleanLibrary(backup.library).weeks.map(week => ({ ...week, id: ++id, restored: true }));
  return { version: 1, activeId: current.activeId, weeks: [...current.weeks, ...copies] };
}
