import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankDay, createWeek, initialWeeks, type WeekLibrary } from '../src/savedWeeks';
import { createBackup, MAX_BACKUP_BYTES, mergeBackup, readBackup } from '../src/weekBackup';

function sample(): WeekLibrary {
  const first = createWeek(8, '2026-12-28', true);
  first.days.push({ ...blankDay(2), mode: 'duration', hoursText: '0' });
  first.days.push({ ...blankDay(4), startText: '9am', breaks: [{ id: 2, text: '' }] });
  first.pay = { enabled: true, currency: 'JPY', rate: '1500', daily: true,
    dailyHours: '8', dailyMultiplier: '1.5', weekly: true, weeklyHours: '40', weeklyMultiplier: '2' };
  const next = createWeek(17, '');
  return { version: 1, activeId: 17, weeks: [first, next] };
}

test('JSON backup round-trips complete history, pay settings, sparse dates and unfinished edits', () => {
  const library = sample();
  const createdAt = new Date('2026-12-31T18:00:00Z');
  const backup = readBackup(createBackup(library, createdAt));
  assert.equal(backup.createdAt, createdAt.toISOString());
  assert.deepEqual(backup.library, library);
  assert.deepEqual(readBackup(`\uFEFF${createBackup(library)}`).library, library);
});

test('restore adds independent copies, preserves current selection and never overwrites matching dates or IDs', () => {
  const current = sample();
  const original = JSON.stringify(current);
  const backup = readBackup(createBackup(current));
  const merged = mergeBackup(current, backup);
  assert.equal(JSON.stringify(current), original);
  assert.equal(merged.activeId, current.activeId);
  assert.deepEqual(merged.weeks.slice(0, 2), current.weeks);
  assert.deepEqual(merged.weeks.slice(2).map(week => week.id), [18, 19]);
  assert.ok(merged.weeks.slice(2).every(week => week.restored === true));
  assert.deepEqual(readBackup(createBackup(merged)).library, merged);
  assert.deepEqual(merged.weeks.map(week => week.start), ['2026-12-28', '', '2026-12-28', '']);
  merged.weeks[2].days[2].breaks[0].text = '30';
  assert.equal(backup.library.weeks[0].days[2].breaks[0].text, '');
  assert.equal(current.weeks[0].days[2].breaks[0].text, '');
  assert.equal(mergeBackup(merged, backup).weeks.length, 6);
});

test('legacy backups remain compatible and malformed copy markers are rejected', () => {
  const original = sample();
  assert.deepEqual(readBackup(createBackup(original)).library, original);
  const marked = sample();
  marked.weeks[0].restored = true;
  assert.deepEqual(readBackup(createBackup(marked)).library, marked);
  const invalid = JSON.parse(createBackup(marked));
  invalid.library.weeks[0].restored = 'yes';
  assert.throws(() => readBackup(JSON.stringify(invalid)), /invalid saved-week/);
});

test('weekly goals round-trip unfinished edits and restore as independent copies without changing legacy weeks', () => {
  const library = sample();
  library.weeks[0].goal = { enabled: true, hours: '40', minutes: '30' };
  library.weeks[1].goal = { enabled: true, hours: '', minutes: '' };
  const backup = readBackup(createBackup(library));
  assert.deepEqual(backup.library, library);
  const merged = mergeBackup(initialWeeks(), backup);
  assert.equal(merged.weeks[0].goal, undefined);
  merged.weeks[1].goal!.hours = '32';
  assert.equal(library.weeks[0].goal.hours, '40');
  assert.equal(backup.library.weeks[0].goal?.hours, '40');
  for (const goal of [null, {}, { enabled: 'yes', hours: '40', minutes: '' }, { enabled: true, hours: 40, minutes: '' }]) {
    const invalid = JSON.parse(createBackup(library));
    invalid.library.weeks[0].goal = goal;
    assert.throws(() => readBackup(JSON.stringify(invalid)), /invalid saved-week/);
  }
});

test('only hours/pay schema fields are exported and restored; unrelated data is excluded', () => {
  const library = initialWeeks();
  const unrecognized = { ...library, extra: 'omit-me', weeks: library.weeks.map(week => ({
    ...week, extra: 'omit-me', days: week.days.map(day => ({ ...day, extra: 'omit-me' })),
    pay: { ...week.pay, extra: 'omit-me' },
  })) };
  const exported = createBackup(unrecognized);
  assert.equal(exported.includes('omit-me'), false);
  const envelope = JSON.parse(exported);
  envelope.library = unrecognized;
  assert.deepEqual(readBackup(JSON.stringify(envelope)).library, library);
});

test('invalid format, versions, dates, duplicate IDs and malformed days are rejected as a whole', () => {
  const original = JSON.parse(createBackup(sample()));
  const cases = [
    '{}', '{', 'Date,Hours\n2026-12-28,8',
    JSON.stringify({ ...original, format: 'another-app' }),
    JSON.stringify({ ...original, version: 2 }),
    JSON.stringify({ ...original, createdAt: 'bad-date' }),
    JSON.stringify({ ...original, library: { ...sample(), activeId: 999 } }),
    JSON.stringify({ ...original, library: { version: 1, activeId: 8, weeks: [sample().weeks[0], sample().weeks[0]] } }),
    JSON.stringify({ ...original, library: { version: 1, activeId: 0, weeks: [{ ...createWeek(0), days: [{ ...blankDay(0), nextDay: 'yes' }] }] } }),
  ];
  for (const raw of cases) assert.throws(() => readBackup(raw));
});

test('backup size limit measures UTF-8 bytes and merge refuses ID overflow', () => {
  assert.throws(() => readBackup(' '.repeat(MAX_BACKUP_BYTES + 1)), /5 MB/);
  const library = initialWeeks();
  library.weeks[0].start = '\u00E9'.repeat(MAX_BACKUP_BYTES / 2);
  assert.throws(() => createBackup(library), /5 MB/);
  const current = { ...initialWeeks(), activeId: Number.MAX_SAFE_INTEGER,
    weeks: [{ ...createWeek(Number.MAX_SAFE_INTEGER) }] };
  assert.throws(() => mergeBackup(current, readBackup(createBackup(initialWeeks()))), /IDs/);
});
