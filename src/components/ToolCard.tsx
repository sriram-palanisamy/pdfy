import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Colors } from '../theme/colors';

interface Props {
  icon: string;
  title: string;
  subtitle: string;
  color: string;
  bg: string;
  onPress: () => void;
  wide?: boolean;
}

const ToolCard = ({ icon, title, subtitle, color, bg, onPress, wide }: Props) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.card, wide && styles.cardWide]}
    >
      <View style={[styles.iconWrap, wide && styles.iconWrapWide, { backgroundColor: bg, borderColor: color + '40' }]}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>
      <View style={wide ? styles.wideBody : styles.body}>
        <Text style={[styles.title, wide && styles.titleWide]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.subtitle, wide && styles.subtitleWide]} numberOfLines={2}>
          {subtitle}
        </Text>
        {!wide ? (
          <>
            <View style={styles.spacer} />
            <Text style={[styles.chevron, styles.chevronCompact, { color }]}>{'\u203A'}</Text>
          </>
        ) : null}
      </View>
      {wide ? <Text style={[styles.chevron, { color }]}>{'\u203A'}</Text> : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '48%',
    height: 178,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
  },
  cardWide: {
    width: '100%',
    height: 96,
    flexDirection: 'row',
    alignItems: 'center',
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
    borderRadius: 14,
    borderWidth: 1,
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
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 3,
  },
  titleWide: {
    fontSize: 16,
    marginBottom: 4,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    lineHeight: 15,
  },
  subtitleWide: {
    fontSize: 12,
    lineHeight: 16,
  },
  spacer: {
    flex: 1,
    minHeight: 4,
  },
  chevron: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 32,
  },
  chevronCompact: {
    fontSize: 22,
    lineHeight: 24,
    alignSelf: 'flex-end',
  },
});

export default ToolCard;
