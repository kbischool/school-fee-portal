# Customising the portal

Edit files in GitHub Desktop (or the GitHub web editor), commit on a branch, open a pull request and merge — see [DEPLOYMENT.md](DEPLOYMENT.md).

| To change | Edit |
|---|---|
| Colours (light and dark) | `public/css/app.css`, the `:root { … }` and `:root[data-theme="dark"] { … }` blocks at the top. `--primary` is the button/link blue; `--brand` the crest blue |
| Logo and app icons | Replace `public/assets/logo.png` and `public/assets/icons/*` (same file names and sizes) |
| School name in the login page | `public/index.html` (search “Knowledge Base International Schools”) |
| Menu items and their order | The `nav: [...]` list near the bottom of `public/owner-dashboard.html` and `public/admin-dashboard.html`. Remove an item *and* its line under `routes` to hide a screen |
| Which screens admins can reach | `public/admin-dashboard.html`. This is only the screen list; **what data an admin may read is enforced by `firestore.rules`** — change both together and run the tests |
| Fee item names shown to parents | `itemLabel` in `public/js/import/util.js` |
| Class names / order | `classKey`, `classLabel`, `classRank` in `public/js/import/util.js` |
| Wording on parent pages | `public/js/views/parent.js` and `public/parent-dashboard.html` |
| Fonts | `public/css/fonts.css` and `public/fonts/` (self-hosted) |

## Adding a new screen
1. Create `public/js/views/my-screen.js` exporting `async function myScreen({ el })` that fills `el.innerHTML`.
2. Import it and add a `nav` item and a `routes` entry in the dashboard page.
3. If it reads a new Firestore collection, add a rule for it in `firestore.rules` (everything not listed is denied) and a test in `tests/rules`.


## Telling parents how to pay (optional)

The parent Fees tab can show a "How to pay" box when a balance is owed. It appears only if the config document `config/app` in Firestore has a text field called `paymentInstructions`. Leave the field empty or missing and the box is hidden (parents are told to contact the school office instead). Write the text exactly as parents should read it; line breaks are kept and nothing is treated as HTML. Never put anything in it that is not already public to parents.

### Bank accounts shown to parents

The accounts live in `public/js/pay-info.js` (the `PAY_ACCOUNTS` list: bank, account number, account name). Edit that file to add, remove or change an account, then publish. They appear on the parent Fees tab only when a balance is owed, each with a "Copy number" button. The `paymentInstructions` field described above is optional extra text shown above the accounts. Note that this file is part of the public site code, so anyone who views the page source could read the account numbers; they are payment destinations, not secrets.


## School details on the printed statement

The name, address, phone and email printed at the top of the fee statement are in `public/js/school-info.js`.
