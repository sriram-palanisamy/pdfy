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
}

const ToolCard = ({ icon, title, subtitle, color, bg, onPress }: Props) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: bg, borderColor: color + '40' }]}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={2}>
        {subtitle}
      </Text>
      <Text style={[styles.arrow, { color }]}>{'\u2192'}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: 20,
    padding: 16,
    margin: 6,
    minHeight: 140,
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
  iconText: {
    fontSize: 22,
  },
  title: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 3,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    lineHeight: 15,
    flex: 1,
  },
  arrow: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
});

export default ToolCard;
