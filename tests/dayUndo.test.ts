import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editDays, type DayEditState } from '../src/dayUndo';
import { blankDay, evaluateWeek } from '../src/savedWeeks';

function sample(): DayEditState {
  return {
    days: [
      { ...blankDay(0, true), breaks: [{ id: 2, text: '30' }] },
      { ...blankDay(2), mode: 'duration', hoursText: '6', minutesText: '15', breaks: [{ id: 8, text: '15' }] },
      { ...blankDay(5), startText: '9am', hoursText: '3', breaks: [{ id: 1, text: '' }] },
    ],
    selectedDay: 1, history: [],
  };
}

test('multiple copies and removals undo in reverse order with original selection and complete inputs', () => {
  const original = sample();
  const copied = editDays(original, 'copy');
  assert.equal(evaluateWeek([copied.days[1]]).totals?.worked, 450);
  assert.equal(copied.days[1].id, 2);
  const removed = editDays({ ...copied, selectedDay: 2 }, 'remove');
  assert.equal(removed.days.length, 2);
  assert.equal(removed.history.length, 2);
  const undoRemoval = editDays(removed, 'undo');
  assert.equal(undoRemoval.selectedDay, 2);
  assert.deepEqual(undoRemoval.days, copied.days);
  const undoCopy = editDays(undoRemoval, 'undo');
  assert.deepEqual(undoCopy, original);
  assert.equal(evaluateWeek([undoCopy.days[1]]).totals?.worked, 360);
});

test('undo restores sparse date slots and unfinished invalid days without editing the original snapshot', () => {
  const original = sample();
  const before = JSON.stringify(original);
  const removed = editDays({ ...original, selectedDay: 2 }, 'remove');
  assert.equal(evaluateWeek(removed.days).totals?.worked, 810);
  const restored = editDays(removed, 'undo');
  assert.deepEqual(restored.days.map(day => day.id), [0, 2, 5]);
  assert.equal(evaluateWeek(restored.days).totals, null);
  assert.equal(restored.days[2].hoursText, '3');
  assert.equal(restored.days[2].breaks[0].text, '');
  restored.days[0].breaks[0].text = '60';
  assert.equal(JSON.stringify(original), before);
});

test('day action guards prevent deleting the last day or copying empty/invalid inputs', () => {
  assert.throws(() => editDays(sample(), 'undo'), /No day/);
  assert.throws(() => editDays({ days: [blankDay(0)], selectedDay: 0, history: [] }, 'remove'), /at least one/);
  assert.throws(() => editDays({ ...sample(), selectedDay: 0 }, 'copy'), /previous day/);
  for (const previous of [blankDay(0), { ...blankDay(0), startText: '9am' }]) {
    assert.throws(() => editDays({ days: [previous, blankDay(1)], selectedDay: 1, history: [] }, 'copy'), /valid hours/);
  }
});
