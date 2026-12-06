import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'nz.co.kiwikart.app',
  appName: 'Kiwi Kart',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#9fd5f0',
  },
};

export default config;
