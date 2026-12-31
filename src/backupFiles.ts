import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { MAX_BACKUP_BYTES } from './weekBackup';
import { shareExport } from './shareExport';

export async function exportBackupFile(json: string, filename: string) {
  await shareExport(json, filename, {
    mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save hours backup',
  });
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
