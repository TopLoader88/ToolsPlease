import { useRef, useState, type SetStateAction } from 'react';
import { ActivityIndicator, Keyboard, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { formatDuration, MAX_WORK_DAYS, parseWeeklyGoal } from './workTime';
import { makeToolStyles } from './toolStyles';
import { useAppearance } from './appearance';
import { TimeField } from './TimeField';
import { addWeek, blankDay, dayDate, dayLabel, evaluateWeek, initialWeeks, localDate,
  readWeeks, validDate, weekExport, weekHistory, weekHistoryLabel, weekRange, type Day } from './savedWeeks';
import { useDeviceState } from './useDeviceState';
import { exportCsv, shareSummary } from './shareWeek';
import { PayPanel } from './PayPanel';
import { BackupPanel } from './BackupPanel';
import { mergeBackup } from './weekBackup';
import { editDays, type DayUndo } from './dayUndo';
import { tabKeyboard } from './tabKeyboard';

export function TimeCalculator({ fontsLoaded, onScrollToOffset }: {
  fontsLoaded: boolean;
  onScrollToOffset: (offset: number) => void;
}) {
  const { themes } = useAppearance();
  const theme = themes.time;
  const styles = makeToolStyles(fontsLoaded, theme);
  const storage = useDeviceState('tools-please:weeks:v1', initialWeeks, readWeeks);
  const savedWeek = storage.value.weeks.find(entry => entry.id === storage.value.activeId)!;
  const days = savedWeek.days;
  const [selectedDay, setSelectedDay] = useState(0);
  const [saveNotice, setSaveNotice] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [newStart, setNewStart] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [copyPreview, setCopyPreview] = useState(false);
  const [creating, setCreating] = useState(false);
  const [weekNotice, setWeekNotice] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const [sharing, setSharing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [undoHistory, setUndoHistory] = useState<Record<number, DayUndo[]>>({});
  const dayEditorOffset = useRef(0);
  const weeklyTotalOffset = useRef(0);

  if (!storage.ready) return <ActivityIndicator accessibilityLabel="Loading saved weeks" color={theme.accent} />;
  if (creating) return <View style={styles.content} accessibilityState={{ busy: true }}>
    <ActivityIndicator accessibilityLabel="Saving new week" color={theme.accent} />
    <Text accessibilityLiveRegion="polite" style={styles.note}>Saving new week on this device...</Text>
  </View>;

  const day = days[selectedDay];
  const week = evaluateWeek(days);
  const { result, error, empty } = week.days[selectedDay];
  const emptyDays = week.days.filter(entry => entry.empty).length;
  const history = undoHistory[savedWeek.id] ?? [];
  const latestUndo = history[history.length - 1];
  const goal = savedWeek.goal ?? { enabled: false, hours: '', minutes: '' };
  const goalMinutes = goal.enabled ? parseWeeklyGoal(goal.hours, goal.minutes) : null;
  const entries = showHistory ? weekHistory(storage.value.weeks, historySearch) : [];

  function setDays(next: SetStateAction<Day[]>, keepHistory = false) {
    setSaveNotice('');
    if (!keepHistory) setUndoHistory(current => ({ ...current, [savedWeek.id]: [] }));
    storage.update(current => ({ ...current, weeks: current.weeks.map(entry => entry.id === current.activeId
      ? { ...entry, days: typeof next === 'function' ? next(entry.days) : next } : entry) }));
  }

  function applyDayAction(action: 'remove' | 'copy' | 'undo') {
    Keyboard.dismiss();
    const next = editDays({ days, selectedDay, history }, action);
    setDays(next.days, true);
    setUndoHistory(current => ({ ...current, [savedWeek.id]: next.history }));
    selectDay(next.selectedDay);
  }

  function patchWeek(patch: Partial<typeof savedWeek>) {
    setSaveNotice('');
    setWeekNotice('');
    storage.update(current => ({ ...current,
      weeks: current.weeks.map(entry => entry.id === current.activeId ? { ...entry, ...patch } : entry) }));
  }

  function updateDay(patch: Partial<Day>) {
    setSaveNotice('');
    setDays(current => current.map((entry, index) => index === selectedDay ? { ...entry, ...patch } : entry));
  }

  function selectDay(index: number) {
    setSaveNotice('');
    setSelectedDay(index);
  }

  async function share(csv: boolean) {
    setActionError('');
    setSharing(true);
    try {
      const output = weekExport(savedWeek);
      if (csv) await exportCsv(output.csv, savedWeek.start);
      else await shareSummary(output.text);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not share this week. Try again.');
    } finally { setSharing(false); }
  }

  async function startWeek(copyCurrent: boolean) {
    Keyboard.dismiss();
    setActionError('');
    setCreating(true);
    try {
      await storage.restore(addWeek(storage.value, newStart, copyCurrent));
      selectDay(0); setDeleteId(null); setCopyPreview(false); setShowHistory(false); setHistorySearch('');
      setWeekNotice(copyCurrent
        ? 'Copied week saved on this device. Review all copied hours, breaks, pay settings and goals for the new dates.'
        : 'Blank week saved on this device. Your previous weeks are unchanged.');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not create this week. Nothing was added.');
    } finally { setCreating(false); }
  }

  return <View style={styles.content} pointerEvents={restoring ? 'none' : 'auto'} accessibilityState={{ busy: restoring }}>
    <Text accessibilityRole="header" style={styles.title}>Hours calculator</Text>
    <Text style={styles.note}>Add each day's hours. Your weekly total updates automatically.</Text>
    <Text style={styles.label}>Week starts (YYYY-MM-DD)</Text>
    <TextInput accessibilityLabel="Week start date" value={savedWeek.start} maxLength={10} placeholder="YYYY-MM-DD"
      style={styles.input} onChangeText={start => patchWeek({ start })} />
    {!validDate(savedWeek.start) && <Text accessibilityRole="alert" style={styles.error}>Enter a real date in YYYY-MM-DD format (1900 to 9998).</Text>}
    {!!weekNotice && <Text accessibilityLiveRegion="polite" style={styles.note}>{weekNotice}</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel="Saved weeks and new week" style={styles.button}
      accessibilityState={{ expanded: showHistory }} onPress={() => {
        setShowHistory(!showHistory); setNewStart(dayDate(savedWeek.start, 7) || localDate()); setActionError('');
        setCopyPreview(false); setDeleteId(null);
      }}><Text style={styles.buttonText}>Saved weeks / Start new week</Text></Pressable>
    {showHistory && <View style={styles.content}>
      <Text style={styles.note}>Weeks stay on this device. Newest start dates appear first; unfinished dates appear last. Starting or copying a week keeps the old one.</Text>
      <TextInput accessibilityLabel="Search saved weeks" value={historySearch} maxLength={100}
        placeholder="Search dates or copy label" style={styles.input}
        onChangeText={value => { setHistorySearch(value); setDeleteId(null); }} />
      {!!historySearch && <Pressable accessibilityRole="button" accessibilityLabel="Clear saved week search"
        style={styles.button} onPress={() => { setHistorySearch(''); setDeleteId(null); }}>
        <Text style={styles.buttonText}>Clear search</Text>
      </Pressable>}
      <Text accessibilityLiveRegion="polite" style={styles.note}>
        {entries.length} of {storage.value.weeks.length} saved {storage.value.weeks.length === 1 ? 'week' : 'weeks'}
      </Text>
      {entries.length === 0 && <Text style={styles.note}>No saved weeks match. Try a start/end date, year, month name, or restored-copy label.</Text>}
      {entries.map(({ week: entry, label, summary }) => <View key={entry.id} style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${label}`}
          accessibilityHint={summary}
          accessibilityState={{ selected: entry.id === savedWeek.id }}
          style={[styles.button, styles.grow, entry.id === savedWeek.id && styles.active]} onPress={() => {
            selectDay(0); setDeleteId(null); setCopyPreview(false); setWeekNotice(''); setActionError('');
            setNewStart(dayDate(entry.start, 7) || localDate());
            storage.update(current => ({ ...current, activeId: entry.id }));
          }}>
          <Text style={[styles.buttonText, entry.id === savedWeek.id && styles.activeText]}>{label}</Text>
          <Text style={[styles.note, { textAlign: 'center', marginTop: 4 }, entry.id === savedWeek.id && styles.activeText]}>
            {entry.id === savedWeek.id ? 'Current week - ' : ''}{summary}
          </Text>
        </Pressable>
        {storage.value.weeks.length > 1 && <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${label}`}
          style={styles.button} onPress={() => { setDeleteId(entry.id); setCopyPreview(false); }}><Text style={styles.buttonText}>Delete</Text></Pressable>}
      </View>)}
      {deleteId !== null && <View style={styles.content}>
        <Text accessibilityRole="alert" style={styles.error}>Permanently delete {weekHistoryLabel(storage.value.weeks.find(entry => entry.id === deleteId)!, storage.value.weeks)} from this device?</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Confirm delete week" style={styles.button} onPress={() => {
          selectDay(0);
          storage.update(current => {
            const weeks = current.weeks.filter(entry => entry.id !== deleteId);
            return { ...current, weeks, activeId: weeks.some(entry => entry.id === current.activeId) ? current.activeId : weeks[0].id };
          });
          setUndoHistory(current => {
            const next = { ...current };
            delete next[deleteId];
            return next;
          });
          setDeleteId(null);
        }}><Text style={styles.buttonText}>Delete week permanently</Text></Pressable>
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => setDeleteId(null)}><Text style={styles.buttonText}>Cancel deletion</Text></Pressable>
      </View>}
      <Text style={styles.label}>New week starts (YYYY-MM-DD)</Text>
      <TextInput accessibilityLabel="New week start date" value={newStart} maxLength={10} editable={!creating}
        onChangeText={value => { setNewStart(value); setCopyPreview(false); setActionError(''); }} style={styles.input} />
      <Pressable accessibilityRole="button" accessibilityLabel="Start new week" disabled={creating}
        style={[styles.button, creating && styles.disabled]} onPress={() => { void startWeek(false); }}>
        <Text style={styles.buttonText}>Start blank week (keep previous)</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Copy current week to new dates" disabled={creating}
        style={[styles.button, creating && styles.disabled]} onPress={() => {
          setDeleteId(null); setActionError('');
          try { addWeek(storage.value, newStart, true); setCopyPreview(true); }
          catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Could not prepare this week.'); }
        }}>
        <Text style={styles.buttonText}>Copy current week to new dates...</Text>
      </Pressable>
      {copyPreview && <View style={styles.result}>
        <Text accessibilityRole="header" style={styles.label}>Review week copy</Text>
        <Text style={styles.text}>From: {weekHistoryLabel(savedWeek, storage.value.weeks)}</Text>
        <Text style={styles.text}>To: {weekRange(newStart)}</Text>
        <Text style={styles.note}>Copies all {days.length} day {days.length === 1 ? 'entry' : 'entries'}, including recorded hours, blank/unfinished inputs, breaks, pay settings and goals. Date offsets stay the same. Review the copied hours before treating them as worked; the original stays unchanged.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Confirm copy week" disabled={creating}
          style={[styles.button, creating && styles.disabled]} onPress={() => { void startWeek(true); }}>
          <Text style={styles.buttonText}>Create independent copy</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel week copy" disabled={creating}
          style={[styles.button, creating && styles.disabled]} onPress={() => setCopyPreview(false)}>
          <Text style={styles.buttonText}>Cancel copy</Text>
        </Pressable>
      </View>}
      {!!actionError && <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text>}
    </View>}
    {latestUndo && <View style={styles.result}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Undo day ${latestUndo.action}`} style={styles.button}
        onPress={() => applyDayAction('undo')}>
        <Text style={styles.buttonText}>Undo {latestUndo.action === 'removal' ? 'removed day' : 'copied shift'} ({history.length} available)</Text>
      </Pressable>
      <Text style={styles.note}>Undo removals and copies in reverse order for this week. Editing day inputs or adding a day clears this week's undo history. Undo history ends when the app reloads.</Text>
    </View>}
    <View style={styles.wrap} accessibilityRole="tablist" accessibilityLabel="Week days"
      {...tabKeyboard(days.length, selectedDay, selectDay)}>
      {days.map((entry, index) => <Pressable key={entry.id} accessibilityRole="tab"
        accessibilityLabel={`Day ${index + 1}, ${dayLabel(savedWeek.start, entry.id)}`}
        aria-selected={selectedDay === index}
        tabIndex={selectedDay === index ? 0 : -1}
        accessibilityState={{ selected: selectedDay === index }} onPress={() => selectDay(index)}
        style={[styles.button, styles.dayButton, selectedDay === index && styles.active]}>
        <Text style={[styles.buttonText, selectedDay === index && styles.activeText]}>{dayLabel(savedWeek.start, entry.id)}</Text>
      </Pressable>)}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Add day" disabled={days.length === MAX_WORK_DAYS}
      style={[styles.button, days.length === MAX_WORK_DAYS && styles.disabled]} onPress={() => {
        if (days.length < MAX_WORK_DAYS) {
          const id = Array.from({ length: 7 }, (_, index) => index).find(value => !days.some(entry => entry.id === value))!;
          setDays([...days, blankDay(id)]);
          selectDay(days.length);
        }
      }}>
      <Text style={styles.buttonText}>{days.length === MAX_WORK_DAYS ? '7 days added (maximum)' : '+ Add day'}</Text>
    </Pressable>
    <View style={styles.row} onLayout={event => { dayEditorOffset.current = event.nativeEvent.layout.y; }}>
      <Text accessibilityRole="header" style={[styles.label, styles.grow]}>{dayLabel(savedWeek.start, day.id)}</Text>
      {days.length > 1 && <Pressable accessibilityRole="button" accessibilityLabel={`Remove day ${selectedDay + 1}, ${dayLabel(savedWeek.start, day.id)}`}
        style={styles.button} onPress={() => applyDayAction('remove')}>
        <Text style={styles.buttonText}>Remove day</Text>
      </Pressable>}
    </View>
    {selectedDay > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Copy previous day"
      disabled={!week.days[selectedDay - 1].result}
      style={[styles.button, !week.days[selectedDay - 1].result && styles.disabled]}
      onPress={() => applyDayAction('copy')}>
      <Text style={styles.buttonText}>Copy {dayLabel(savedWeek.start, days[selectedDay - 1].id)} into this day</Text>
    </Pressable>}
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Day input mode">
      {(['times', 'duration'] as const).map(mode => <Pressable key={mode} accessibilityRole="radio"
        accessibilityLabel={mode === 'times' ? 'Start/end times' : 'Hours only'} accessibilityState={{ checked: day.mode === mode }}
        aria-checked={day.mode === mode}
        onPress={() => updateDay({ mode })} style={[styles.button, styles.grow, day.mode === mode && styles.active]}>
        <Text style={[styles.buttonText, day.mode === mode && styles.activeText]}>{mode === 'times' ? 'Start/end times' : 'Hours only'}</Text>
      </Pressable>)}
    </View>
    {day.mode === 'times' ? <>
    <View>
      <Text style={styles.label}>Start time</Text>
      <TimeField key={day.id} label="Start time" value={day.startText} onChange={startText => updateDay({ startText })}
        fontsLoaded={fontsLoaded} />
    </View>
    <View>
      <Text style={styles.label}>End time</Text>
      <TimeField key={day.id} label="End time" value={day.endText} onChange={endText => updateDay({ endText })}
        fontsLoaded={fontsLoaded} />
    </View>
    <View style={styles.row}>
      <Text style={[styles.text, styles.grow]}>End is next day</Text>
      <Switch accessibilityLabel="End is next day" value={day.nextDay} onValueChange={nextDay => updateDay({ nextDay })}
        trackColor={{ false: theme.border, true: theme.accent }} thumbColor="#FFFFFF" />
    </View>
    </> : <>
      <Text style={styles.note}>Enter hours before breaks.</Text>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text style={styles.label}>Hours</Text>
          <TextInput accessibilityLabel="Day hours" value={day.hoursText} onChangeText={hoursText => updateDay({ hoursText })}
            keyboardType="number-pad" maxLength={2} placeholder="Enter hours" style={styles.input} />
        </View>
        <View style={styles.grow}>
          <Text style={styles.label}>Minutes (optional)</Text>
          <TextInput accessibilityLabel="Day minutes" value={day.minutesText} onChangeText={minutesText => updateDay({ minutesText })}
            keyboardType="number-pad" maxLength={2} placeholder="Optional" style={styles.input} />
        </View>
      </View>
    </>}
    <View>
      <Text style={styles.label}>Breaks (minutes)</Text>
      {day.breaks.map((item, index) => <View key={item.id} style={[styles.row, { marginBottom: 8 }]}>
        <TextInput accessibilityLabel={`Break ${index + 1} minutes`} value={item.text}
          onChangeText={text => updateDay({ breaks: day.breaks.map(entry => entry.id === item.id ? { ...entry, text } : entry) })}
          placeholder="Minutes" keyboardType="number-pad" maxLength={4} style={[styles.input, styles.grow]} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove break ${index + 1}`}
          onPress={() => updateDay({ breaks: day.breaks.filter(entry => entry.id !== item.id) })} style={styles.button}>
          <Text style={styles.buttonText}>Remove</Text>
        </Pressable>
      </View>)}
      <Pressable accessibilityRole="button" accessibilityLabel="Add break" style={styles.button}
        onPress={() => { const id = Math.max(0, ...day.breaks.map(entry => entry.id)) + 1; updateDay({ breaks: [...day.breaks, { id, text: '' }] }); }}>
        <Text style={styles.buttonText}>+ Add break</Text>
      </Pressable>
    </View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {empty && <Text style={styles.note}>Enter times or choose Hours only to add this day.</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel="Save day and view weekly total" disabled={empty || !!error || storage.saving}
      style={[styles.button, styles.active, (empty || !!error || storage.saving) && styles.disabled]} onPress={async () => {
        Keyboard.dismiss();
        try {
          await storage.save(storage.value);
          setSaveNotice('Week saved on this device.');
          onScrollToOffset(weeklyTotalOffset.current);
        } catch { setSaveNotice(''); }
      }}>
      <Text style={[styles.buttonText, styles.activeText]}>Save day & view weekly total</Text>
    </Pressable>
    <Text style={styles.note}>{storage.saving ? 'Saving on this device...' : 'Changes save automatically on this device. Clearing app/site data removes saved weeks.'}</Text>
    {!!storage.error && <Text accessibilityRole="alert" style={styles.error}>{storage.error}</Text>}
    <View style={styles.result} accessibilityLiveRegion="polite">
      <Text style={styles.label}>Day {selectedDay + 1} total after breaks</Text>
      <Text accessibilityLabel={empty ? `No hours entered for day ${selectedDay + 1}`
        : `Time after breaks ${result ? formatDuration(result.worked) : 'unavailable'}`} style={styles.amount}>
        {empty ? 'No hours yet' : result ? formatDuration(result.worked) : '--'}
      </Text>
      {result && <>
        <Text style={styles.text}>{day.mode === 'duration' ? 'Before breaks' : 'Elapsed'}: {formatDuration(result.elapsed)}</Text>
        <Text style={styles.text}>Breaks: {formatDuration(result.breakMinutes)}</Text>
        <Text style={styles.note}>Decimal hours: {(result.worked / 60).toFixed(2)}</Text>
      </>}
    </View>
    <View style={styles.result} accessibilityLiveRegion="polite"
      onLayout={event => { weeklyTotalOffset.current = event.nativeEvent.layout.y; }}>
      <Text accessibilityRole="header" style={styles.label}>Weekly total after breaks</Text>
      {!!saveNotice && <Text accessibilityLiveRegion="polite" style={styles.buttonText}>{saveNotice}</Text>}
      <Text accessibilityLabel={`Weekly total ${week.totals ? formatDuration(week.totals.worked) : 'unavailable'}`} style={styles.amount}>
        {week.totals ? formatDuration(week.totals.worked) : '--'}
      </Text>
      {week.totals ? <>
        <Text style={styles.text}>Total elapsed: {formatDuration(week.totals.elapsed)}</Text>
        <Text style={styles.text}>Total breaks: {formatDuration(week.totals.breakMinutes)}</Text>
        <Text style={styles.note}>Decimal hours: {(week.totals.worked / 60).toFixed(2)}</Text>
        {goal.enabled && goalMinutes !== null && <Text style={styles.buttonText}>
          {week.totals.worked < goalMinutes
            ? `${formatDuration(goalMinutes - week.totals.worked)} left to reach your goal`
            : week.totals.worked === goalMinutes ? 'Weekly goal reached'
              : `${formatDuration(week.totals.worked - goalMinutes)} over your goal`}
        </Text>}
      </> : <Text accessibilityRole="alert" style={styles.error}>Fix incomplete or invalid entries to see the weekly total.</Text>}
      {emptyDays > 0 && <Text style={styles.note}>{emptyDays} blank {emptyDays === 1 ? 'day is' : 'days are'} not included.</Text>}
      {week.days.map((entry, index) => <Pressable key={days[index].id} accessibilityRole="button"
        accessibilityLabel={`Edit day ${index + 1}, ${dayLabel(savedWeek.start, days[index].id)}`} onPress={() => {
          Keyboard.dismiss();
          selectDay(index);
          onScrollToOffset(dayEditorOffset.current);
        }} style={styles.option}>
        <Text style={styles.text}>{dayLabel(savedWeek.start, days[index].id)}</Text>
        <Text style={entry.empty ? styles.note : entry.result ? styles.buttonText : styles.error}>
          {entry.empty ? 'Add hours' : entry.result ? formatDuration(entry.result.worked) : 'Needs attention'}
        </Text>
      </Pressable>)}
    </View>
    <View style={styles.content}>
      <View style={styles.row}>
        <Text style={[styles.text, styles.grow]}>Optional weekly hours goal</Text>
        <Switch accessibilityLabel="Show weekly hours goal" value={goal.enabled}
          trackColor={{ false: theme.border, true: theme.accent }}
          onValueChange={enabled => patchWeek({ goal: { ...goal, enabled } })} />
      </View>
      {goal.enabled && <>
        <Text style={styles.note}>Choose a net-hours goal for this week. This is separate from overtime and pay rules.</Text>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Text style={styles.label}>Goal hours</Text>
            <TextInput accessibilityLabel="Weekly goal hours" value={goal.hours} keyboardType="number-pad"
              maxLength={3} placeholder="Enter hours" style={styles.input}
              onChangeText={hours => patchWeek({ goal: { ...goal, hours } })} />
          </View>
          <View style={styles.grow}>
            <Text style={styles.label}>Minutes (optional)</Text>
            <TextInput accessibilityLabel="Weekly goal minutes" value={goal.minutes} keyboardType="number-pad"
              maxLength={2} placeholder="Optional" style={styles.input}
              onChangeText={minutes => patchWeek({ goal: { ...goal, minutes } })} />
          </View>
        </View>
        {goalMinutes === null && <Text accessibilityRole="alert" style={styles.error}>
          Enter whole hours and minutes, up to 168 hours total. Minutes must be 0 to 59.
        </Text>}
      </>}
    </View>
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Share weekly summary" disabled={sharing}
        style={[styles.button, styles.grow, sharing && styles.disabled]} onPress={() => { void share(false); }}>
        <Text style={styles.buttonText}>Share summary</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Export weekly CSV" disabled={sharing}
        style={[styles.button, styles.grow, sharing && styles.disabled]} onPress={() => { void share(true); }}>
        <Text style={styles.buttonText}>Export CSV</Text>
      </Pressable>
    </View>
    <Text style={styles.note}>Share opens device sharing, or copies the summary when browser sharing is unavailable. CSV includes exact minutes and rounded decimal hours.</Text>
    <BackupPanel library={storage.value} fontsLoaded={fontsLoaded} onRestore={async backup => {
      setRestoring(true);
      try {
        await storage.restore(mergeBackup(storage.value, backup));
        setSaveNotice('');
      } finally { setRestoring(false); }
    }} />
    {!!actionError && !showHistory && <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text>}
    <PayPanel fontsLoaded={fontsLoaded} settings={savedWeek.pay} onChange={patch => patchWeek({ pay: { ...savedWeek.pay, ...patch } })}
      minutes={week.totals ? week.days.map(entry => entry.result?.worked ?? 0) : null} />
    <Text style={styles.note}>Dates label entries only. Shifts use wall-clock time up to 24 hours, without daylight-saving or time-zone adjustments.</Text>
  </View>;
}
