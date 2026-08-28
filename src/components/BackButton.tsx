import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Colors } from '../theme/colors';

interface Props {
  onPress?: () => void;
  style?: ViewStyle;
}

const BackButton = ({ onPress, style }: Props) => {
  const navigation = useNavigation();

  return (
    <TouchableOpacity
      onPress={onPress ?? (() => navigation.goBack())}
      style={[styles.button, style]}
      activeOpacity={0.7}
      // Keeps the tap area comfortable even next to the screen edge.
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <Text style={styles.icon}>{'\u2039'}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  icon: {
    color: Colors.text,
    fontSize: 32,
    fontWeight: '600',
    lineHeight: 36,
    // Optical centering: the glyph sits low in its line box.
    marginTop: -4,
  },
});

export default BackButton;
