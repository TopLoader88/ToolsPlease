import { copyDay, evaluateWeek, type Day } from './savedWeeks';

export interface DayUndo {
  days: Day[];
  selectedDay: number;
  action: 'removal' | 'copy';
}

export interface DayEditState {
  days: Day[];
  selectedDay: number;
  history: DayUndo[];
}

export function editDays(state: DayEditState, action: 'remove' | 'copy' | 'undo'): DayEditState {
  const { days, selectedDay, history } = state;
  if (action === 'undo') {
    const previous = history[history.length - 1];
    if (!previous) throw new Error('No day removal or copy is available to undo.');
    return { days: previous.days, selectedDay: previous.selectedDay, history: history.slice(0, -1) };
  }
  if (!days[selectedDay]) throw new Error('Choose a day to edit.');
  let next: Day[];
  if (action === 'remove') {
    if (days.length === 1) throw new Error('Keep at least one day in the week.');
    next = days.filter((_, index) => index !== selectedDay);
  } else {
    if (selectedDay < 1 || !evaluateWeek([days[selectedDay - 1]]).days[0].result) {
      throw new Error('The previous day needs valid hours before copying.');
    }
    next = days.map((day, index) => index === selectedDay ? copyDay(days[selectedDay - 1], day) : day);
  }
  return {
    days: next, selectedDay: action === 'remove' ? 0 : selectedDay,
    history: [...history, {
      days: days.map(day => copyDay(day, day)), selectedDay, action: action === 'remove' ? 'removal' : 'copy',
    }],
  };
}
