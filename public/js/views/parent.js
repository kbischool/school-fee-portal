// Parent portal: one calm page per child — this term, history, payments, what to collect.
import { copyText, esc, money, fmtDate, termLabel, badge, icon, empty, toast, openModal, withLoading, labelCells } from '../ui.js';
import { getStudent, getRecords, getStudentPayments, getParentCatalog, getConfig } from '../data.js';
import { ledgerHtml, ringHtml, historyTable, paymentsTable, dedupePayments, statementHtml } from './common.js';
import { linkAdditionalStudentCode } from '../auth.js';
import { sessionKey } from '../import/util.js';
import { PAY_ACCOUNTS } from '../pay-info.js';

/** Older data (before sessions were imported) lived on students/{id}.terms — still shown if that is all there is. */
function legacyRecords(student, cfg) {
  const session = cfg.currentSession || 'Current session';
  return Object.entries(student.terms || {}).map(([t, v]) => {
    const due = v.totalDue || 0, paid = v.totalPaid || 0;
    const balance = typeof v.balance === 'number' ? v.balance : due - paid;
    return { id: `legacy_${t}`, session, sessionKey: cfg.currentSession ? sessionKey(session) : 'legacy', term: Number(t) || 1, class: student.class || '', classKey: student.classKey || '',
      due, paid, balance, items: v.items || [], status: balance < 0 ? 'over' : balance === 0 ? (due ? 'paid' : 'nofee') : paid > 0 ? 'part' : 'unpaid' };
  });
}


function openAddChild(parent, onAddChild) {
  const m = openModal({ title: 'Add another child', body: `<form id="f" class="stack"><div class="field"><label for="c">Your child’s school code</label><input id="c" required autocomplete="off" autocapitalize="characters" placeholder="e.g. ADEBAN1001"></div><div id="e" role="alert"></div><button class="btn btn-primary" type="submit">Add child</button></form>` });
  m.el.querySelector('#c').focus();
  m.el.querySelector('#f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await withLoading(ev.target.querySelector('button'), async () => {
      try { await linkAdditionalStudentCode(parent.uid, ev.target.c.value); toast('Child added', 'ok'); m.close(); onAddChild && onAddChild(true); }
      catch (err) { m.el.querySelector('#e').innerHTML = `<div class="msg error">${esc(err.message)}</div>`; }
    });
  });
}

/** "Collected" ticks live only in this browser, keyed by child id and a short hash of the item, never names or amounts. */
const hashStr = (t) => { let h = 5381; for (const c of String(t)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const colKey = (kid) => `kbis-collected:${kid}`;
const readCol = (kid) => { try { return new Set(JSON.parse(localStorage.getItem(colKey(kid)) || '[]')); } catch (e) { return new Set(); } };
const writeCol = (kid, set) => { try { localStorage.setItem(colKey(kid), JSON.stringify([...set])); } catch (e) { /* private mode */ } };

const TAB_HASH = { now: 'fees', history: 'history', pay: 'payments', collect: 'collect' };
const hashToTab = () => Object.keys(TAB_HASH).find((k) => TAB_HASH[k] === location.hash.replace('#', '')) || null;
const TAB_ICON = { now: 'wallet', history: 'clock', pay: 'paid', collect: 'book' };

/** The first thing a parent reads: what is owed, in plain words, and what to do next. Uses only the record already loaded. */
function summaryHtml(rec, cfg) {
  const due = rec.due || 0, paid = rec.paid || 0, bal = rec.balance || 0;
  const pctPaid = due > 0 ? Math.min(100, Math.round((paid / due) * 100)) : 0;
  let label = 'Balance', figure = money(Math.max(bal, 0)), sentence = '';
  if (rec.status === 'paid') { label = 'This term'; figure = 'All paid ✓'; sentence = 'Thank you. Nothing is owed for this term.'; }
  else if (rec.status === 'over') { label = 'Overpaid by'; figure = money(Math.abs(bal)); sentence = `Payments recorded are ${money(Math.abs(bal))} more than this term’s fees. Please ask the school office about the difference.`; }
  else if (rec.status === 'nofee') { label = 'This term'; figure = 'No fee recorded'; sentence = 'The school has not recorded a fee for this term.'; }
  else if (rec.status === 'part') sentence = `You have paid ${pctPaid}% of this term’s fees; ${money(bal)} remains.`;
  else sentence = `No payment has been recorded for this term yet; ${money(bal)} is due.`;
  const accounts = PAY_ACCOUNTS.map((a) => `<li class="pay-acct"><b>${esc(a.bank)}</b><span class="num pay-num">${esc(a.number)}</span><span class="muted small">${esc(a.name)}</span><button type="button" class="btn btn-sm no-print" data-copy="${esc(a.number)}" aria-label="Copy ${esc(a.bank)} account number">Copy number</button></li>`).join('');
  const how = bal > 0
    ? `<div class="pay-how"><h3>How to pay</h3>
        ${cfg && cfg.paymentInstructions ? `<p class="pre-line">${esc(cfg.paymentInstructions)}</p>` : ''}
        ${PAY_ACCOUNTS.length ? `<p class="small muted">Pay into either account by bank transfer:</p><ul class="pay-list">${accounts}</ul>
        <p class="small">Please put your child’s full name and class in the transfer narration so the payment can be matched. After paying, contact the school office to confirm your payment.</p>` : '<p class="small muted">To pay or to confirm a payment, please contact the school office.</p>'}
      </div>`
    : '';
  return `<section class="summary" aria-label="Fee summary"><p class="summary-label">${esc(label)}</p><p class="summary-figure num">${esc(figure)}</p><p class="summary-text">${esc(sentence)}</p>${how}
    <details class="status-help no-print"><summary>What do these words mean?</summary><dl>
      <dt>Part-paid</dt><dd>Some of this term’s fees have been paid and some is still owed.</dd>
      <dt>Overpaid</dt><dd>The payments recorded are more than the fees for the term.</dd>
      <dt>No fee</dt><dd>The school has not recorded a fee for this term.</dd></dl></details></section>`;
}

export async function parentView({ el, parent, onAddChild }) {
  const ids = parent.linkedStudents || [];
  if (!ids.length) { el.innerHTML = `<div class="card">${empty('No child linked yet', 'Add your child’s code to see their fees.', 'users')}<div class="center-link"><button class="btn btn-primary" id="addKid">Add a child</button></div></div>`; el.querySelector('#addKid').onclick = () => openAddChild(parent, onAddChild); return; }

  const cfg = await getConfig();
  const kids = (await Promise.all(ids.map(async (id) => ({ id, s: await getStudent(id).catch(() => null) })))).filter((k) => k.s);
  if (!kids.length) { el.innerHTML = `<div class="card">${empty('We could not find your child’s record', 'Please contact the school office.', 'alert')}</div>`; return; }

  let cur = kids[0].id, tab = hashToTab() || 'now', sel = null, focusTab = false;
  const state = new Map();
  async function load(id) {
    if (state.has(id)) return state.get(id);
    const s = kids.find((k) => k.id === id).s;
    let [records, pays] = await Promise.all([getRecords(id).catch(() => []), getStudentPayments(id).catch(() => [])]);
    if (!records.length) records = legacyRecords(s, cfg);
    const cat = s.classKey ? await getParentCatalog(s.classKey).catch(() => null) : null;
    const v = { s, records, pays: dedupePayments(pays), cat };
    state.set(id, v); return v;
  }

  if (el._ac) el._ac.abort();
  const ac = (el._ac = new AbortController());
  el.innerHTML = `<div id="family" class="no-print"></div><div id="kidbar" class="no-print"></div><div id="panel" class="panel-gap"></div>`;
  const panel = el.querySelector('#panel'), kidbar = el.querySelector('#kidbar');

  /* Family summary (only for parents with 2+ children): the latest record of each child, using the same cached reads the child tabs use. */
  const fam = new Map();
  const famEl = el.querySelector('#family');
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  function renderFamily() {
    if (kids.length < 2 || fam.size < kids.length) { famEl.innerHTML = ''; return; }
    const lat = kids.map((k) => ({ k, r: fam.get(k.id) }));
    const same = lat.every((x) => x.r) && lat.every((x) => x.r.session === lat[0].r.session && x.r.term === lat[0].r.term);
    const due = lat.reduce((a, x) => a + ((x.r && x.r.due) || 0), 0), paid = lat.reduce((a, x) => a + ((x.r && x.r.paid) || 0), 0), owed = lat.reduce((a, x) => a + Math.max((x.r && x.r.balance) || 0, 0), 0);
    famEl.innerHTML = `<section class="family" aria-label="All your children">
      ${same ? `<p class="family-total"><b>All ${kids.length} children · ${esc(lat[0].r.session)} · ${termLabel(lat[0].r.term)}</b><br>${money(paid)} paid of ${money(due)}${owed > 0 ? `; <span class="num">${money(owed)}</span> remains` : '; nothing owed'}.</p>` : ''}
      <div class="family-cards">${lat.map(({ k, r }) => `<button type="button" class="family-card${k.id === cur ? ' is-on' : ''}" data-fam-kid="${esc(k.id)}" aria-pressed="${k.id === cur}"><span class="avatar" aria-hidden="true">${esc(initials(k.s.name))}</span><span class="family-name">${esc(k.s.name)}</span><span class="muted small">${esc((r && r.class) || k.s.class || '')}</span>${r ? badge(r.status) : ''}<span class="num family-bal">${r ? (r.balance > 0 ? esc(money(r.balance)) + ' due' : r.balance < 0 ? 'Overpaid' : r.status === 'nofee' ? 'No fee' : 'All paid ✓') : 'No fees yet'}</span></button>`).join('')}</div></section>`;
  }
  async function loadFamily() {
    if (kids.length < 2) return;
    await Promise.all(kids.map(async (k) => { let r = await getRecords(k.id).catch(() => []); if (!r.length) r = legacyRecords(k.s, cfg); fam.set(k.id, r[r.length - 1] || null); }));
    renderFamily();
  }
  let miniIO = null;
  async function paint() {
    if (miniIO) { miniIO.disconnect(); miniIO = null; }
    const v = await load(cur);
    renderFamily();
    kidbar.innerHTML = `<div class="chips">${kids.map((k) => `<button class="chip${k.id === cur ? ' is-on' : ''}" data-kid="${esc(k.id)}" aria-pressed="${k.id === cur}">${esc(k.s.name.split(' ').slice(1).join(' ') || k.s.name)}</button>`).join('')}
      <button class="chip" id="addKid">${icon('users')} Add another child</button></div>`;
    const latest = v.records[v.records.length - 1];
    if (!sel || !v.records.find((r) => r.id === sel)) sel = latest && latest.id;
    const rec = v.records.find((r) => r.id === sel);
    const TABS = [['now', 'Fees'], ['history', 'Past sessions'], ['pay', 'Payments'], ['collect', 'To collect']];
    let body = '';
    if (tab === 'now') {
      body = !rec ? `<div class="card">${empty('No fees recorded yet', 'Fee details will appear here once the school has published them.')}</div>` : `
      <div class="card stack has-statement">${statementHtml(rec, v.s, PAY_ACCOUNTS)}<div class="child-head">
        <div class="child-id"><div class="muted small">${esc(rec.session)} · ${termLabel(rec.term)}</div><h2>${esc(v.s.name)}</h2><div class="muted">${esc(rec.class || v.s.class || '')}</div></div>
        ${badge(rec.status)}${ringHtml(rec.paid, rec.due, rec.balance <= 0)}</div>
        ${summaryHtml(rec, cfg)}
        ${v.records.length > 1 ? `<div class="field no-print field--compact"><label for="recSel">Session and term</label><select id="recSel">${[...v.records].reverse().map((r) => `<option value="${esc(r.id)}" ${r.id === rec.id ? 'selected' : ''}>${esc(r.session)} · ${termLabel(r.term)}</option>`).join('')}</select></div>` : ''}
        ${rec.discountRate ? `<div class="msg info">${Math.round(rec.discountRate * 100)}% tuition discount applied.</div>` : ''}
        ${ledgerHtml(rec)}
        <div class="toolbar no-print"><button class="btn btn-sm" id="print">${icon('print')} Print statement</button></div></div>`;
    } else if (tab === 'history') {
      body = historyTable(v.records, { onClickAttr: true });
    } else if (tab === 'pay') {
      body = paymentsTable(v.pays);
    } else {
      const cat = v.cat;
      const got = readCol(cur);
      const total = ((cat && cat.textbooks) || []).length + ((cat && cat.stationery) || []).length;
      const gotN = [...((cat && cat.textbooks) || []).map((t) => hashStr('t:' + t.title)), ...((cat && cat.stationery) || []).map((i) => hashStr('s:' + i.item))].filter((h) => got.has(h)).length;
      body = !cat || (!(cat.textbooks || []).length && !(cat.stationery || []).length) ? `<div class="card">${empty('Nothing listed yet', 'The school will publish the textbook and stationery lists for your child’s class here.', 'book')}</div>` : `
      <div class="grid cols-2"><div class="card"><div class="card-head"><h3>${icon('book')} Textbooks to collect</h3></div>
        ${(cat.textbooks || []).length ? `<div class="ledger">${cat.textbooks.map((t) => `<label class="ledger-row collect-row"><span><input type="checkbox" data-col="${hashStr('t:' + t.title)}" ${got.has(hashStr('t:' + t.title)) ? 'checked' : ''}> ${esc(t.title)}</span><span class="muted small">${esc(t.subject || '')}</span></label>`).join('')}</div>` : '<p class="muted">No textbooks listed.</p>'}</div>
      <div class="card"><div class="card-head"><h3>${icon('pencil')} Notebooks &amp; stationery</h3></div>
        ${(cat.stationery || []).length ? `<div class="ledger">${cat.stationery.map((i) => `<label class="ledger-row collect-row"><span><input type="checkbox" data-col="${hashStr('s:' + i.item)}" ${got.has(hashStr('s:' + i.item)) ? 'checked' : ''}> ${esc(i.item)}</span><b class="num">× ${esc(i.qty)}</b></label>`).join('')}</div>` : '<p class="muted">No list yet.</p>'}</div></div>
      <p class="muted small" id="colProgress">${gotN} of ${total} collected. Ticks are saved on this device only; the school has not recorded them.</p>
      <p class="muted small">Class: ${esc(cat.class || '')}. Collect these from the school office.</p>`;
    }
    const tablist = `<div class="seg seg--spaced no-print" role="tablist" aria-label="Sections">${TABS.map(([k, l]) => `<button role="tab" id="tab-${k}" data-t="${k}" aria-selected="${k === tab}" aria-controls="tabpanel" tabindex="${k === tab ? 0 : -1}">${l}</button>`).join('')}</div>`;
    const bnav = `<nav class="pbnav no-print" aria-label="Sections">${TABS.map(([k, l]) => `<button type="button" data-t="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(TAB_ICON[k])}<span>${l}</span></button>`).join('')}</nav>`;
    panel.innerHTML = `${tablist}<div role="tabpanel" id="tabpanel" aria-labelledby="tab-${tab}" tabindex="-1">${body}</div>${bnav}`;
    labelCells(panel);
    const big = panel.querySelector('.summary');
    if (big && rec && 'IntersectionObserver' in window) {
      const mini = document.createElement('div'); mini.className = 'mini-sum no-print'; mini.hidden = true;
      mini.innerHTML = `<b>${esc(v.s.name)}</b><span class="num">${rec.balance > 0 ? esc(money(rec.balance)) + ' due' : rec.balance < 0 ? 'Overpaid' : rec.status === 'nofee' ? 'No fee' : 'All paid ✓'}</span>${badge(rec.status)}`;
      panel.appendChild(mini);
      miniIO = new IntersectionObserver(([en]) => { mini.hidden = en.isIntersecting; });
      miniIO.observe(big);
    }
    if (focusTab) { focusTab = false; const sel2 = panel.querySelector('.seg [aria-selected="true"]'); if (sel2 && getComputedStyle(sel2.parentElement).display !== 'none') sel2.focus(); }
  }

  el.addEventListener('click', async (e) => {
    const fk = e.target.closest('[data-fam-kid]'); if (fk) { cur = fk.dataset.famKid; sel = null; tab = 'now'; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const k = e.target.closest('[data-kid]'); if (k) { cur = k.dataset.kid; sel = null; tab = 'now'; paint(); return; }
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; focusTab = true; try { history.replaceState(null, '', '#' + TAB_HASH[tab]); } catch (err) { /* ignore */ } paint(); return; }
    const r = e.target.closest('tr[data-rec]'); if (r) { sel = r.dataset.rec; tab = 'now'; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const cp = e.target.closest('[data-copy]'); if (cp) { copyText(cp.dataset.copy); return; }
    if (e.target.closest('#print')) window.print();
    if (e.target.closest('#addKid')) openAddChild(parent, onAddChild);
  }, { signal: ac.signal });
  el.addEventListener('keydown', (e) => {
    const t = e.target.closest('.seg [role="tab"]'); if (!t) return;
    const keys = ['now', 'history', 'pay', 'collect'], i = keys.indexOf(t.dataset.t);
    let to = -1; if (e.key === 'ArrowRight') to = (i + 1) % keys.length; else if (e.key === 'ArrowLeft') to = (i + keys.length - 1) % keys.length; else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = keys.length - 1;
    if (to > -1) { e.preventDefault(); tab = keys[to]; focusTab = true; try { history.replaceState(null, '', '#' + TAB_HASH[tab]); } catch (err) { /* ignore */ } paint(); }
  }, { signal: ac.signal });
  el.addEventListener('change', (e) => {
    const c = e.target.closest('input[data-col]'); if (!c) return;
    const set = readCol(cur); if (c.checked) set.add(c.dataset.col); else set.delete(c.dataset.col); writeCol(cur, set);
    const all = [...el.querySelectorAll('input[data-col]')], p = el.querySelector('#colProgress');
    if (p) p.textContent = `${all.filter((x) => x.checked).length} of ${all.length} collected. Ticks are saved on this device only; the school has not recorded them.`;
  }, { signal: ac.signal });
  el.addEventListener('change', (e) => { if (e.target.id === 'recSel') { sel = e.target.value; paint(); } }, { signal: ac.signal });
  paint();
  loadFamily();
}
