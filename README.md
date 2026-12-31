# Tools, Please

Android-first calculator built with Expo and TypeScript. A top switch selects **Tip**, **Hours**, or **Currency**, with Tip selected on first launch. The opening tip screen shows the bill, percentage, receipt tip and total. First launch selects 15%; subsequent launches restore the last selected percentage, including custom values and zero. Switching tools preserves the current inputs during the session and never changes the saved tip settings.

[Open the Tools, Please downloads folder](downloads/README.md) for the iPhone/browser link and the latest Android preview download.

Each tab has a matching header title and color theme: **Tip, please.** in green, **Hours, please.** in purple, and **Currency, Converter.** in blue. The active tab, header icon, controls, result cards, and surrounding background use that tool's theme. The browser page title changes with the active tab. The app's Android launcher and web app name are **Tools, Please**; existing Android installations need a newly built APK to show the new name. The package ID and Expo slug stay unchanged for update continuity. New APK downloads use the filename `tools-please-android.apk`; older releases keep their existing download links.

Choose **System**, **Light**, or **Dark** beneath the calculator. System follows device appearance by default; your choice is saved locally. All three tools and optional panels retain their tool colors with readable dark palettes.

Open **App settings** beneath the calculator to choose which tool opens next time: **Tip**, **Hours**, **Currency**, or **Last used**. Tip remains the default until you choose otherwise. This preference and the last-used tool are stored only on this device, separately from tip settings and hours backups. Changing the opening preference does not switch your current tool or discard its inputs.

Calculator and dated-day tabs expose their selected state to assistive technology. On the web, use Left/Right arrows to cycle a focused tab, or Home/End for the first/last tab; Tab moves onward to the active calculator's controls. Hidden calculators are excluded from accessibility navigation, while their session inputs remain intact. Exported web pages provide a visible keyboard-focus outline.

## Currency and hours tools

**Currency** converts between USD, EUR, GBP, JPY, CAD, AUD, CHF, CNY, INR, MXN, KRW, NZD, SGD and HKD. Choose the source and destination, enter an amount, and press **Get latest rate**. Only the currency pair is sent to the [Frankfurter public API](https://frankfurter.dev/); the amount is not sent. No request is made at launch or just by opening the currency tool. Online rates are daily reference rates, not live bank quotes, and their reference date is displayed. Refresh to request a newer rate. Network failures are shown explicitly; the app never silently substitutes a rate.

Choose **Manual rate** to work offline: enter how many destination units equal **1 source unit**. Rates must be positive, at most 1,000,000, with up to 12 decimal places. Source amounts are limited to 999999.99 (999999 for whole-unit currencies). Conversion uses integer minor units and exact decimal-rate arithmetic, rounding half up once to destination cents or whole yen/won. Estimates exclude fees and bank markups. Changing the pair clears the active rate; changing the source currency or swapping also clears the amount to avoid relabeling old money. Identical currencies use 1:1 without a network request.

The last successfully fetched online rate, exact currency pair, reference date and fetch time are stored on this device. **Use saved rate** appears only for that same pair and must be selected explicitly; a failed network request never silently activates it. Saved rates are labeled, and any rate whose reference date or fetch time is over 24 hours old (or ahead of the device clock) shows an outdated-reference warning, including weekends. Refresh when online. Conversion amounts and manual rates are not saved. Offline browser startup is prepared separately as described below; exchange rates are never supplied by the offline app cache.

**Share conversion** sends a text summary through device/browser sharing, or copies it to the clipboard when browser sharing is unavailable. Enter an explicit valid amount (including zero) and select a valid rate first. The summary includes source/destination codes, exactly rounded amounts, the rate, manual or Frankfurter provenance, reference/fetch dates for online/saved rates, and any outdated-reference warning at sharing time. Same-currency summaries explicitly use 1:1. It never claims a live bank quote and excludes fees/markups. Sharing failures are displayed; canceling the browser share sheet does not show a false success. Sharing is only on request: the summary contains your amount, so check the recipient. It does not save amounts or manual rates, refresh a rate, or alter hours sharing.

**Hours** calculates a shift using start/end time pickers: Android opens a native clock picker, and iPhone/web uses the browser's time control. The opening day defaults to **9:00 AM to 5:00 PM** with no breaks, for an **8-hour total**. New days have no selected times. Use **Add break** for each unpaid break, entered in whole minutes; breaks can be edited or removed. For example, 8am to 5pm with a 30-minute lunch and a 15-minute break gives **8h 15m** (8.25 decimal hours). Select **End is next day** explicitly for overnight shifts. Total breaks cannot exceed elapsed time. The native picker dependency requires a newly built Android APK, not just a JavaScript reload.

Choose **Hours only** for any day to enter a duration without clock times, such as **8 hours**, or **7 hours and 30 minutes**. Enter whole hours and optional whole minutes (0 to 59), up to 24 hours total. This is the duration before breaks; any entered breaks are subtracted just as they are in start/end mode. Each day remembers both sets of inputs while switching modes, but only the selected mode contributes to the total.

Weekly totals update automatically as you type. Changes, including incomplete edits, save automatically on this device. Press **Save day & view weekly total** beneath the day inputs to dismiss the keyboard, wait for a successful device save, and scroll to the weekly summary. Select a day in that summary to return to its editor. Enter valid hours before using Save; the button is disabled for blank or invalid days and during writes. Storage failures are displayed, never reported as a successful save.

Use **Add day** for a weekly calculator with up to seven days. Each day has an independent input mode, times or duration, and breaks. Select a day to edit it, or remove a day you do not need. New days start with unselected time controls and word-only duration prompts, not numeric example values that could look like entered hours. They show **No hours yet** in the editor and **Add hours** in the weekly summary, contributing zero while keeping the existing total visible. Choosing that day's times or entering hours updates the total immediately. Partially entered or invalid days still show errors and block the total rather than being silently skipped. The weekly summary lists each day's net time and totals elapsed time, breaks, and net time in hours/minutes and decimal hours.

The first week starts on today's local date. Edit **Week starts (YYYY-MM-DD)** to anchor its seven dated slots; dates are labels, not elapsed-time calculations. Removing a day keeps other entries' dates unchanged. **Copy previous day** copies the preceding entry's mode, times/duration and independent breaks into the selected day while retaining its date. It replaces that day's inputs and is unavailable if the preceding day is empty or invalid. Daily shifts remain limited to 24 wall-clock hours; time zones and daylight-saving transitions are not calculated.

**Saved weeks / Start new week** opens device-local history with seven-day date ranges, including both years when a week crosses New Year. History shows newest start dates first, with unfinished dates last and newer entry IDs first for matching dates; it does not reorder the stored library or change which week is selected. Each entry shows its net hours and count of entered days, **No hours entered**, or **Needs attention** for incomplete/invalid hours. Entered zero-hour days stay distinct from blank days; invalid entries never show a misleading partial total.

Use **Search saved weeks** for a start/end date in YYYY-MM-DD format, year, displayed month name, or copy/entry label. Search is case-insensitive, shows the matching count, and never changes or deletes records. **Clear search** restores the whole list. Restored weeks keep **Restored copy** labels with stable entry numbers on this device, including during filtering. The restored marker survives backups; importing again creates another copy with a new number. Older same-date entries get distinct **Saved entry** numbers because their original provenance is unknown. Open/Delete controls and deletion confirmations use the same unique range labels. Open earlier weeks to edit them; deleting a saved week requires confirmation.

Enter **New week starts** and choose **Start blank week (keep previous)** for one blank day with pay/goal settings off (only first launch has the 9 AM-5 PM default). Or choose **Copy current week to new dates...**, check the source/destination preview and explicitly confirm **Create independent copy**. This copies all day inputs, including recorded hours, blank/unfinished entries and breaks, plus pay settings and goals. It preserves sparse day/date offsets, changes the week start, gives the copy a new ID, and does not inherit the restored-backup marker or day-undo history. Review all copied hours before treating them as worked; copying is not an assertion that new shifts were worked. Editing a copied day, break, goal or pay rate never changes the original.

Both creation options reject invalid/already-saved start dates and wait for a successful device save before selecting or displaying the new week. Canceling a copy adds nothing. Save failures keep the existing library and selection unchanged and leave the preview available to retry. New-week defaults update when another source week is opened; copying is always based on the explicitly shown current week, not the search results. All hours, dates and optional pay/goal settings remain on this device, with no account or cloud synchronization. Clearing app/browser data or uninstalling can remove them; export important records.

Removing a day or copying a previous shift adds a step to that week's **Undo** history. Use the visible Undo button repeatedly to recover actions in reverse order, including overwritten times/durations, break entries, date slots and the selected day. Each week has its own in-session history; switching days, weeks or calculator tabs does not discard it. Editing day inputs (including break changes and mode switches) or adding a new day clears that week's undo history so undo cannot overwrite subsequent manual edits. Pay and week-start edits remain unchanged by undo. Undo history is not saved across reloads or included in backups; the resulting restored day data is saved automatically like other edits. Whole-week deletion still requires confirmation and is not undoable.

Enable **Optional weekly hours goal** below the weekly summary to enter your own net-hours target, with whole hours and optional minutes, from explicit zero to 168 hours. The weekly summary shows the exact time remaining, goal reached, or time over your goal. Blank/invalid goals produce a prompt rather than an assumed 40-hour target. Incomplete/invalid days block progress just as they block the weekly total. Each week keeps its own goal, including unfinished goal inputs, in device storage and JSON backups; blank new weeks have no goal enabled, while explicit week copies retain the source goal. Day undo does not change goal settings. Goals never change pay/overtime thresholds or calculations and are not included in CSV/summary exports.

**Share summary** opens device/browser sharing or copies text to the clipboard when browser sharing is unavailable. **Export CSV** downloads a spreadsheet-friendly file on the web or opens file sharing on Android. Both require valid dates and complete valid entries, preserve the distinction between blank and zero-hour days, and include exact minute totals; decimal hours are rounded only for display. Pay estimates are not included in exported hours.

**Hours backup & restore** exports all saved weeks, optional goals and pay settings as a versioned JSON file. Unlike CSV, this preserves editable time/duration inputs, both modes' values, breaks, blank/zero days, unfinished edits and week dates. Older backups without goals remain compatible. It does not include tip settings, appearance, opening-tool settings or exchange rates. Files are readable, not encrypted: treat hours and pay rates as private, keep them in a safe location, and do not upload them to this repository.

Choose **Choose backup to restore**, select the JSON file (maximum 5 MB), and review its creation date, week count and sample week list. Nothing changes until **Add these weeks to this device** is confirmed. Restore adds independent copies with new IDs, leaving existing weeks and the current selection unchanged. Matching dates are not overwritten or combined; restoring the same file again adds more copies. Malformed or unsupported backups are rejected in full. Storage failures keep the existing on-screen library unchanged and leave the preview available to retry. Clearing app/site data still deletes local records, so keep the exported file outside the app. No upload is performed by the backup tool; Android's share destination or your browser's download location determines where the file goes.

On Android, JSON/CSV sharing uses uniquely named files in the app's cache. They are retained for the receiving app to finish reading and may later be reclaimed by the OS; the temporary cache is not your durable backup. Save the shared file to your chosen storage destination.

Enable **Optional pay estimate** to enter a supported currency and an hourly rate (explicit zero is allowed). Daily and weekly overtime are separately opt-in and require your own thresholds and multipliers, with no jurisdiction-based defaults. Thresholds must resolve to whole minutes; multipliers range from 1 to 10 with up to two decimals. When both rules are on, daily overtime is allocated first, then only the remaining minutes count against the weekly threshold, so no minute receives both premiums. Different legal overtime schemes, double time, averaging, taxes, deductions and allowances are not modeled. Estimates use net time after breaks and integer minor-unit arithmetic, rounding the final gross pay half up once. This is a configurable estimate, not a payslip or determination of legal entitlement.

## Try it

### Free iPhone and Browser Testing

Open [Tools, Please](https://TopLoader88.github.io/ToolsPlease/) in Safari on iPhone or any modern browser. The old [TipCalculator address](https://TopLoader88.github.io/TipCalculator/) redirects here, so existing shared iPhone links continue to work. No account, subscription, Apple developer membership or payment is required. GitHub Pages hosting is free for this public repository.

On iPhone, use Safari's **Share > Add to Home Screen** to install the web shortcut. This is the browser version, not a native App Store app. Open it online first and wait for **Ready offline on this browser** beneath App settings before relying on offline startup. A scoped service worker caches only this exported app's HTML, JavaScript (including state boundaries), fonts and icons. Tip, hours, manual currency conversion and explicitly selected saved rates then work without internet. Online rates, external sources and native country lookup still need their usual connections. The offline cache never stores API responses, exported backups, coordinates or user records.

Browser storage remembers the tip percentage, opening-tool preference, appearance, saved weeks/goals/pay settings and last fetched currency reference. Clearing site data, private browsing or browser/OS cache eviction can remove records or offline access; keep JSON backups outside the app. Offline setup failures are displayed with a retry button, and unsupported browsers are labeled. Safari/Home Screen behavior still needs physical iPhone testing.

Updates download in the background while online. **App update ready** asks you to close all Tools, Please tabs/windows and reopen, rather than forcing a reload during edits. Existing local records are not deleted by an app-cache update. The worker and cache are confined to the exported base path, so the GitHub Pages app does not take over other project sites or the old redirect. Development preview and Android do not register this web worker.

The main calculator, splitting, custom percentages and sales-tax estimates use the shared app code. Browser state lookup uses HTTPS geolocation and offline US boundaries after explicit permission. Automatic country lookup in the tipping-culture panel remains native-only; select a country manually there. This deployment does not change the existing Android APK.

The **Web Preview** workflow deploys on pushes to `main`. `npm run build:web` exports the browser app and prepares its offline manifest/worker; set `WEB_BASE_PATH=/ToolsPlease` when exporting for this GitHub Pages site. Leave it unset for root-hosted/local exports. When using a custom `expo export` output directory, run `node scripts/prepare-offline.mjs <output-directory>` with the same base-path environment afterward to include offline support. The workflow sets it automatically and requires Pages to use GitHub Actions as its build source. The separate legacy TipCalculator repository serves only the old-address redirect and compatibility downloads.

Run `npm ci`, then `npm run web -- --port 8086` for the browser preview. The VS Code task **Tip calculator: tax preview** starts the same preview. Android is the distribution target; browser preview does not support automatic country lookup.

Open **Split bill & tax** for equal shares and receipt-tax exclusion. Each person's bill and tip are divided in integer minor units, with remainders assigned explicitly.

Inside that optional panel, **Share tip & split** sends a receipt summary through device/browser sharing, or copies text when browser sharing is unavailable. Enter an explicit valid bill amount (including zero); if **Tip before tax** is on, enter the actual receipt tax, including explicit zero. Blank/invalid amounts and excessive tax keep sharing disabled. The summary includes currency, receipt bill, selected percentage, receipt tip, total, any entered tax exclusion and resulting tip base, plus each person's bill/tip/total when splitting. Bill and tip remainders go independently to the first listed people and sum exactly to the receipt totals. Tax is never added again; included service charges/gratuity are never inferred. Sharing failures are shown and retryable; canceling the browser share sheet does not report false success. Check the recipient because the summary includes your bill. Nothing is shared automatically or stored by this feature. The opening tip screen remains unchanged.

Open **Sales tax & private purchases** within that panel to calculate sales/use tax on a separately entered purchase. Choose **Add tax** for a before-tax price or **Tax included** to extract existing tax. Enter a confirmed applicable rate; blank means unknown, not zero. No tip is added by this tool, and it does not alter the restaurant bill or saved tip percentage.

**Use location for state tax** in the sales-tax panel finds the matching state reference after you explicitly allow location. In the browser, this uses bundled US state boundaries and does not send coordinates to a geocoding service. Browser lookup requires HTTPS or localhost and covers the US only. Android uses native country/state reverse geocoding, which may require internet. Detected states and coordinates are kept only for the open panel, never saved. The entered tax rate is not automatically replaced. A country change clears a previously entered rate and clears the purchase amount if the currency changes. If access is denied, lookup times out, or coverage is missing, manual country/state search remains available.

Bundled boundaries come from [US Atlas](https://github.com/topojson/us-atlas), with point-in-boundary checks performed by D3 Geo and TopoJSON. These are approximate geographic boundaries, not address-level tax jurisdiction boundaries. Confirm the state, especially near borders; district and local rates still need separate verification.

Private-party purchase mode shows jurisdiction and item-type warnings. It does not determine exemptions or legal tax liability. Vehicles can use special taxable values, use taxes and registration rules. Enter the confirmed taxable amount, not necessarily the cash price. Fees, credits, mixed-rate items and special valuation rules are not calculated automatically.

## Tax reference coverage

- All 50 US states plus DC: general statewide reference snapshot as of July 1, 2026, not address-level combined or restaurant-specific rates.
- All 27 EU members: standard VAT table last checked by Your Europe July 13, 2026. Reduced, product-specific and special-territory rates are not inferred.
- UK, Japan, Australia, Canada, New Zealand and Singapore: sourced standard-rate and exception guidance.
- Canada guidance does not replace a province-specific taxability determination.
- Other locations: manually entered rate and currency, with no invented guidance. The sales-tax calculator supports currencies with zero, one or two minor-unit decimals; it does not convert exchange rates. Use the separate Currency tool for conversion.

Every reference shows sources and the app's review date, October 6, 2026. References never automatically fill the rate field. Consult the receipt or applicable tax authority for the exact rate. Full research links and limitations are in [docs/tax-research.md](docs/tax-research.md).

Location is optional and requested only from its panel. Only the country choice is saved, never coordinates. Native reverse geocoding may use platform location services and require network access. No background tracking. Location never changes the tip percentage. Country changes that change currency clear the old bill and tax amounts.

## Install on Android through GitHub

The **Android APK** GitHub Actions workflow runs on pushes to `main` and can be started manually. It installs dependencies, runs checks, generates native Android files, builds a bundled release APK with test signing, and uploads an artifact named `tools-please-android`.

Push a version tag such as `v1.7.0` to create a prerelease with a directly downloadable `tools-please-android.apk`. The repository is public for testers: open **Releases** or the [downloads folder](downloads/README.md) on your phone and download the APK without signing in. Allow installation from that browser when Android asks. Core calculations work without Expo Go or a computer after installation. Device lookup and external source links may need internet.

Builds include ARM64 phone and x86_64 emulator support. Android 7+ is required by this React Native version. This is a preview APK, not a Play Store production release. The generated debug signing key is for testing only; protect a dedicated production key for store distribution. Preview data/signing continuity must be planned before moving to production.

## Emulator

An existing Pixel 5 AVD named `pw` was found on this machine. Its Android SDK and Java executables were not available on the current terminal path. With Android Studio, SDK and Java configured, `npm run android` builds and launches the app. A downloaded APK can also be installed with `adb install path/to/tools-please-android.apk`. Do not modify generated native directories; change Expo configuration instead.

## Checks

```sh
npm test
npm run typecheck
npm run check:build
npx expo export --platform android --output-dir dist-android
```

`npm run assets` regenerates the PNG app icons. `npm run build:android` generates the Android project but does not compile an APK on its own.

Expo SDK 54 was selected because the initially generated SDK 58 dependency set referenced an unpublished font package. Expo doctor passed on SDK 54. npm audit still reports transitive toolchain advisories after non-breaking fixes. Review and upgrade the SDK/dependencies before production; do not force an incompatible React Native upgrade merely to clear an audit report.

### Phone validation checklist

Browser interaction checks and Android bundling/CI do not replace native device tests. Physical Android and iPhone testing is left to the tester; no physical-phone installation or verification was performed.

- Before updating, export any important existing hours as CSV. Install the new preview over the old app without uninstalling; verify saved weeks, pay settings and appearance remain.
- Open the native clock picker, select a time and cancel/reopen it. Verify overnight shifts and multiple breaks.
- In Hours, export all weeks as JSON through Android sharing and save the file somewhere outside app-private storage.
- Choose that JSON through the native file picker; check the preview, cancel, then repeat and confirm. Existing weeks should remain and imported copies should have independent edits and pay settings.
- Force-close and reopen the app; verify imported copies remain. Try an invalid JSON file and confirm nothing changes.
- Check summary sharing, CSV sharing, dark mode and larger text on the phone.
- In Tip, open Split bill & tax and share one-person and multi-person receipts, a custom or zero tip, whole yen and explicitly entered receipt-tax exclusion. Check exact remainders, cancel/retry device sharing, and verify blank/invalid bill or missing/excessive tax keeps sharing disabled.
- In Currency, share manual, online, explicitly selected saved and same-currency conversions; check source/date and outdated warnings. Try explicit zero, whole-yen rounding, canceling the share sheet, and offline sharing. Invalid/blank amounts or missing rates must not enable sharing.
- Choose Hours, Currency and Last used in App settings and reopen the app. Check that the selected opening tool and saved tip percentage remain independent.
- Set a weekly goal with minutes; check remaining/reached/over status, restore it from JSON, and confirm day undo leaves goal/pay settings unchanged.
- Search saved weeks by year, ISO start/end date and restored-copy label; verify date order, blank/zero/invalid summaries and clear-search recovery. Preview/cancel a week copy, then confirm one and edit its breaks/pay/goal independently of the source.
- In iPhone Safari, wait for Ready offline, close/reopen without a connection, and try tip/hours/manual currency calculations. Reconnect for updates; verify an update does not interrupt an open edit.
- In iPhone Safari, test JSON download and file selection, restore cancellation/confirmation and persistence after closing/reopening. Browser emulation is not a physical iPhone test.

## Google Play later

Choose and reserve the final package ID (currently `com.tipplease.calculator`), set up an Expo/EAS project and a Play Console developer account, configure production signing and versioning, then build an AAB with the `production` profile in [eas.json](eas.json). Complete privacy/data-safety disclosures, location-permission rationale, testing requirements, store assets and current target-SDK checks. GitHub preview signing must not be used as the production signing strategy. iOS publication is a separate future validation and signing effort.