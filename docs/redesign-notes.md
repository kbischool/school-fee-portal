# Redesign notes: KBI Fee & Accounts Portal

Everything here is UI only. No change to `firestore.rules`, auth, parent-code claiming, the import planner, payment assignment, queries or reads. Owner-only data is never fetched or drawn for admins or parents by these changes.

## Source claims checked against the repo
| Claim | Result |
|---|---|
| `.kbi-links a:hover` uses undefined `--text` | True. Fixed (`--ink`) |
| `theme-color` hard-coded | Partly true. The toggle already updated it; first load in dark mode did not. Fixed in `theme-boot.js` |
| Inline `<style>` and `style=` attributes | True. All moved to `app.css` (one data-driven `width` on the import progress bar remains) |
| Claim password `minlength="6"` | True (also on reset page). Owner approved: now **8**, with a strength meter |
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

## Added in the second batch
- Password minimum 8 on the claim and reset pages (checked in the page before Firebase is called) with a four-segment strength meter plus a text label. Firebase's own minimum is lower, so there is no conflict and no auth logic changed.
- Parent: sticky mini-summary once the big card scrolls away; "To collect" checklist with "4 of 7 collected" (saved in this browser only, keyed by child id and a short hash of the item, never names or amounts, and labelled as not recorded by the school).
- Owner overview: headline collection rate first, change against the previous imported term (only when one exists, shown with arrow and words), and "Needs attention" classes. The duplicate rate card was removed.
- Admin home: tiles with headcounts only and a student-count status bar (no naira totals).
- Layout-matched loading skeletons: `skeleton('dashboard' | 'table' | 'ledger')`.

## Added in the third batch
- **Family summary (parents with 2+ children):** a card per child (initials, class, status, balance) and, when every child's latest record is the same term, a combined line ("₦144,000 paid of ₦200,000; ₦56,000 remains"). Tapping a card opens that child. **Reads:** this loads each child's fee records right after the page opens instead of on first tap. It uses the same cached reads the child tabs use, so a child's records are never read twice, and it only affects parents who have more than one child. Single-child parents see no change.
- **Suggested payment matches (owner):** when assigning a payment, up to three students whose name words appear in the bank narration or label are shown above the search, each with the words that matched. Nothing is assigned until the owner taps a name; the assign step itself is unchanged. It uses the student list the screen already loads, so there are no new reads. Logic is in `public/js/suggest.js` with unit tests.

## Deliberately not done
- **Chart tooltips and "view as table", login split preview, statement redesign:** not built; they need visual testing in a browser.
- **WhatsApp or bursar link with prefilled child data:** not built (privacy).

## Tests run
`npm run test:unit`: 9 of 9 pass (6 importer, 3 payment-suggestion). Parent view smoke-tested in jsdom with stubbed data (tab from URL, summary text, how-to-pay box, bottom nav, collected ticks). Password strength checked with a script. **Not run:** `test:rules` (needs Java), `test:e2e` (needs a browser), Lighthouse, screenshots. Please run `npm run test:e2e` before merging and check the parent page at 360 px.

## Open questions for the owner (defaults applied)
1. Bank accounts are now shown to parents with a balance (Wema Bank 0123987925 and Moniepoint MFB 8126909498, both in the name Techbase Consultant Services; edit `public/js/pay-info.js`). The narration advice (child's full name and class) is a suggestion; the school should confirm it.
3. Shared accent colour (sky blue stays).
4. Wording: "Balance" vs "Still to pay"; "Import data" vs "Upload fee sheet" (unchanged).
