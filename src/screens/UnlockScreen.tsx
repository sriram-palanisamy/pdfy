import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';
import { PickedFile, RootStackParamList } from '../types';
import { isPDFEncrypted, unlockPDF } from '../services/pdfService';
import {
  resolveFilePath,
  getOutputFileName,
  formatFileSize,
} from '../services/fileService';
import BackButton from '../components/BackButton';
import GlassCard from '../components/GlassCard';
import GlassInput from '../components/GlassInput';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';
import ProcessingOverlay from '../components/ProcessingOverlay';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Unlock'>;

const UnlockScreen = () => {
  const navigation = useNavigation<Nav>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [encrypted, setEncrypted] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (!picked?.uri) {
        return;
      }
      setBusy('Checking whether this PDF is protected\u2026');
      const resolved = await resolveFilePath(picked.uri);
      const isEnc = await isPDFEncrypted(resolved);
      setFile({
        uri: picked.uri,
        name: picked.name ?? 'file.pdf',
        size: picked.size ?? undefined,
      });
      setEncrypted(isEnc);
      setPassword('');
      if (!isEnc) {
        setToast({
          msg: 'This PDF is not password protected. There is nothing to remove.',
          type: 'error',
        });
      }
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setFile(null);
        setEncrypted(null);
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleUnlock = async () => {
    if (!file) {
      setToast({ msg: 'Please select a PDF first', type: 'error' });
      return;
    }
    if (encrypted === false) {
      setToast({
        msg: 'This PDF is not password protected. There is nothing to remove.',
        type: 'error',
      });
      return;
    }
    if (!password.trim()) {
      setToast({ msg: 'Please enter the PDF password', type: 'error' });
      return;
    }
    setBusy('Removing password\u2026');
    try {
      const resolved = await resolveFilePath(file.uri);
      const bytes = await unlockPDF(resolved, password.trim());
      setResult(bytes);
      setToast({ msg: 'PDF unlocked successfully!', type: 'success' });
      setTimeout(() => setShowSave(true), 600);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'An error occurred', type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <BackButton />
        <View>
          <Text style={styles.screenTitle}>Unlock PDF</Text>
          <Text style={styles.screenSub}>Remove password protection</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.lockIcon}>
          <Text style={styles.lockEmoji}>{'\u{1F512}'}</Text>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={pickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text>
          <Text style={styles.addLabel}>{file ? file.name : 'Pick Locked PDF'}</Text>
        </TouchableOpacity>

        {file && (
          <GlassCard style={styles.infoCard}>
            <Text style={styles.infoRow}>
              {encrypted ? '\u{1F512}  ' : '\u{1F513}  '}
              {file.name}
            </Text>
            {file.size ? <Text style={styles.infoSub}>{formatFileSize(file.size)}</Text> : null}
            {encrypted === false && (
              <Text style={styles.warning}>
                This PDF is not password protected. Choose a locked file to remove a password.
              </Text>
            )}
            {encrypted === true && (
              <Text style={styles.infoSub}>Password protected</Text>
            )}
            <TouchableOpacity
              style={styles.viewBtn}
              onPress={() => navigation.navigate('Viewer', { filePath: file.uri, fileName: file.name })}
              activeOpacity={0.8}
            >
              <Text style={styles.viewBtnText}>{'\u{1F441}\uFE0F  View PDF'}</Text>
            </TouchableOpacity>
          </GlassCard>
        )}

        <GlassInput
          label="PDF Password"
          placeholder={'Enter password\u2026'}
          value={password}
          onChangeText={setPassword}
          isPassword
        />

        <GradientButton
          label={'\u{1F513}  Unlock & Save'}
          onPress={handleUnlock}
          loading={!!busy}
          disabled={!file || encrypted !== true || !password.trim()}
          color={Colors.success}
          style={styles.actionBtn}
        />
      </ScrollView>

      <SaveDialog
        visible={showSave}
        data={result}
        defaultName={getOutputFileName('unlocked')}
        onClose={() => setShowSave(false)}
      />
      <ErrorToast
        message={toast?.msg ?? ''}
        type={toast?.type ?? 'error'}
        visible={!!toast}
        onHide={() => setToast(null)}
      />
      <ProcessingOverlay visible={!!busy} message={busy} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.glassBorder,
  },
  screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  screenSub: { color: Colors.textMuted, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  lockIcon: { alignItems: 'center', paddingVertical: 10 },
  lockEmoji: { fontSize: 52 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.glass,
    borderWidth: 1.5,
    borderColor: Colors.success + '60',
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
  },
  addIcon: { fontSize: 20 },
  addLabel: { color: Colors.success, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  infoCard: { gap: 4 },
  infoRow: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  infoSub: { color: Colors.textMuted, fontSize: 13 },
  warning: { color: Colors.warning, fontSize: 13, lineHeight: 18, marginTop: 4 },
  viewBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  viewBtnText: { color: Colors.text, fontSize: 12, fontWeight: '600' },
  actionBtn: { marginTop: 4 },
});

export default UnlockScreen;
