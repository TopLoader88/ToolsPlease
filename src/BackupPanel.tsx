import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAppearance } from './appearance';
import { exportBackupFile, pickBackupFile } from './backupFiles';
import { localDate, weekHistoryLabel, type WeekLibrary } from './savedWeeks';
import { makeToolStyles } from './toolStyles';
import { createBackup, readBackup, type WeekBackup } from './weekBackup';

export function BackupPanel({ library, fontsLoaded, onRestore }: {
  library: WeekLibrary;
  fontsLoaded: boolean;
  onRestore: (backup: WeekBackup) => Promise<void>;
}) {
  const { themes } = useAppearance();
  const styles = makeToolStyles(fontsLoaded, themes.time);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<WeekBackup | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Backup operation failed. Try again.'); }
    finally { setBusy(false); }
  }

  return <View style={styles.content}>
    <Text accessibilityRole="header" style={styles.label}>Hours backup & restore</Text>
    <Text style={styles.note}>
      JSON backs up all saved weeks, including unfinished entries, goals and pay settings. Files contain your hours and pay rates in readable text; store and share them carefully. Tip settings, opening tool, appearance and exchange rates are not included.
    </Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Export hours backup" disabled={busy}
      style={[styles.button, busy && styles.disabled]} onPress={() => { void run(async () => {
        await exportBackupFile(createBackup(library), `tools-please-hours-backup-${localDate()}.json`);
        setNotice('Backup download or sharing opened. Keep the saved JSON file to restore later.');
      }); }}>
      <Text style={styles.buttonText}>Export all weeks (JSON)</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Choose hours backup to restore" disabled={busy}
      style={[styles.button, busy && styles.disabled]} onPress={() => { void run(async () => {
        setPreview(null);
        const raw = await pickBackupFile();
        if (raw !== null) setPreview(readBackup(raw));
      }); }}>
      <Text style={styles.buttonText}>Choose backup to restore</Text>
    </Pressable>
    {preview && <View style={styles.result}>
      <Text accessibilityRole="header" style={styles.label}>Restore preview</Text>
      <Text style={styles.text}>Backup created: {new Date(preview.createdAt).toLocaleString()}</Text>
      <Text style={styles.text}>{preview.library.weeks.length} saved {preview.library.weeks.length === 1 ? 'week' : 'weeks'} will be added.</Text>
      <Text style={styles.note}>All existing weeks stay unchanged. Matching dates are added as separate copies, not merged or overwritten. Importing the same file again creates more copies. Your current week stays selected.</Text>
      {preview.library.weeks.slice(0, 10).map(week => <Text key={week.id} style={styles.text}>
        {weekHistoryLabel(week, preview.library.weeks)}: {week.days.length} {week.days.length === 1 ? 'day' : 'days'}{week.pay.enabled ? ', pay estimate enabled' : ''}
      </Text>)}
      {preview.library.weeks.length > 10 && <Text style={styles.note}>And {preview.library.weeks.length - 10} more weeks.</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel="Confirm restore as additional weeks" disabled={busy}
        style={[styles.button, busy && styles.disabled]} onPress={() => { void run(async () => {
          await onRestore(preview);
          setPreview(null); setNotice('Backup restored and saved on this device. Open Saved weeks to view the added copies.');
        }); }}>
        <Text style={styles.buttonText}>Add these weeks to this device</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel backup restore" disabled={busy}
        style={[styles.button, busy && styles.disabled]} onPress={() => { setPreview(null); setError(''); }}>
        <Text style={styles.buttonText}>Cancel restore</Text>
      </Pressable>
    </View>}
    {busy && <Text accessibilityLiveRegion="polite" style={styles.note}>Working on backup...</Text>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.note}>{notice}</Text>}
  </View>;
}
