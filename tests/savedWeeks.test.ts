import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addWeek, blankDay, copyDay, createWeek, dayDate, dayLabel, evaluateWeek, initialWeeks, readWeeks, validDate, weekExport, weekHistory, weekHistoryLabel, weekRange } from '../src/savedWeeks';

test('saved history restores modes, unfinished edits, zero hours, pay settings and active week', () => {
  const first = createWeek(1, '2026-12-28', true);
  first.days.push({ ...blankDay(2), mode: 'duration', hoursText: '0' });
  first.days.push({ ...blankDay(4), startText: '10:00 AM', breaks: [{ id: 1, text: '' }] });
  first.pay = { ...first.pay, enabled: true, rate: '20', weekly: true, weeklyHours: '40', weeklyMultiplier: '1.5' };
  const next = createWeek(2, '2027-01-04');
  const library = { version: 1, activeId: 1, weeks: [first, next] };
  assert.deepEqual(readWeeks(JSON.stringify(library)), library);
  assert.equal(evaluateWeek(first.days).totals, null);
  assert.equal(evaluateWeek(next.days).totals?.worked, 0);
  assert.equal(evaluateWeek(initialWeeks().weeks[0].days).totals?.worked, 480);
});

test('corrupt history, duplicate days and dangling active IDs are rejected, not silently replaced', () => {
  for (const raw of ['{', '{}', JSON.stringify({ ...initialWeeks(), activeId: 99 }),
    JSON.stringify({ version: 1, activeId: 0, weeks: [{ ...createWeek(0), days: [blankDay(0), blankDay(0)] }] })]) {
    assert.throws(() => readWeeks(raw));
  }
});

test('calendar labels cross year and leap-day boundaries without local timezone shifts', () => {
  assert.equal(dayDate('2026-12-28', 6), '2027-01-03');
  assert.equal(dayDate('2028-02-28', 1), '2028-02-29');
  assert.equal(dayLabel('2026-12-28', 0), 'Mon, Dec 28');
  assert.equal(validDate('2027-02-29'), false);
  assert.equal(validDate('2026-13-01'), false);
  assert.equal(dayDate('', 1), '');
});

test('week history shows full seven-day ranges across month, leap-day and year boundaries', () => {
  assert.equal(weekRange('2027-01-04'), 'Jan 4 - Jan 10, 2027');
  assert.equal(weekRange('2028-02-28'), 'Feb 28 - Mar 5, 2028');
  assert.equal(weekRange('2026-12-28'), 'Dec 28, 2026 - Jan 3, 2027');
  assert.equal(weekRange(''), 'Date needed');
  assert.equal(weekRange('2027-02-29'), 'Date needed');
});

test('restored and legacy same-date entries have distinct labels without guessing old provenance', () => {
  const original = createWeek(0, '2026-12-28');
  const oldDuplicate = createWeek(1, original.start);
  const restored = { ...createWeek(2, original.start), restored: true };
  const weeks = [original, oldDuplicate, restored];
  assert.equal(weekHistoryLabel(original, [original]), weekRange(original.start));
  assert.match(weekHistoryLabel(original, weeks), /Saved entry 1/);
  assert.match(weekHistoryLabel(oldDuplicate, weeks), /Saved entry 2/);
  const restoredLabel = weekHistoryLabel(restored, weeks);
  assert.match(restoredLabel, /Restored copy 3/);
  assert.equal(weekHistoryLabel(restored, [restored]), restoredLabel);
  assert.equal(new Set(weeks.map(week => weekHistoryLabel(week, weeks))).size, 3);
  assert.match(weekHistoryLabel({ ...restored, start: '' }, weeks), /Date needed.*Restored copy 3/);
});

test('history searches full labels and ISO endpoints without losing duplicate identity or mutating saved order', () => {
  const weeks = [
    createWeek(0, '2026-12-28'), createWeek(1, '2027-01-04'),
    { ...createWeek(2, '2026-12-28'), restored: true }, createWeek(3, ''), createWeek(4, 'unfinished'),
  ];
  assert.deepEqual(weekHistory(weeks).map(entry => entry.week.id), [1, 2, 0, 4, 3]);
  assert.deepEqual(weekHistory(weeks, '  RESTORED COPY 3 ').map(entry => entry.week.id), [2]);
  assert.equal(weekHistory(weeks, 'Saved entry 1')[0].label, weekHistoryLabel(weeks[0], weeks));
  assert.deepEqual(weekHistory(weeks, '2027-01-03').map(entry => entry.week.id), [2, 0]);
  assert.deepEqual(weekHistory(weeks, 'jan').map(entry => entry.week.id), [1, 2, 0]);
  assert.deepEqual(weekHistory(weeks, 'Date needed').map(entry => entry.week.id), [4, 3]);
  assert.deepEqual(weekHistory(weeks, '2030'), []);
  assert.deepEqual(weeks.map(week => week.id), [0, 1, 2, 3, 4]);
});

test('history summaries distinguish blank, entered zero, net hours and invalid entries without partial totals', () => {
  const blank = createWeek(0, '2026-12-28');
  const zero = createWeek(1, blank.start);
  zero.days = [{ ...blankDay(0), mode: 'duration', hoursText: '0' }, blankDay(1)];
  const worked = createWeek(2, blank.start, true);
  worked.days[0].breaks = [{ id: 1, text: '17' }];
  worked.days.push({ ...blankDay(2), mode: 'duration', hoursText: '2', minutesText: '30' }, blankDay(5));
  const invalid = createWeek(3, blank.start, true);
  invalid.days.push({ ...blankDay(2), startText: '9am' });
  const summaries = weekHistory([blank, zero, worked, invalid]);
  assert.equal(summaries.find(entry => entry.week.id === 0)?.summary, 'No hours entered');
  assert.equal(summaries.find(entry => entry.week.id === 1)?.summary, '0h 0m net - 1 entered day');
  assert.equal(summaries.find(entry => entry.week.id === 2)?.summary, '10h 13m net - 2 entered days');
  assert.equal(summaries.find(entry => entry.week.id === 3)?.summary, 'Needs attention - incomplete or invalid hours');
});

test('copying a week changes dates and identity while deeply preserving independent inputs, pay and goals', () => {
  const source = { ...createWeek(7, '2026-12-28', true), restored: true,
    goal: { enabled: true, hours: '40', minutes: '15' } };
  source.days[0].breaks = [{ id: 3, text: '30' }];
  source.days.push({ ...blankDay(2), mode: 'duration', hoursText: '0' }, { ...blankDay(5), startText: '10am' });
  source.pay.enabled = true;
  source.pay.rate = '20';
  const library = { version: 1 as const, activeId: 7, weeks: [source, createWeek(11, '2027-01-11')] };
  const original = JSON.stringify(library);
  const result = addWeek(library, '2027-01-04', true);
  const copied = result.weeks[2];
  assert.equal(result.activeId, 12);
  assert.equal(copied.id, 12);
  assert.equal(copied.start, '2027-01-04');
  assert.equal(copied.restored, undefined);
  assert.deepEqual(copied.days, source.days);
  assert.deepEqual(copied.pay, source.pay);
  assert.deepEqual(copied.goal, source.goal);
  assert.equal(evaluateWeek(copied.days).totals, null);
  assert.equal(dayDate(copied.start, copied.days[2].id), '2027-01-09');
  copied.days[0].breaks[0].text = '60';
  copied.pay.rate = '25';
  copied.goal!.hours = '32';
  assert.equal(JSON.stringify(library), original);
  assert.deepEqual(readWeeks(JSON.stringify(result)), result);
  const blank = addWeek(library, '2027-01-04').weeks[2];
  assert.deepEqual(blank.days, [blankDay(0)]);
  assert.equal(blank.pay.enabled, false);
  assert.equal(blank.pay.rate, '');
  assert.equal(blank.goal, undefined);
});

test('new weeks reject duplicate dates, invalid dates and ID overflow without changing existing data', () => {
  const library = { version: 1 as const, activeId: 0, weeks: [createWeek(0, '2026-12-28')] };
  const original = JSON.stringify(library);
  for (const copy of [false, true]) {
    assert.throws(() => addWeek(library, '2027-02-29', copy), /real new-week date/);
    assert.throws(() => addWeek(library, library.weeks[0].start, copy), /already saved/);
    assert.throws(() => addWeek({ ...library, activeId: 99 }, '2027-01-04', copy), /could not be found/);
    assert.throws(() => addWeek({ ...library, weeks: [createWeek(Number.MAX_SAFE_INTEGER, '2026-12-28')] }, '2027-01-04', copy), /assign an ID/);
  }
  assert.equal(JSON.stringify(library), original);
});

test('copying a shift retains the destination date slot and independently editable breaks', () => {
  const source = { ...blankDay(0, true), breaks: [{ id: 3, text: '30' }] };
  const copy = copyDay(source, blankDay(2));
  assert.equal(copy.id, 2);
  assert.equal(evaluateWeek([copy]).totals?.worked, 450);
  copy.breaks[0].text = '60';
  assert.equal(source.breaks[0].text, '30');
});

test('CSV exports exact minutes, blank and explicit zero days; invalid data blocks export', () => {
  const week = createWeek(0, '2026-12-28', true);
  week.days.push(blankDay(1), { ...blankDay(2), mode: 'duration', hoursText: '0' });
  week.days[0].breaks.push({ id: 0, text: '17' });
  const { csv, text } = weekExport(week);
  assert.ok(csv.includes('2026-12-28,Entered,480,17,463,7.72\r\n'));
  assert.ok(csv.includes('2026-12-29,Not entered,0,0,0,0.00\r\n'));
  assert.ok(csv.includes('2026-12-30,Entered,0,0,0,0.00\r\n'));
  assert.ok(csv.endsWith('Total,,480,17,463,7.72\r\n'));
  assert.ok(text.includes('7h 43m'));
  week.days[1].startText = '9am';
  assert.throws(() => weekExport(week), /invalid days/);
  week.start = 'not-a-date';
  assert.throws(() => weekExport(week), /date/);
});
