/** "Install app" button, shown only when the browser says the site can be installed. */
export function initInstall(btn) {
  if (!btn) return;
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  btn.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    btn.hidden = true;
  });
  addEventListener('appinstalled', () => (btn.hidden = true));
}
