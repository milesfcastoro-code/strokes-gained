{
  let mode = null;
  try { mode = JSON.parse(localStorage.getItem('strokes-gained-stats:mode')); } catch {  }
  document.documentElement.dataset.mode = mode === 'light' || mode === 'dark' ? mode : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  addEventListener('error', (event) => {
    if (document.body?.dataset.ready || (event.target !== window && event.target.tagName !== 'SCRIPT')) return;
    const box = document.getElementById('alarm');
    if (!box) return;
    box.hidden = false;
    box.textContent = "The page couldn't start. Reload it in a few minutes. If that doesn't help, update your browser, or try another one. Rounds already added here are safe.";
  }, true);
}
