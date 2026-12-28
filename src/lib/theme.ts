import { Appearance, Platform } from 'react-native';
const saved = () => { try { return Platform.OS === 'web' ? localStorage.getItem('theme') : null; } catch { return null; } };
export let dark = (saved() ?? Appearance.getColorScheme()) === 'dark';
export const C = dark
  ? { bg: '#0b0e14', card: '#161b25', text: '#f2f4f8', muted: '#8d97aa', line: '#2a3242', chip: '#232a38' }
  : { bg: '#f1f2f6', card: '#ffffff', text: '#151922', muted: '#6b7280', line: '#dfe2e8', chip: '#e7e9ee' };
if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
// Web only; the Android app follows the phone's setting.
export const toggleTheme = () => { try { localStorage.setItem('theme', dark ? 'light' : 'dark'); window.location.reload(); } catch {} };
// called on every render of the root: updates the shared palette when the phone's theme changes
const styles: (() => void)[] = [];
export const onTheme = (f: () => void) => { styles.push(f); };
export function applyTheme(scheme?: string | null) {
  const next = (saved() ?? scheme) === 'dark'; if (next === dark) return; dark = next;
  Object.assign(C, dark ? { bg: '#0b0e14', card: '#161b25', text: '#f2f4f8', muted: '#8d97aa', line: '#2a3242', chip: '#232a38' }
    : { bg: '#f1f2f6', card: '#ffffff', text: '#151922', muted: '#6b7280', line: '#dfe2e8', chip: '#e7e9ee' });
  styles.forEach(f => f());
}
