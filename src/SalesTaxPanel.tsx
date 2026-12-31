import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { formatMoney, parseAmount } from './calculator';
import { calculateSalesTax, parseTaxRate, type TaxMode } from './salesTax';
import { countryTaxGuides, findTaxGuide, PRIVATE_CAVEAT, privateVehicleSources, STATE_RATE_DATE, STATE_SOURCE, stateRates, TAX_REVIEWED } from './taxGuidance';
import { getTaxDeviceLocation } from './taxDeviceLocation';
import { useAppearance } from './appearance';
import { appColors } from './themes';

export function SalesTaxPanel({ regionCode, fontsLoaded }: { regionCode: string | null; fontsLoaded: boolean }) {
  const { colors, dark } = useAppearance();
  const styles = makeStyles(dark);
  const [country, setCountry] = useState(regionCode ?? 'US');
  const [amountText, setAmountText] = useState('');
  const [rateText, setRateText] = useState('');
  const [mode, setMode] = useState<TaxMode>('add');
  const [privateSale, setPrivateSale] = useState(false);
  const [choosingCountry, setChoosingCountry] = useState(false);
  const [search, setSearch] = useState('');
  const [showStates, setShowStates] = useState(false);
  const [stateSearch, setStateSearch] = useState('');
  const [sourceError, setSourceError] = useState('');
  const [currencyText, setCurrencyText] = useState('USD');
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [detectedState, setDetectedState] = useState<typeof stateRates[number] | null>(null);
  const activeLookup = useRef<AbortController | null>(null);
  const guide = findTaxGuide(country);
  const currency = country === 'OTHER' ? currencyText.toUpperCase() : guide.currency;
  let currencyValid = /^[A-Z]{3}$/.test(currency);
  let digits = guide.digits;
  try {
    const options = new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions();
    if (country === 'OTHER') digits = options.maximumFractionDigits ?? 2;
  } catch { currencyValid = false; }
  const amount = digits <= 2 ? parseAmount(amountText, digits) : null;
  const rate = parseTaxRate(rateText);
  const result = currencyValid && amount !== null && rate !== null ? calculateSalesTax(amount, rate, mode) : null;
  const money = (value: number) => formatMoney(value, currency, digits);
  const font = { fontFamily: fontsLoaded ? 'Manrope' : undefined };
  const heading = { fontFamily: fontsLoaded ? 'ManropeSemi' : undefined };

  useEffect(() => () => {
    const controller = activeLookup.current;
    activeLookup.current = null;
    controller?.abort();
  }, []);

  function cancelLookup() {
    activeLookup.current?.abort();
    activeLookup.current = null;
    setLocating(false);
    setLocationMessage('');
    setDetectedState(null);
  }

  async function locateState() {
    if (activeLookup.current) return;
    const controller = new AbortController();
    activeLookup.current = controller;
    setLocating(true);
    setLocationMessage('');
    setDetectedState(null);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 20000);
    try {
      const detected = await getTaxDeviceLocation(controller.signal);
      if (controller.signal.aborted) return;
      if (!detected.countryCode) {
        setLocationMessage('No supported US state was found. Browser lookup covers US states only. Search states or choose your country manually; your selection and rate are unchanged.');
        return;
      }
      const nextGuide = findTaxGuide(detected.countryCode);
      if (nextGuide.code === 'OTHER') {
        setLocationMessage('Tax guidance is not available for the detected country. Choose a country or manual rate; your selection and rate are unchanged.');
        return;
      }
      if (detected.countryCode !== country) {
        if (nextGuide.currency !== currency) setAmountText('');
        setCountry(nextGuide.code);
        setRateText('');
      }
      setChoosingCountry(false);
      setSearch('');
      if (detected.state) {
        setDetectedState(detected.state);
        setStateSearch(detected.state[0]);
        setShowStates(true);
        setLocationMessage(`Found ${detected.state[1]}. Confirm the state, then check local taxes. No rate was applied automatically.`);
      } else {
        setShowStates(detected.countryCode === 'US');
        setStateSearch('');
        setLocationMessage(detected.countryCode === 'US'
          ? 'Found United States, but could not identify the state. Search states manually below.'
          : `Found ${nextGuide.name}. US state taxes do not apply to this location. Confirm the applicable local tax separately.`);
      }
    } catch (error) {
      if (activeLookup.current !== controller) return;
      setLocationMessage(timedOut
        ? 'Location lookup timed out. Try again or search states manually below.'
        : error instanceof Error ? error.message : 'Could not find your state. Search states manually below.');
    } finally {
      clearTimeout(timer);
      if (activeLookup.current === controller) {
        activeLookup.current = null;
        setLocating(false);
      }
    }
  }

  async function openSource(url: string) {
    setSourceError('');
    try { await Linking.openURL(url); }
    catch { setSourceError('Could not open the source. Try again when online.'); }
  }

  return <View style={styles.content}>
    <Text style={[styles.note, font]}>{Platform.OS === 'web'
      ? 'Optional US state lookup using browser location and bundled state boundaries. Coordinates stay in this browser and are not saved or sent to a geocoder.'
      : 'Optional country and state lookup using device location services. Native geocoding may require internet. Coordinates and your detected state are not saved.'}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Use location for state tax" disabled={locating} onPress={locateState}
      style={[styles.locationButton, locating && styles.disabled]}>
      {locating ? <ActivityIndicator color={colors.green} /> : <Feather name="navigation" size={18} color={colors.green} />}
      <Text style={[styles.link, heading]}>{locating ? 'Finding state...' : 'Use location for state tax'}</Text>
    </Pressable>
    {!!locationMessage && <Text accessibilityRole="alert" style={[styles.note, font]}>{locationMessage}</Text>}
    {detectedState && <Text accessibilityLabel={`Detected state ${detectedState[1]}`} style={[styles.text, heading]}>
      {detectedState[1]} statewide reference: {detectedState[2]}% (as of {STATE_RATE_DATE})
    </Text>}
    <Pressable accessibilityRole="button" accessibilityLabel="Choose tax country" onPress={() => setChoosingCountry(!choosingCountry)} style={styles.row}>
      <Text style={[styles.text, heading, styles.grow]}>{guide.name} / {currency}</Text>
      <Feather name={choosingCountry ? 'chevron-up' : 'chevron-down'} size={20} color={colors.green} />
    </Pressable>
    {choosingCountry && <>
      <TextInput accessibilityLabel="Search tax countries" placeholder="Search countries" value={search} onChangeText={setSearch} style={[styles.input, font]} />
      {countryTaxGuides.filter(option => `${option.name} ${option.code}`.toLowerCase().includes(search.toLowerCase())).map(option => (
        <Pressable key={option.code} accessibilityRole="radio" accessibilityLabel={option.name}
          accessibilityState={{ checked: option.code === country }} style={styles.row} onPress={() => {
            cancelLookup();
            if (option.currency !== guide.currency || option.code === 'OTHER') setAmountText('');
            setCountry(option.code); setChoosingCountry(false); setRateText(''); setSearch(''); setShowStates(false);
          }}>
          <Text style={[styles.text, font, styles.grow]}>{option.name}</Text>
          <Feather name={country === option.code ? 'check-circle' : 'circle'} size={20} color={colors.green} />
        </Pressable>
      ))}
    </>}
    {country === 'OTHER' && <>
      <Text style={[styles.label, heading]}>Currency code</Text>
      <TextInput accessibilityLabel="Tax currency code" value={currencyText} onChangeText={value => { setCurrencyText(value); setAmountText(''); }}
        autoCapitalize="characters" maxLength={3} style={[styles.input, font]} />
      {(!currencyValid || digits > 2) && <Text accessibilityRole="alert" style={styles.error}>Use a valid currency with zero, one or two minor-unit decimals.</Text>}
    </>}
    <View style={styles.row}>
      <Text style={[styles.text, heading, styles.grow]}>Private-party purchase</Text>
      <Switch accessibilityLabel="Private-party purchase" value={privateSale} onValueChange={setPrivateSale}
        trackColor={{ false: '#CBD5CE', true: '#146D4D' }} thumbColor="#FFFFFF" />
    </View>
    {privateSale && <Text style={[styles.note, font]}>{PRIVATE_CAVEAT}</Text>}
    <View style={styles.segment}>
      {([{ value: 'add', label: 'Add tax' }, { value: 'included', label: 'Tax included' }] as const).map(option => (
        <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label}
          accessibilityState={{ checked: mode === option.value }} onPress={() => setMode(option.value)}
          style={[styles.segmentButton, mode === option.value && styles.selected]}>
          <Text style={[styles.text, heading, mode === option.value && styles.selectedText]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
    <Text style={[styles.label, heading]}>{mode === 'add' ? 'Taxable price before tax' : 'Tax-inclusive amount'} ({currency})</Text>
    <TextInput accessibilityLabel="Tax purchase amount" value={amountText} onChangeText={setAmountText} keyboardType={digits === 0 ? 'number-pad' : 'decimal-pad'}
      placeholder={digits === 0 ? '0' : '0.00'} maxLength={9} style={[styles.input, font]} />
    <Text style={[styles.label, heading]}>Confirmed applicable rate (%)</Text>
    <TextInput accessibilityLabel="Sales tax rate" value={rateText} onChangeText={setRateText} keyboardType="decimal-pad" maxLength={8}
      placeholder="Enter rate" style={[styles.input, font]} />
    {(amount === null || (rateText !== '' && rate === null)) && <Text accessibilityRole="alert" style={styles.error}>Enter a valid amount and a rate from 0 to 100, with up to four rate decimals.</Text>}
    <Text style={[styles.note, font]}>Estimate for a single taxable amount and rate. No tip is added. For mixed-rate or partially exempt purchases, calculate each taxable portion separately.</Text>
    <View style={styles.result}>
      {[
        ['Before tax', result ? money(result.subtotal) : '--'],
        ['Sales / use tax', result ? money(result.tax) : '--'],
        ['Total with tax', result ? money(result.total) : '--'],
      ].map(([label, value]) => <View key={label} style={styles.resultRow}>
        <Text style={[styles.text, font, styles.grow]}>{label}</Text>
        <Text accessibilityLabel={`${label} ${value}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.value, heading]}>{value}</Text>
      </View>)}
    </View>
    <Text style={[styles.referenceTitle, heading]}>{guide.reference}</Text>
    <Text style={[styles.note, font]}>{guide.note}</Text>
    {country !== 'OTHER' && <Pressable accessibilityRole="link" accessibilityLabel="Tax authority source" style={styles.row} onPress={() => openSource(guide.url)}>
      <Text style={[styles.link, heading, styles.grow]}>{country === 'US' ? 'State rate reference source' : 'Tax authority source'}</Text><Feather name="external-link" size={16} color={colors.green} />
    </Pressable>}
    {country === 'US' && <>
      <Pressable accessibilityRole="button" accessibilityLabel="US state tax reference" style={styles.row} onPress={() => setShowStates(!showStates)}>
        <Text style={[styles.text, heading, styles.grow]}>US state tax reference</Text><Feather name={showStates ? 'chevron-up' : 'chevron-down'} size={20} color={colors.green} />
      </Pressable>
      {showStates && <>
        <Text style={[styles.note, font]}>Snapshot as of {STATE_RATE_DATE}. Reference only: these rates are not automatically used in the calculation.</Text>
        <TextInput accessibilityLabel="Search states" placeholder="State name or abbreviation" value={stateSearch} onChangeText={setStateSearch} style={[styles.input, font]} />
        {stateRates.filter(([code, name]) => {
          const query = stateSearch.trim().toLowerCase();
          return query.length === 2 ? code.toLowerCase() === query : name.toLowerCase().includes(query);
        }).map(([code, name, rateValue]) => <View key={code} style={styles.row}>
          <Text style={[styles.text, font, styles.grow]}>{name}</Text><Text style={[styles.text, heading]}>{rateValue}%</Text>
        </View>)}
        <Pressable accessibilityRole="link" accessibilityLabel="State tax reference source" onPress={() => openSource(STATE_SOURCE)} style={styles.row}>
          <Text style={[styles.link, heading]}>Tax Foundation July 2026 table</Text>
        </Pressable>
      </>}
      {privateSale && privateVehicleSources.map(source => <View key={source.url} style={styles.reference}>
        <Text style={[styles.text, heading]}>{source.name}</Text>
        <Text style={[styles.note, font]}>{source.note}</Text>
        <Pressable accessibilityRole="link" accessibilityLabel={source.name} style={styles.row} onPress={() => openSource(source.url)}>
          <Text style={[styles.link, heading]}>Official vehicle tax rules</Text><Feather name="external-link" size={16} color={colors.green} />
        </Pressable>
      </View>)}
    </>}
    <Text style={[styles.note, font]}>Sources reviewed {TAX_REVIEWED}. Rates and rules may change. Reference coverage is limited to listed countries; this is not a determination of tax liability.</Text>
    {!!sourceError && <Text accessibilityRole="alert" style={styles.error}>{sourceError}</Text>}
  </View>;
}

function makeStyles(dark: boolean) {
  const colors = appColors(dark);
  return StyleSheet.create({
  content: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  grow: { flex: 1 },
  text: { fontSize: 14, color: colors.ink, lineHeight: 22 },
  label: { fontSize: 13, color: colors.muted, marginTop: 6 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 6, minHeight: 50, fontSize: 18, color: colors.ink, paddingHorizontal: 14, paddingVertical: 10 },
  note: { fontSize: 12, lineHeight: 20, color: colors.muted },
  error: { fontSize: 13, lineHeight: 20, color: colors.error },
  segment: { flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: 6, overflow: 'hidden' },
  segmentButton: { flex: 1, minHeight: 48, paddingHorizontal: 6, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.green },
  selectedText: { color: colors.onAccent },
  result: { borderTopWidth: 2, borderBottomWidth: 1, borderColor: colors.green, paddingVertical: 10 },
  resultRow: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 44 },
  value: { flex: 1, textAlign: 'right', fontSize: 21, color: colors.green, fontVariant: ['tabular-nums'] },
  referenceTitle: { fontSize: 16, color: colors.ink, marginTop: 14 },
  link: { fontSize: 13, color: colors.green, lineHeight: 20 },
  reference: { gap: 8, marginTop: 12 },
  locationButton: { flexDirection: 'row', gap: 10, minHeight: 50, alignItems: 'center', justifyContent: 'center', padding: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.mint, borderRadius: 6 },
  disabled: { opacity: 0.5 },
  });
}