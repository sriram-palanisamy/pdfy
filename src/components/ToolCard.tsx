import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import { Colors, Radius, shadow } from '../theme/colors';

interface Props {
  icon: string;
  title: string;
  subtitle: string;
  color: string;
  bg: string;
  onPress: () => void;
  wide?: boolean;
  /** Highlighted hero style for the primary action. */
  featured?: boolean;
}

const ToolCard = ({ icon, title, subtitle, color, bg, onPress, wide, featured }: Props) => {
  const horizontal = wide || featured;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.card,
        horizontal && styles.cardWide,
        featured && styles.cardFeatured,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.iconWrap, horizontal && styles.iconWrapWide, { backgroundColor: bg }]}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>
      <View style={horizontal ? styles.wideBody : styles.body}>
        <Text style={[styles.title, horizontal && styles.titleWide]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.subtitle, horizontal && styles.subtitleWide]} numberOfLines={2}>
          {subtitle}
        </Text>
        {!horizontal ? <View style={styles.spacer} /> : null}
      </View>
      <View style={[styles.chevronWrap, !horizontal && styles.chevronCompact, { backgroundColor: bg }]}>
        <Text style={[styles.chevron, { color }]}>{'›'}</Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '48%',
    height: 172,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    borderRadius: Radius.xl,
    padding: 16,
    marginBottom: 14,
    ...shadow('#000', 0.28, 12, 6),
  },
  cardWide: {
    width: '100%',
    height: 96,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardFeatured: {
    height: 108,
    backgroundColor: Colors.surfaceFeatured,
    borderColor: 'rgba(255,255,255,0.22)',
    ...shadow('#6366F1', 0.45, 14, 8),
  },
  pressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.92,
  },
  body: {
    flex: 1,
  },
  wideBody: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
    justifyContent: 'center',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  iconWrapWide: {
    marginBottom: 0,
  },
  iconText: {
    fontSize: 22,
  },
  title: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  titleWide: {
    fontSize: 17,
    marginBottom: 4,
  },
  subtitle: {
    color: Colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  subtitleWide: {
    fontSize: 12,
    lineHeight: 16,
  },
  spacer: {
    flex: 1,
    minHeight: 4,
  },
  chevronWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronCompact: {
    position: 'absolute',
    right: 14,
    bottom: 14,
  },
  chevron: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
    marginTop: -1,
  },
});

export default ToolCard;
