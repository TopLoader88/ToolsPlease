import { MAX_BACKUP_BYTES } from './weekBackup';

export async function exportBackupFile(json: string, filename: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.style.display = 'none';
    input.addEventListener('cancel', () => { input.remove(); resolve(null); }, { once: true });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) { resolve(null); return; }
      if (file.size > MAX_BACKUP_BYTES) { reject(new Error('Choose a backup file no larger than 5 MB.')); return; }
      file.text().then(resolve, reject);
    }, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}
