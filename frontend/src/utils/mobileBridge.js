import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export function isNativePlatform() {
  return Capacitor.isNativePlatform();
}

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

/**
 * Sync native Android status bar color and contrast style with Light/Dark theme.
 */
export async function syncAndroidStatusBar(isDark) {
  if (!isNativeAndroid()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({
      color: isDark ? "#09131F" : "#0B1F33",
    });
  } catch {
    // Ignore on unsupported devices or non-native contexts
  }
}

/**
 * Dismiss native Android splash screen once React UI mounts cleanly.
 */
export async function hideSplashSafely() {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore when already auto-hidden
  }
}

/**
 * Register Android hardware back button listener integrated with React Router history.
 */
export function registerAndroidBackButton({ onNavigateBack, shouldConfirmExit }) {
  if (!isNativeAndroid()) return () => {};

  let lastExitAttemptAt = 0;
  let listenerHandle = null;

  const setup = async () => {
    listenerHandle = await CapApp.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack && onNavigateBack()) {
        return;
      }
      if (shouldConfirmExit && shouldConfirmExit()) {
        const now = Date.now();
        if (now - lastExitAttemptAt < 2000) {
          CapApp.exitApp();
        } else {
          lastExitAttemptAt = now;
        }
        return;
      }
      CapApp.exitApp();
    });
  };

  setup().catch(() => {});

  return () => {
    if (listenerHandle?.remove) {
      listenerHandle.remove();
    }
  };
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Download or share a clinical report / dataset on both Web browsers and Android WebView.
 */
export async function saveAndShareFile({
  filename,
  content,
  mimeType = "text/plain;charset=utf-8",
  dialogTitle = "Export Clinical Data",
}) {
  if (!isNativePlatform()) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { method: "web-download", uri: url };
  }

  let base64Data = "";
  let useUtf8 = false;
  if (content instanceof Blob) {
    const buf = await content.arrayBuffer();
    base64Data = arrayBufferToBase64(buf);
  } else if (content instanceof ArrayBuffer) {
    base64Data = arrayBufferToBase64(content);
  } else {
    useUtf8 = true;
    base64Data = String(content);
  }

  const writeResult = await Filesystem.writeFile({
    path: filename,
    data: base64Data,
    directory: Directory.Cache,
    ...(useUtf8 ? { encoding: Encoding.UTF8 } : {}),
  });

  await Share.share({
    title: filename,
    url: writeResult.uri,
    dialogTitle,
  });

  return { method: "native-share", uri: writeResult.uri };
}
