import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Modal } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';
import { PickedFile, RootStackParamList } from '../types';
import { isPDFEncrypted, protectPDF, PDFPermissions } from '../services/pdfService';
import { resolveFilePath, getOutputFileName, formatFileSize } from '../services/fileService';
import BackButton from '../components/BackButton';
import GlassCard from '../components/GlassCard';
import GlassInput from '../components/GlassInput';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';
import ProcessingOverlay from '../components/ProcessingOverlay';

const PERMISSIONS: {
  key: keyof PDFPermissions;
  label: string;
  title: string;
  detail: string;
}[] = [
  {
    key: 'printing',
    label: 'Printing',
    title: 'Printing',
    detail:
      'When this is on, people who open the PDF can print it.\n\nWhen it is off, they can still read the file, but printing is blocked in most PDF apps.',
  },
  {
    key: 'copying',
    label: 'Copying',
    title: 'Copying',
    detail:
      'When this is on, people can select text in the PDF and copy it.\n\nWhen it is off, they can still read the file, but they cannot copy the text.',
  },
  {
    key: 'modifying',
    label: 'Modifying',
    title: 'Modifying',
    detail:
      'When this is on, people can edit the PDF — for example change pages, add comments, or fill forms.\n\nWhen it is off, they can only look at it.',
  },
];

type Nav = NativeStackNavigationProp<RootStackParamList, 'Protect'>;

const ProtectScreen = () => {
  const navigation = useNavigation<Nav>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [alreadyProtected, setAlreadyProtected] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [permissions, setPermissions] = useState<PDFPermissions>({
    printing: true,
    copying: false,
    modifying: false,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);
  const [infoKey, setInfoKey] = useState<keyof PDFPermissions | null>(null);

  const pickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (!picked?.uri) {
        return;
      }
      setBusy('Checking whether this PDF is already protected\u2026');
      const resolved = await resolveFilePath(picked.uri);
      const isEnc = await isPDFEncrypted(resolved);
      setFile({
        uri: picked.uri,
        name: picked.name ?? 'file.pdf',
        size: picked.size ?? undefined,
      });
      setAlreadyProtected(isEnc);
      setPassword('');
      setConfirm('');
      if (isEnc) {
        setToast({
          msg: 'This PDF is already password protected. Unlock it first, then protect it again.',
          type: 'error',
        });
      }
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setFile(null);
        setAlreadyProtected(null);
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleProtect = async () => {
    if (!file) {
      setToast({ msg: 'Select a PDF and enter a password', type: 'error' });
      return;
    }
    if (alreadyProtected) {
      setToast({
        msg: 'This PDF is already password protected. Unlock it first, then protect it again.',
        type: 'error',
      });
      return;
    }
    if (!password) {
      setToast({ msg: 'Select a PDF and enter a password', type: 'error' });
      return;
    }
    if (password !== confirm) {
      setToast({ msg: 'Passwords do not match', type: 'error' });
      return;
    }
    if (password.length < 4) {
      setToast({ msg: 'Password must be at least 4 characters', type: 'error' });
      return;
    }
    setBusy('Encrypting PDF\u2026');
    try {
      const path = await resolveFilePath(file.uri);
      const ownerPassword = `${password}-${Date.now()}-${Math.random()}`;
      const bytes = await protectPDF(path, password, ownerPassword, permissions);
      setResult(bytes);
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not protect PDF', type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const togglePermission = (key: keyof PDFPermissions) =>
    setPermissions(prev => ({ ...prev, [key]: !prev[key] }));

  const allOff = !permissions.printing && !permissions.copying && !permissions.modifying;
  const infoItem = PERMISSIONS.find(p => p.key === infoKey);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <BackButton />
        <View><Text style={styles.screenTitle}>Protect PDF</Text><Text style={styles.screenSub}>Add AES-256 password protection</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text>
          <Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
        </TouchableOpacity>
        {file && (
          <GlassCard style={styles.infoCard}>
            <Text style={styles.infoRow}>{file.name}</Text>
            {file.size ? <Text style={styles.infoSub}>{formatFileSize(file.size)}</Text> : null}
            {alreadyProtected === true && (
              <Text style={styles.warning}>
                This PDF is already password protected. Unlock it first, then add a new password.
              </Text>
            )}
            {alreadyProtected === false && (
              <Text style={styles.infoSub}>Not password protected</Text>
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
        <GlassInput label="Open Password" value={password} onChangeText={setPassword} isPassword placeholder="At least 4 characters" />
        <GlassInput label="Confirm Password" value={confirm} onChangeText={setConfirm} isPassword placeholder="Repeat password" />
        <GlassCard style={styles.permissions}>
          <Text style={styles.permissionTitle}>Allowed actions</Text>
          <Text style={styles.permissionHint}>
            These apply after someone opens the PDF with your password. You can turn all of them off to make the file view-only.
          </Text>
          {PERMISSIONS.map(item => (
            <View key={item.key} style={styles.permissionRow}>
              <View style={styles.permissionLabelRow}>
                <Text style={styles.permissionLabel}>{item.label}</Text>
                <TouchableOpacity
                  onPress={() => setInfoKey(item.key)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={`About ${item.label}`}
                  style={styles.infoBtn}
                >
                  <Text style={styles.infoIcon}>{'\u24D8'}</Text>
                </TouchableOpacity>
              </View>
              <Switch
                value={permissions[item.key]}
                onValueChange={() => togglePermission(item.key)}
                trackColor={{ false: '#4B5563', true: Colors.accent }}
              />
            </View>
          ))}
          {allOff ? (
            <Text style={styles.viewOnly}>
              View only. People can open the PDF with the password, but they cannot print, copy, or edit it.
            </Text>
          ) : null}
        </GlassCard>
        <GradientButton label={'\u{1F512}  Protect & Save'} onPress={handleProtect} loading={!!busy} disabled={!file || alreadyProtected !== false || !password || !confirm} color={Colors.accent} />
      </ScrollView>
      <SaveDialog visible={showSave} data={result} defaultName={getOutputFileName('protected')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
      <ProcessingOverlay visible={!!busy} message={busy} />
      <Modal visible={!!infoItem} transparent animationType="fade" onRequestClose={() => setInfoKey(null)}>
        <View style={styles.infoOverlay}>
          <View style={styles.infoModalCard}>
            <Text style={styles.infoTitle}>{infoItem?.title}</Text>
            <Text style={styles.infoBody}>{infoItem?.detail}</Text>
            <TouchableOpacity onPress={() => setInfoKey(null)} style={styles.infoClose} accessibilityRole="button" accessibilityLabel="Close">
              <Text style={styles.infoCloseText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' }, screenSub: { color: Colors.textMuted, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.accent + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 }, addLabel: { color: Colors.accent, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  infoCard: { gap: 4 }, infoRow: { color: Colors.text, fontSize: 14, fontWeight: '600' }, infoSub: { color: Colors.textMuted, fontSize: 13 },
  warning: { color: Colors.warning, fontSize: 13, lineHeight: 18, marginTop: 4 },
  viewBtn: { marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: Colors.glass, borderWidth: 1, borderColor: Colors.glassBorder },
  viewBtnText: { color: Colors.text, fontSize: 12, fontWeight: '600' },
  permissions: { gap: 10 },
  permissionTitle: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  permissionHint: { color: Colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 2 },
  permissionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  permissionLabelRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12, gap: 6 },
  permissionLabel: { color: Colors.textMuted, fontSize: 14 },
  infoBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  infoIcon: { color: Colors.secondary, fontSize: 16, fontWeight: '700' },
  viewOnly: { color: Colors.warning, fontSize: 12, lineHeight: 17, marginTop: 2 },
  infoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  infoModalCard: {
    width: '100%',
    backgroundColor: Colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    padding: 24,
  },
  infoTitle: { color: Colors.text, fontSize: 18, fontWeight: '700', marginBottom: 10 },
  infoBody: { color: Colors.textMuted, fontSize: 14, lineHeight: 21, marginBottom: 18 },
  infoClose: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  infoCloseText: { color: Colors.secondary, fontSize: 15, fontWeight: '600' },
});

export default ProtectScreen;
