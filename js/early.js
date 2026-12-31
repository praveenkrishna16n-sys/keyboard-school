// Runs before the page is drawn, so the evening look never flashes white.
try { if (JSON.parse(localStorage.getItem('keyboard-school.v1')).settings.look === 'evening') document.documentElement.dataset.theme = 'dark'; } catch { /* nothing saved yet */ }
