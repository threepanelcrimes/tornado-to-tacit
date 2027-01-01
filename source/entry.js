// Select the existing Tornado mode before Starfish reads the URL.
// No redirects or reloads. Never read form data, wallet state or storage.
if (!location.search && !location.hash.startsWith('#gift=')) {
  history.replaceState(history.state, '', '?move=tornado' + location.hash);
  document.addEventListener('DOMContentLoaded', () => {
    if (location.search === '?move=tornado') {
      history.replaceState(history.state, '', location.pathname + location.hash);
    }
  }, {once: true});
}
