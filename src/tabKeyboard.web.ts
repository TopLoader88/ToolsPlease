import type { KeyboardEvent } from 'react';

export function tabKeyboard(count: number, selected: number, select: (index: number) => void) {
  return {
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      let next: number;
      switch (event.key) {
        case 'ArrowRight': next = (selected + 1) % count; break;
        case 'ArrowLeft': next = (selected + count - 1) % count; break;
        case 'Home': next = 0; break;
        case 'End': next = count - 1; break;
        default: return;
      }
      event.preventDefault();
      select(next);
      event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next].focus();
    },
  };
}
