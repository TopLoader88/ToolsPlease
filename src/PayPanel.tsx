import { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { formatMoney } from './calculator';
import { currencies } from './currencyConversion';
import { estimatePay } from './payEstimate';
import type { PaySettings } from './savedWeeks';
import { formatDuration } from './workTime';
import { useAppearance } from './appearance';
import { makeToolStyles } from './toolStyles';

export function PayPanel({ settings, onChange, minutes, fontsLoaded }: {
  settings: PaySettings;
  onChange: (patch: Partial<PaySettings>) => void;
  minutes: number[] | null;
  fontsLoaded: boolean;
}) {
  const { themes } = useAppearance();
  const theme = themes.time;
  const styles = makeToolStyles(fontsLoaded, theme);
  const [choosing, setChoosing] = useState(false);
  let estimate: ReturnType<typeof estimatePay> | null = null;
  let error = '';
  if (settings.enabled) {
    try {
      if (!minutes) throw new Error('Fix incomplete or invalid days before estimating pay.');
      estimate = estimatePay(minutes, settings);
    } catch (cause) { error = cause instanceof Error ? cause.message : 'Could not estimate pay.'; }
  }

  return <View style={styles.content}>
    <View style={styles.row}>
      <Text style={[styles.text, styles.grow]}>Optional pay estimate</Text>
      <Switch accessibilityLabel="Show pay estimate" value={settings.enabled}
        onValueChange={enabled => onChange({ enabled })}
        trackColor={{ false: theme.border, true: theme.accent }} />
    </View>
    {settings.enabled && <>
      <Text style={styles.note}>Gross pay before tax and deductions. Choose your own rules; no legal overtime rules are inferred.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose pay currency" style={styles.button}
        onPress={() => setChoosing(!choosing)}>
        <Text style={styles.buttonText}>Pay currency: {settings.currency}</Text>
      </Pressable>
      {choosing && <View style={styles.wrap}>{currencies.map(currency =>
        <Pressable key={currency.code} accessibilityRole="radio" accessibilityLabel={`Pay in ${currency.code}`}
          accessibilityState={{ checked: settings.currency === currency.code }} style={styles.button}
          aria-checked={settings.currency === currency.code}
          onPress={() => { onChange({ currency: currency.code, rate: '' }); setChoosing(false); }}>
          <Text style={styles.buttonText}>{currency.code}</Text>
        </Pressable>)}</View>}
      <Text style={styles.label}>Hourly rate ({settings.currency})</Text>
      <TextInput accessibilityLabel="Hourly pay rate" value={settings.rate} keyboardType="decimal-pad" maxLength={9}
        placeholder="Enter hourly rate" style={styles.input} onChangeText={rate => onChange({ rate })} />
      {(['daily', 'weekly'] as const).map(rule => <View key={rule} style={styles.content}>
        <View style={styles.row}>
          <Text style={[styles.text, styles.grow]}>{rule === 'daily' ? 'Daily' : 'Weekly'} overtime</Text>
          <Switch accessibilityLabel={`${rule} overtime`} value={settings[rule]}
            onValueChange={enabled => onChange({ [rule]: enabled })}
            trackColor={{ false: theme.border, true: theme.accent }} />
        </View>
        {settings[rule] && <>
          <Text style={styles.label}>Overtime after how many {rule} hours?</Text>
          <TextInput accessibilityLabel={`${rule} overtime threshold`} value={settings[`${rule}Hours`]}
            keyboardType="decimal-pad" maxLength={6} placeholder="Enter hours" style={styles.input}
            onChangeText={value => onChange({ [`${rule}Hours`]: value })} />
          <Text style={styles.label}>{rule === 'daily' ? 'Daily' : 'Weekly'} pay multiplier</Text>
          <TextInput accessibilityLabel={`${rule} overtime multiplier`} value={settings[`${rule}Multiplier`]}
            keyboardType="decimal-pad" maxLength={5} placeholder="Enter multiplier" style={styles.input}
            onChangeText={value => onChange({ [`${rule}Multiplier`]: value })} />
        </>}
      </View>)}
      {settings.daily && settings.weekly && <Text style={styles.note}>
        Daily overtime is counted first. Only the remaining hours count toward your weekly threshold; no minute receives both premiums.
      </Text>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {estimate && <View style={styles.result}>
        <Text style={styles.label}>Estimated gross pay</Text>
        <Text accessibilityLabel={`Estimated gross pay ${formatMoney(estimate.units, estimate.currency, estimate.digits)}`}
          style={styles.amount}>{formatMoney(estimate.units, estimate.currency, estimate.digits)}</Text>
        <Text style={styles.text}>Regular: {formatDuration(estimate.regular)}</Text>
        <Text style={styles.text}>Daily overtime: {formatDuration(estimate.daily)}</Text>
        <Text style={styles.text}>Weekly overtime: {formatDuration(estimate.weekly)}</Text>
        <Text style={styles.note}>Rounded once to the currency's minor unit. Not a payslip or legal entitlement calculation.</Text>
      </View>}
    </>}
  </View>;
}
