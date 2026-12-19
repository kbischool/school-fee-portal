import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestStudents } from '../../public/js/suggest.js';

const students = [
  { id: 'A1', name: 'ADEYEMI ADA', class: 'JSS 1' },
  { id: 'B2', name: 'BRAIMOH KEMI', class: 'PRY 2' },
  { id: 'C3', name: 'ADEYEMI TOLA', class: 'SSS 1' }
];

test('suggests students whose name words appear in the narration', () => {
  const r = suggestStudents({ label: 'MR ADEYEMI', narration: 'NIP FROM ADEYEMI O FOR ADA SCHOOL FEES' }, students);
  assert.equal(r[0].s.id, 'A1');
  assert.ok(r.length <= 3);
});
test('ignores common words and never suggests without a real name match', () => {
  assert.deepEqual(suggestStudents({ label: 'SCHOOL FEES', narration: 'TRANSFER FROM BANK' }, students), []);
});
test('returns at most three suggestions', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: 'X' + i, name: 'ADEYEMI KID' + i }));
  assert.equal(suggestStudents({ label: 'ADEYEMI', narration: '' }, many).length, 3);
});
