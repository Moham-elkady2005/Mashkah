import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The mobile shell loads the deployed Mashkah site, so every feature that
 * ships on the web is available in the app immediately.
 *
 * Set CAPACITOR_SERVER_URL when syncing (for example in CI) to point at the
 * production deployment. For local device testing use the machine's LAN URL,
 * e.g. CAPACITOR_SERVER_URL=http://192.168.1.20:3000 npx cap sync android.
 */
const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: 'app.mashkah.quran',
  appName: 'مشكاة',
  webDir: 'capacitor-www',
  backgroundColor: '#f7f3e9',
  ...(serverUrl
    ? {
        server: {
          url: serverUrl,
          cleartext: serverUrl.startsWith('http://'),
        },
      }
    : {}),
  android: {
    backgroundColor: '#f7f3e9',
  },
  ios: {
    backgroundColor: '#f7f3e9',
    contentInset: 'automatic',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#f7f3e9',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#f7f3e9',
      overlaysWebView: false,
    },
  },
};

export default config;
