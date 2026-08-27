import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import { protectPDF, PDFPermissions } from '../services/pdfService';
import { resolveFilePath, getOutputFileName, formatFileSize } from '../services/fileService';
import GlassCard from '../components/GlassCard';
import GlassInput from '../components/GlassInput';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';

const ProtectScreen = () => {
  const navigation = useNavigation();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [permissions, setPermissions] = useState<PDFPermissions>({
    printing: true,
    copying: false,
    modifying: false,
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (picked?.uri) {
        setFile({ uri: picked.uri, name: picked.name ?? 'file.pdf', size: picked.size ?? undefined });
      }
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
    }
  };

  const handleProtect = async () => {
    if (!file || !password) {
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
    setLoading(true);
    try {
      const path = await resolveFilePath(file.uri);
      const ownerPassword = `${password}-${Date.now()}-${Math.random()}`;
      const bytes = await protectPDF(path, password, ownerPassword, permissions);
      setResult(bytes);
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not protect PDF', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const togglePermission = (key: keyof PDFPermissions) =>
    setPermissions(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>{'\u2190'}</Text>
        </TouchableOpacity>
        <View><Text style={styles.screenTitle}>Protect PDF</Text><Text style={styles.screenSub}>Add AES-256 password protection</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text>
          <Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
        </TouchableOpacity>
        {file && <GlassCard style={styles.infoCard}><Text style={styles.infoRow}>{file.name}</Text>{file.size ? <Text style={styles.infoSub}>{formatFileSize(file.size)}</Text> : null}</GlassCard>}
        <GlassInput label="Open Password" value={password} onChangeText={setPassword} isPassword placeholder="At least 4 characters" />
        <GlassInput label="Confirm Password" value={confirm} onChangeText={setConfirm} isPassword placeholder="Repeat password" />
        <GlassCard style={styles.permissions}>
          <Text style={styles.permissionTitle}>Allowed actions</Text>
          {(['printing', 'copying', 'modifying'] as const).map(key => (
            <View key={key} style={styles.permissionRow}>
              <Text style={styles.permissionLabel}>{key[0].toUpperCase() + key.slice(1)}</Text>
              <Switch value={permissions[key]} onValueChange={() => togglePermission(key)} trackColor={{ false: '#4B5563', true: Colors.accent }} />
            </View>
          ))}
        </GlassCard>
        <GradientButton label={'\u{1F512}  Protect & Save'} onPress={handleProtect} loading={loading} disabled={!file || !password || !confirm} color={Colors.accent} />
      </ScrollView>
      <SaveDialog visible={showSave} data={result} defaultName={getOutputFileName('protected')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  backBtn: { marginRight: 14, padding: 4 }, backText: { color: Colors.text, fontSize: 22 },
  screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' }, screenSub: { color: Colors.textMuted, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.accent + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 }, addLabel: { color: Colors.accent, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  infoCard: { gap: 4 }, infoRow: { color: Colors.text, fontSize: 14, fontWeight: '600' }, infoSub: { color: Colors.textMuted, fontSize: 13 },
  permissions: { gap: 10 }, permissionTitle: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  permissionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, permissionLabel: { color: Colors.textMuted, fontSize: 14 },
});

export default ProtectScreen;
