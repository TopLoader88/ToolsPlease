import { Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareSummary(text: string) {
  await Share.share({ message: text, title: 'Tools, Please weekly hours' });
}

export async function exportCsv(csv: string, start: string) {
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device. Use Share summary instead.');
  const file = new File(Paths.cache, `tools-please-hours-${start}.csv`);
  try {
    file.write(csv);
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Export weekly hours' });
  } finally {
    if (file.exists) file.delete();
  }
}
