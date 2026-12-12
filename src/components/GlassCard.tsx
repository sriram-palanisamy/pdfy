import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radius, shadow } from '../theme/colors';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: number;
}

/** Elevated rounded surface used for info/result blocks across screens. */
const GlassCard = ({ children, style, padding = 16 }: Props) => {
  return <View style={[styles.card, { padding }, style]}>{children}</View>;
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    borderRadius: Radius.xl,
    ...shadow('#000', 0.25, 10, 4),
  },
});

export default GlassCard;
