import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { makeToolStyles } from './toolStyles';
import type { CalculatorTheme } from './themes';

type OfflinePhase = 'preparing' | 'ready' | 'update' | 'unavailable' | 'preview' | 'error';

export function OfflineStatus({ fontsLoaded, theme }: { fontsLoaded: boolean; theme: CalculatorTheme }) {
  const styles = makeToolStyles(fontsLoaded, theme);
  const [phase, setPhase] = useState<OfflinePhase>('preparing');
  const [online, setOnline] = useState(navigator.onLine);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const scope = document.querySelector('meta[name="tools-please-offline"]')?.getAttribute('content');
    if (!scope) { setPhase('preview'); return; }
    if (!('serviceWorker' in navigator) || !window.isSecureContext) { setPhase('unavailable'); return; }
    let alive = true;
    let registration: ServiceWorkerRegistration | undefined;
    const workers = new Set<ServiceWorker>();
    setPhase('preparing');
    const timer = window.setTimeout(() => { if (alive) setPhase('error'); }, 45000);
    const showStatus = () => {
      if (!alive || !registration) return;
      if (registration.waiting) { window.clearTimeout(timer); setPhase('update'); }
      else if (registration.active?.state === 'activated') { window.clearTimeout(timer); setPhase('ready'); }
    };
    const stateChanged = (event: Event) => {
      showStatus();
      if (alive && event.target instanceof ServiceWorker && event.target.state === 'redundant'
        && !registration?.active) { window.clearTimeout(timer); setPhase('error'); }
    };
    const watchInstall = () => {
      const worker = registration?.installing;
      if (worker && !workers.has(worker)) {
        workers.add(worker);
        worker.addEventListener('statechange', stateChanged);
      }
      showStatus();
    };
    navigator.serviceWorker.register(`${scope}sw.js`, { scope, updateViaCache: 'none' }).then(next => {
      if (!alive) return;
      registration = next;
      registration.addEventListener('updatefound', watchInstall);
      watchInstall();
    }).catch(() => { window.clearTimeout(timer); if (alive) setPhase('error'); });
    const connectionChanged = () => setOnline(navigator.onLine);
    window.addEventListener('online', connectionChanged);
    window.addEventListener('offline', connectionChanged);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      registration?.removeEventListener('updatefound', watchInstall);
      workers.forEach(worker => worker.removeEventListener('statechange', stateChanged));
      window.removeEventListener('online', connectionChanged);
      window.removeEventListener('offline', connectionChanged);
    };
  }, [attempt]);

  const messages: Record<OfflinePhase, string> = {
    preparing: 'Preparing offline access. Keep this page open while online.',
    ready: 'Ready offline on this browser. Online rates and external sources still need internet.',
    update: 'App update ready. Close all Tools, Please tabs and windows, then reopen to update. No forced reload will interrupt your edits.',
    unavailable: 'Offline startup is unavailable in this browser. You can still use the app online.',
    preview: 'Offline startup is available in the published web app, not the development preview.',
    error: 'Offline setup failed. Reconnect and retry; saved weeks are unchanged.',
  };
  return <View style={[styles.content, { marginTop: 16 }]}>
    {!online && <Text accessibilityLiveRegion="polite" style={styles.note}>
      You are offline. Use local calculations or an explicitly selected saved/manual exchange rate.
    </Text>}
    <Text accessibilityLiveRegion="polite" accessibilityRole={phase === 'error' ? 'alert' : undefined}
      style={phase === 'error' ? styles.error : styles.note}>{messages[phase]}</Text>
    {phase === 'error' && <Pressable accessibilityRole="button" accessibilityLabel="Retry offline setup"
      style={styles.button} onPress={() => setAttempt(current => current + 1)}>
      <Text style={styles.buttonText}>Retry offline setup</Text>
    </Pressable>}
  </View>;
}
