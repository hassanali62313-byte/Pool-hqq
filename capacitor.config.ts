// Capacitor Play Store Ready Configuration for Kinder Shield Android App
// Powered by TechFinderHQ
const config = {
  appId: 'com.techfinderhq.kindershield',
  appName: 'Kinder Shield',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    backgroundColor: '#FFFDF5',
    minWebViewVersion: 110,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      backgroundColor: '#FFFDF5',
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
