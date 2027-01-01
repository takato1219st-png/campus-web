// ブラウザの通知の窓口。アプリからは lib/push/browser_web.dart を通して使う。
{
  const ok = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const current = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  window.campusPush = {
    installed,
    async state() {
      if (ios() && !installed()) return 'needsInstall';
      if (!ok()) return 'unsupported';
      if (Notification.permission === 'denied') return 'denied';
      return Notification.permission === 'granted' && await current() ? 'on' : 'off';
    },
    async on(key) {
      if (await Notification.requestPermission() !== 'granted') return null;
      await navigator.serviceWorker.register('push-sw.js');
      const sw = await navigator.serviceWorker.ready;
      const old = await sw.pushManager.getSubscription();
      if (old && b64(old.options.applicationServerKey ?? []) !== key) await old.unsubscribe();
      const s = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      return [s.endpoint, b64(s.getKey('p256dh')), b64(s.getKey('auth'))];
    },
    async off() {
      if (!ok()) return null;
      const s = await current();
      await s?.unsubscribe();
      return s?.endpoint ?? null;
    },
    forget(name) { localStorage.removeItem(name); location.reload(); },
  };
}
