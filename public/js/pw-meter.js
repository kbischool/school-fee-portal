// Password strength meter: a text label plus four segments, never colour alone.
// Display only. The 8-character minimum is also checked by the pages before they call Firebase.
export const MIN_PASSWORD = 8;
export function strength(pw) {
  const p = String(pw || '');
  if (p.length < MIN_PASSWORD) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  if (p.length >= 12 && kinds >= 3) return 4;
  if (p.length >= 10 && kinds >= 2) return 3;
  return kinds >= 2 ? 2 : 1;
}
const LABELS = ['Too short (use at least 8 characters)', 'Weak', 'Fair', 'Good', 'Strong'];
export function attachMeter(input) {
  const box = document.createElement('div');
  box.className = 'pwmeter';
  box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<span class="pwbar" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="pwlabel"></span>';
  (input.closest('.field') || input.parentElement).appendChild(box);
  const bars = [...box.querySelectorAll('i')], label = box.querySelector('.pwlabel');
  const update = () => {
    const s = strength(input.value);
    bars.forEach((b, i) => b.classList.toggle('on', i < s));
    label.textContent = input.value ? 'Password strength: ' + LABELS[s] : 'Use at least 8 characters.';
  };
  input.addEventListener('input', update); update();
}
