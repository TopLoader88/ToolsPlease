import { Share } from 'react-native';
import { shareExport } from './shareExport';

export async function shareSummary(text: string) {
  await Share.share({ message: text, title: 'Tools, Please weekly hours' });
}

export async function exportCsv(csv: string, start: string) {
  await shareExport(csv, `tools-please-hours-${start}.csv`, {
    mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Export weekly hours',
  });
}
