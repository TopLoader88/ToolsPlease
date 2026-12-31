export async function shareSummary(text: string, title = 'Tools, Please weekly hours') {
  if (navigator.share) {
    try { await navigator.share({ title, text }); }
    catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      throw error;
    }
  } else {
    await navigator.clipboard.writeText(text);
  }
}

export async function exportCsv(csv: string, start: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `tools-please-hours-${start}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
