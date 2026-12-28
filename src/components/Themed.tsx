import { StyleSheet, Text as RNText, TextProps, TextInput as RNInput, TextInputProps } from 'react-native';
import { Link as RouterLink } from 'expo-router';
import { C } from '../lib/theme';
export const Text = (p: TextProps) => <RNText {...p} style={[{ color: C.text }, p.style]} />;
export const TextInput = (p: TextInputProps) => <RNInput placeholderTextColor={C.muted} {...p} style={[{ color: C.text }, p.style]} />;
export const Link = (p: any) => <RouterLink {...p} style={StyleSheet.flatten([{ color: C.text }, p.style])} />;
