import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareExport(contents: string, filename: string, options: Sharing.SharingOptions) {
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, filename.replace(/(\.[^.]+)$/, `-${Date.now()}$1`));
  file.write(contents);
  // Android may return before the receiving app reads the URI. Let the OS reclaim this cached file.
  await Sharing.shareAsync(file.uri, options);
}
