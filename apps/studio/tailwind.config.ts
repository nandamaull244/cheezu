import type { Config } from 'tailwindcss';
import { cheezuTailwindPreset } from '@cheezu/ui-kit/tailwind-preset';

const config: Config = {
  presets: [cheezuTailwindPreset as Config],
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui-kit/src/**/*.{js,ts,jsx,tsx}',
  ],
};

export default config;
