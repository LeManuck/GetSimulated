// GetSimulated version. Bump it for every user-visible release (and name it in the LOG.md entry); the header badge shows it.
const APP_VERSION = '1.13.0';
if (typeof document !== 'undefined') {
  const badge = document.querySelector('.badge-ver');
  if (badge) badge.textContent = 'v' + APP_VERSION;
}
