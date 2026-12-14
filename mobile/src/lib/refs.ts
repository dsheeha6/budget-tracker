import type { ComponentRef } from 'react';
import type { ScrollView, View } from 'react-native';

export type ViewRef = ComponentRef<typeof View> | null;
export type ScrollRef = ComponentRef<typeof ScrollView> | null;
