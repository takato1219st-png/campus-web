// ブラウザの通知の窓口。アプリからは lib/push/browser_web.dart を通して使う。
{
  const ok = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // 1つ上の置き場所に練習用があっても、その登録を自分のものと間違えない
  const mine = async () => { const r = await navigator.serviceWorker.getRegistration(); return r?.scope === new URL('.', document.baseURI).href ? r : null; };
  const current = async () => (await (await mine())?.pushManager.getSubscription()) ?? null;
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // 動画は、どのスマホでも見られるMP4だけで撮る。撮影部品がWebMを選ぶのを防ぐ
  const R = window.MediaRecorder;
  const kinds = ['video/mp4;codecs="avc1.42E01F,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01F,opus"', 'video/mp4'];
  const kind = () => R && kinds.find((t) => R.isTypeSupported(t));
  if (R) {
    window.MediaRecorder = class extends R {
      constructor(stream, options) { super(stream, { ...options, audioBitsPerSecond: options?.audioBitsPerSecond, videoBitsPerSecond: options?.videoBitsPerSecond, mimeType: kind() ?? options?.mimeType }); }
      static isTypeSupported(t) { return !/webm/i.test(t) && R.isTypeSupported(t); }
    };
  }
  // 運営画面に渡された番号は、読んだらすぐにアドレスから消す
  let ticket = /^#n=(\d{6})$/.exec(location.hash)?.[1] ?? null;
  if (ticket) history.replaceState(null, '', location.pathname);
  window.campusPush = {
    installed,
    ios,
    canRecord: () => !!kind(),
    open(url) { location.href = new URL(url, document.baseURI).href; },
    ticket() { const t = ticket; ticket = null; return t; },
    remembered: (k) => sessionStorage.getItem(k),
    remember(k, v) { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); },
    // 写真を、画面に出る4:5の範囲だけにして小さくする。枠の外に写ったものは送らない
    async shrink(bytes) {
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
      const w = Math.min(image.width, image.height * 4 / 5), h = w * 5 / 4, c = document.createElement('canvas');
      c.width = Math.round(Math.min(w, 1080)); c.height = Math.round(c.width * 5 / 4);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, c.width, c.height);
      image.close();
      const small = await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.75));
      return new Uint8Array(await small.arrayBuffer());
    },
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
  };
}
