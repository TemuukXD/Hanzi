import { Platform } from 'react-native';

export type ThemeId = 'paper' | 'jade' | 'indigo' | 'terracotta';
export type ColorMode = 'system' | 'light' | 'dark';

export interface AppTheme {
  id: ThemeId;
  isDark: boolean;
  background: string;
  card: string;
  cardElevated: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  rememberTint: string;
  rememberText: string;
  reviewTint: string;
  reviewText: string;
  pillBackground: string;
  pillActiveBackground: string;
  pillActiveText: string;
  divider: string;
}

export interface ThemePresetMeta {
  id: ThemeId;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  { id: 'paper', label: 'Paper', swatchLight: '#FAF9F6', swatchDark: '#1C1C1F' },
  { id: 'jade', label: 'Jade', swatchLight: '#2D6A4F', swatchDark: '#52B788' },
  { id: 'indigo', label: 'Indigo', swatchLight: '#2B4570', swatchDark: '#8EA8E6' },
  { id: 'terracotta', label: 'Sand', swatchLight: '#9C4A35', swatchDark: '#E5987E' },
];

const LIGHT_PALETTES: Record<ThemeId, AppTheme> = {
  paper: {
    id: 'paper',
    isDark: false,
    background: '#FAF9F6',
    card: '#FFFFFF',
    cardElevated: '#F4F2ED',
    cardBorder: 'rgba(28, 28, 30, 0.08)',
    textPrimary: '#1C1C1E',
    textSecondary: '#48484A',
    textMuted: '#8E8E93',
    accent: '#1C1C1E',
    rememberTint: 'rgba(46, 160, 67, 0.14)',
    rememberText: '#1F7A32',
    reviewTint: 'rgba(224, 108, 72, 0.14)',
    reviewText: '#C24A27',
    pillBackground: '#EFECE6',
    pillActiveBackground: '#1C1C1E',
    pillActiveText: '#FFFFFF',
    divider: 'rgba(28, 28, 30, 0.08)',
  },
  jade: {
    id: 'jade',
    isDark: false,
    background: '#F1F6F3',
    card: '#FFFFFF',
    cardElevated: '#E7EFEA',
    cardBorder: 'rgba(27, 67, 50, 0.10)',
    textPrimary: '#14291F',
    textSecondary: '#3A5A4A',
    textMuted: '#6C8779',
    accent: '#2D6A4F',
    rememberTint: 'rgba(45, 106, 79, 0.16)',
    rememberText: '#1B4332',
    reviewTint: 'rgba(209, 96, 61, 0.15)',
    reviewText: '#B54524',
    pillBackground: '#E2ECE6',
    pillActiveBackground: '#2D6A4F',
    pillActiveText: '#FFFFFF',
    divider: 'rgba(27, 67, 50, 0.10)',
  },
  indigo: {
    id: 'indigo',
    isDark: false,
    background: '#F2F4FA',
    card: '#FFFFFF',
    cardElevated: '#E8ECF6',
    cardBorder: 'rgba(36, 59, 107, 0.10)',
    textPrimary: '#162038',
    textSecondary: '#425275',
    textMuted: '#7886A3',
    accent: '#2B4570',
    rememberTint: 'rgba(46, 160, 67, 0.14)',
    rememberText: '#1F7A32',
    reviewTint: 'rgba(217, 95, 78, 0.14)',
    reviewText: '#BA4232',
    pillBackground: '#E4E9F4',
    pillActiveBackground: '#2B4570',
    pillActiveText: '#FFFFFF',
    divider: 'rgba(36, 59, 107, 0.10)',
  },
  terracotta: {
    id: 'terracotta',
    isDark: false,
    background: '#FAF3ED',
    card: '#FFFDFB',
    cardElevated: '#F3E8DF',
    cardBorder: 'rgba(120, 62, 42, 0.10)',
    textPrimary: '#2B1B16',
    textSecondary: '#614338',
    textMuted: '#997A6E',
    accent: '#9C4A35',
    rememberTint: 'rgba(56, 148, 86, 0.15)',
    rememberText: '#236E3C',
    reviewTint: 'rgba(196, 85, 55, 0.16)',
    reviewText: '#9C3B21',
    pillBackground: '#EFE2D8',
    pillActiveBackground: '#9C4A35',
    pillActiveText: '#FFFDFB',
    divider: 'rgba(120, 62, 42, 0.10)',
  },
};

const DARK_PALETTES: Record<ThemeId, AppTheme> = {
  paper: {
    id: 'paper',
    isDark: true,
    background: '#121214',
    card: '#1C1C1F',
    cardElevated: '#26262A',
    cardBorder: 'rgba(255, 255, 255, 0.09)',
    textPrimary: '#F5F5F7',
    textSecondary: '#C7C7CC',
    textMuted: '#8E8E93',
    accent: '#F5F5F7',
    rememberTint: 'rgba(52, 199, 89, 0.18)',
    rememberText: '#5CE07B',
    reviewTint: 'rgba(255, 118, 82, 0.18)',
    reviewText: '#FF8D6E',
    pillBackground: '#26262A',
    pillActiveBackground: '#F5F5F7',
    pillActiveText: '#121214',
    divider: 'rgba(255, 255, 255, 0.08)',
  },
  jade: {
    id: 'jade',
    isDark: true,
    background: '#0E1512',
    card: '#16211C',
    cardElevated: '#1E2C26',
    cardBorder: 'rgba(138, 216, 181, 0.12)',
    textPrimary: '#ECF5F0',
    textSecondary: '#B3CEC0',
    textMuted: '#789687',
    accent: '#52B788',
    rememberTint: 'rgba(82, 183, 136, 0.20)',
    rememberText: '#74D3A7',
    reviewTint: 'rgba(255, 126, 95, 0.18)',
    reviewText: '#FF9A80',
    pillBackground: '#1E2C26',
    pillActiveBackground: '#52B788',
    pillActiveText: '#0E1512',
    divider: 'rgba(138, 216, 181, 0.10)',
  },
  indigo: {
    id: 'indigo',
    isDark: true,
    background: '#0F131D',
    card: '#171D2B',
    cardElevated: '#20283B',
    cardBorder: 'rgba(156, 180, 245, 0.12)',
    textPrimary: '#EEF2FC',
    textSecondary: '#B9C4DF',
    textMuted: '#7B88A8',
    accent: '#8EA8E6',
    rememberTint: 'rgba(66, 204, 108, 0.18)',
    rememberText: '#6BE390',
    reviewTint: 'rgba(255, 120, 96, 0.18)',
    reviewText: '#FF9480',
    pillBackground: '#20283B',
    pillActiveBackground: '#8EA8E6',
    pillActiveText: '#0F131D',
    divider: 'rgba(156, 180, 245, 0.10)',
  },
  terracotta: {
    id: 'terracotta',
    isDark: true,
    background: '#16110F',
    card: '#211916',
    cardElevated: '#2C211D',
    cardBorder: 'rgba(233, 158, 133, 0.12)',
    textPrimary: '#FAF1EC',
    textSecondary: '#D6BFB6',
    textMuted: '#997E74',
    accent: '#E5987E',
    rememberTint: 'rgba(72, 199, 116, 0.18)',
    rememberText: '#72E097',
    reviewTint: 'rgba(229, 152, 126, 0.22)',
    reviewText: '#F2AE96',
    pillBackground: '#2C211D',
    pillActiveBackground: '#E5987E',
    pillActiveText: '#16110F',
    divider: 'rgba(233, 158, 133, 0.10)',
  },
};

export const LIGHT_THEME = LIGHT_PALETTES.paper;
export const DARK_THEME = DARK_PALETTES.paper;

export function getTheme(
  systemColorScheme: 'light' | 'dark' | null | undefined,
  themeId: ThemeId = 'paper',
  colorMode: ColorMode = 'system'
): AppTheme {
  const isDark =
    colorMode === 'dark' || (colorMode === 'system' && systemColorScheme === 'dark');
  const palettes = isDark ? DARK_PALETTES : LIGHT_PALETTES;
  return palettes[themeId] ?? palettes.paper;
}

export const CJK_FONT_FAMILY = Platform.select({
  ios: 'PingFang SC',
  android: 'sans-serif',
  default: 'System',
});
