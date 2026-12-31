import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { MAX_BACKUP_BYTES } from './weekBackup';

export async function exportBackupFile(json: string, filename: string) {
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, filename);
  try {
    file.write(json);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save hours backup',
    });
  } finally {
    if (file.exists) file.delete();
  }
}

export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true, multiple: false,
  });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error('Choose a backup file no larger than 5 MB.');
    return await file.text();
  } finally {
    if (file.exists) file.delete();
  }
}
