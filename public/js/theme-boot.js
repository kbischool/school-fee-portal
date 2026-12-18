// Runs before first paint so the page never flashes the wrong theme.
(function () {
  var t;
  try {
    t = localStorage.getItem('kbis-theme');
    if (!t) t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch (e) { t = 'light'; }
  document.documentElement.setAttribute('data-theme', t);
  // Keep the browser UI colour in step with the theme (shell.js does the same on toggle).
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'dark' ? '#08111f' : '#f4f7fb');
})();
