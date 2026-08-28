import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Colors } from '../theme/colors';
import GlassInput from './GlassInput';
import GradientButton from './GradientButton';

interface Props {
  visible: boolean;
  title?: string;
  message?: string;
  error?: string | null;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

/**
 * Prompts the user for a PDF password. Used when opening an encrypted PDF.
 */
const PasswordModal = ({
  visible,
  title = 'Password Required',
  message = 'This PDF is protected. Enter its password to open it.',
  error,
  onSubmit,
  onCancel,
}: Props) => {
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (visible) {
      setPassword('');
    }
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.overlay}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.card}>
            <Text style={styles.lock}>{'\u{1F512}'}</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>

            <GlassInput
              placeholder={'Enter password\u2026'}
              value={password}
              onChangeText={setPassword}
              isPassword
              autoFocus
              returnKeyType="go"
              onSubmitEditing={() => password.trim() && onSubmit(password)}
              containerStyle={{ marginBottom: 8, width: '100%' }}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <GradientButton
              label="Open"
              onPress={() => onSubmit(password)}
              disabled={!password.trim()}
              color={Colors.success}
              style={styles.btn}
            />
            <TouchableOpacity onPress={onCancel} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  overlay: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    backgroundColor: Colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    padding: 24,
    alignItems: 'center',
  },
  lock: {
    fontSize: 44,
    marginBottom: 8,
  },
  title: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  message: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 19,
  },
  error: {
    color: Colors.error,
    fontSize: 13,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  btn: {
    width: '100%',
    marginTop: 4,
  },
  cancelBtn: {
    paddingVertical: 12,
  },
  cancelText: {
    color: Colors.textMuted,
    fontSize: 15,
  },
});

export default PasswordModal;
