# Redesign notes: KBI Fee & Accounts Portal

Everything here is UI only. No change to `firestore.rules`, auth, parent-code claiming, the import planner, payment assignment, queries or reads. Owner-only data is never fetched or drawn for admins or parents by these changes.

## Source claims checked against the repo
| Claim | Result |
|---|---|
| `.kbi-links a:hover` uses undefined `--text` | True. Fixed (`--ink`) |
| `theme-color` hard-coded | Partly true. The toggle already updated it; first load in dark mode did not. Fixed in `theme-boot.js` |
| Inline `<style>` and `style=` attributes | True. All moved to `app.css` (one data-driven `width` on the import progress bar remains) |
| Claim password `minlength="6"` | True (also on reset page). **Not changed**; owner decision |
| `downloadCsv()` missing / no injection guard | False. It exists in `ui.js` and already neutralises `= + - @ tab CR` |
| Staff have no search on phones | True. Fixed: search icon in the top bar opens the finder |
| Parent page has no bottom navigation | True. Added at 640 px and below; top tabs still work |

## What changed
**Parent**
- Summary first: big balance (or "All paid ✓"), a plain sentence ("You have paid 72% of this term's fees; ₦28,000 remains."), and a "What do these words mean?" help for Part-paid, Overpaid and No fee.
- "How to pay" box only if `paymentInstructions` is set in `config/app` (see CUSTOMIZING.md). Nothing is invented.
- Tabs: arrow-key and Home/End support, selected tab keeps focus, tab kept in the URL (`#fees`, `#history`, `#payments`, `#collect`).
- Phone bottom navigation (Fees, Past sessions, Payments, To collect), safe-area aware, hidden in print.

**Staff:** search icon in the top bar on phones (no new reads; same student list the search already used).

**Login:** "I am a parent / school staff" choice that only changes the wording and placeholder (which kind of code it is still comes from the same check as before), Caps Lock warning on password fields, clearer help line.

**Import:** a visible Upload, Review, Import stepper (numbers and words, not colour alone).

**Housekeeping:** CSS moved out of HTML; `theme-color` follows the theme on first paint.

## Deliberately not done (and why)
- **Family summary strip across children:** needs every child's records at first load, which adds reads. Proposed separately.
- **Owner overview re-ordering, charts tooltips/table toggle, payment "Suggested matches", admin home tiles, layout-matched skeleton presets, sticky mini-summary, statement redesign, collected tick-off, login split preview:** planned, not built. Each is UI-only but needs visual testing in a browser, which was not possible here.
- **Password minimum 6 to 8 with strength meter:** owner decision, not changed.
- **WhatsApp or bursar link with prefilled child data:** not built (privacy).

## Tests run
`npm run test:unit`: 6 of 6 pass. Fee summary wording checked for all five statuses with a script. **Not run:** `test:rules` (needs Java), `test:e2e` (needs a browser), Lighthouse, screenshots. Please run `npm run test:e2e` before merging and check the parent page at 360 px.

## Open questions for the owner (defaults applied)
1. Payment instructions text for parents (none shown until set).
2. Raise password minimum to 8? (unchanged)
3. Shared accent colour (sky blue stays).
4. Wording: "Balance" vs "Still to pay"; "Import data" vs "Upload fee sheet" (unchanged).
