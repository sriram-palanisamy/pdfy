import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import RNShare from 'react-native-share';
import { Colors } from '../theme/colors';
import { saveToDownloads, saveToCache } from '../services/fileService';
import GlassInput from './GlassInput';
import GradientButton from './GradientButton';

interface Props {
  visible: boolean;
  data: Uint8Array | null;
  defaultName: string;
  onClose: () => void;
}

const SaveDialog = ({ visible, data, defaultName, onClose }: Props) => {
  const [fileName, setFileName] = useState(defaultName);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setFileName(defaultName);
    }
  }, [visible, defaultName]);

  const normalizedName = () =>
    fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;

  const handleSaveDownloads = async () => {
    if (!data) {
      return;
    }
    setSaving(true);
    try {
      const path = await saveToDownloads(normalizedName(), data);
      Alert.alert('Saved!', `File saved to Downloads:\n${path}`, [
        { text: 'OK', onPress: onClose },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save to Downloads');
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    if (!data) {
      return;
    }
    setSaving(true);
    try {
      const name = normalizedName();
      const cached = await saveToCache(name, data);
      await RNShare.open({
        url: `file://${cached}`,
        type: 'application/pdf',
        filename: name,
        showAppsToView: true,
      });
    } catch (e: any) {
      if (!e?.message?.includes('User did not share')) {
        Alert.alert('Error', e?.message ?? 'Could not share file');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>{'\u{1F4BE}  Save File'}</Text>

          <GlassInput
            label="File Name"
            value={fileName}
            onChangeText={setFileName}
            placeholder="output.pdf"
          />

          {saving ? (
            <ActivityIndicator color={Colors.primary} style={{ marginVertical: 20 }} />
          ) : (
            <>
              <GradientButton
                label={'\u2B07\uFE0F  Save to Downloads'}
                onPress={handleSaveDownloads}
                color={Colors.primary}
                style={styles.btn}
              />
              <GradientButton
                label={'\u{1F4E4}  Share / Save via Apps'}
                onPress={handleShare}
                color={Colors.accent}
                style={styles.btn}
              />
              <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    borderTopWidth: 1,
    borderColor: Colors.glassBorder,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.glassBorder,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  title: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  btn: {
    marginBottom: 12,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelText: {
    color: Colors.textMuted,
    fontSize: 15,
  },
});

export default SaveDialog;
