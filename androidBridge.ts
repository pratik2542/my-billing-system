import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

/**
 * Initializes Android-specific native bridges when running inside the Capacitor APK:
 * 1. Intercepts `blob:` `<a download>` exports (CSV/JSON) and saves them to Android Downloads.
 * 2. Handles Android hardware back button cleanly (history back or minimizeApp).
 */
export function initAndroidNativeBridge(): void {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return;
  }

  const w = window as any;

  // Handle hardware back button on Android
  CapApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back();
    } else {
      CapApp.minimizeApp();
    }
  }).catch(() => {});

  // Override window.print if called directly anywhere
  if (w.AndroidNativeBridge?.printPage) {
    w.print = () => {
      w.AndroidNativeBridge.printPage(document.title || 'Universal_Billing_Invoice');
    };
  }

  // Intercept blob: anchor downloads inside Android WebView
  if (w.AndroidNativeBridge?.saveBase64File && !w.__androidBlobDownloadPatched) {
    w.__androidBlobDownloadPatched = true;
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      const href = this.getAttribute('href') || '';
      const downloadName = this.getAttribute('download');
      if (downloadName && href.startsWith('blob:')) {
        fetch(href)
          .then((res) => res.blob())
          .then((blob) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = String(reader.result || '');
              const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
              w.AndroidNativeBridge.saveBase64File(
                base64,
                downloadName,
                blob.type || 'application/octet-stream'
              );
            };
            reader.readAsDataURL(blob);
          })
          .catch(() => origAnchorClick.call(this));
        return;
      }
      return origAnchorClick.call(this);
    };
  }
}
