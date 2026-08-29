import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';
import { PickedFile, RootStackParamList } from '../types';
import { getPDFPageCount, organizePDF, isPDFEncrypted } from '../services/pdfService';
import { resolveFilePath, getOutputFileName, formatFileSize } from '../services/fileService';
import BackButton from '../components/BackButton';
import GlassCard from '../components/GlassCard';
import GlassInput from '../components/GlassInput';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';
import ProcessingOverlay from '../components/ProcessingOverlay';

const LOCKED_MSG =
  'This PDF is password protected. Remove the password with Unlock PDF first, then organize it.';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Organize'>;

const OrganizeScreen = () => {
  const navigation = useNavigation<Nav>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [locked, setLocked] = useState(false);
  const [path, setPath] = useState('');
  const [totalPages, setTotalPages] = useState(0);
  const [pageOrder, setPageOrder] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (!picked?.uri) return;
      setLocked(false);
      setBusy('Checking PDF\u2026');
      const resolved = await resolveFilePath(picked.uri);
      const isEnc = await isPDFEncrypted(resolved);
      setFile({ uri: picked.uri, name: picked.name ?? 'file.pdf', size: picked.size ?? undefined });
      setPath(resolved);
      setLocked(isEnc);
      if (isEnc) {
        setTotalPages(0);
        setPageOrder('');
        setToast({ msg: LOCKED_MSG, type: 'error' });
        return;
      }
      setBusy('Reading PDF\u2026');
      const count = await getPDFPageCount(resolved);
      setTotalPages(count);
      setPageOrder(Array.from({ length: count }, (_, index) => index + 1).join(', '));
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not open PDF', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const parseOrder = () => pageOrder.split(',').map(value => Number(value.trim())).filter(value => Number.isInteger(value));

  const handleOrganize = async () => {
    if (locked) {
      setToast({ msg: LOCKED_MSG, type: 'error' });
      return;
    }
    const pages = parseOrder();
    if (!file || !pages.length || pages.some(page => page < 1 || page > totalPages)) {
      setToast({ msg: `Enter comma-separated pages between 1 and ${totalPages}`, type: 'error' });
      return;
    }
    if (new Set(pages).size !== pages.length) {
      setToast({ msg: 'Each page can only be included once', type: 'error' });
      return;
    }
    setBusy('Rebuilding pages\u2026');
    try {
      setResult(await organizePDF(path, pages));
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not organize PDF', type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <BackButton />
        <View><Text style={styles.screenTitle}>Organize Pages</Text><Text style={styles.screenSub}>Reorder, remove, or extract pages</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text><Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
        </TouchableOpacity>
        {file && (
          <GlassCard style={styles.infoCard}>
            <Text style={styles.infoRow}>{file.name}</Text>
            {file.size ? <Text style={styles.infoSub}>{formatFileSize(file.size)}</Text> : null}
            {locked ? (
              <Text style={styles.warning}>{'\u{1F512}  '}{LOCKED_MSG}</Text>
            ) : (
              <Text style={styles.infoSub}>{totalPages} pages</Text>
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
        <GlassCard>
          <Text style={styles.sectionTitle}>Output page order</Text>
          <GlassInput value={pageOrder} onChangeText={setPageOrder} placeholder="Example: 3, 1, 2" keyboardType="numbers-and-punctuation" containerStyle={styles.input} />
          <Text style={styles.hint}>Reorder the numbers or remove numbers to exclude pages. Example: 3, 1 keeps page 3 first, then page 1.</Text>
        </GlassCard>
        <GradientButton label={'\u{1F4D1}  Organize & Save'} onPress={handleOrganize} loading={!!busy} disabled={!file || locked || !pageOrder.trim()} color={Colors.warning} />
      </ScrollView>
      <SaveDialog visible={showSave} data={result} defaultName={getOutputFileName('organized')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
      <ProcessingOverlay visible={!!busy} message={busy} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' }, screenSub: { color: Colors.textMuted, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.warning + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 }, addLabel: { color: Colors.warning, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  infoCard: { gap: 4 }, infoRow: { color: Colors.text, fontSize: 14, fontWeight: '600' }, infoSub: { color: Colors.textMuted, fontSize: 13 },
  warning: { color: Colors.warning, fontSize: 13, lineHeight: 18, marginTop: 4 },
  viewBtn: { marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: Colors.glass, borderWidth: 1, borderColor: Colors.glassBorder },
  viewBtnText: { color: Colors.text, fontSize: 12, fontWeight: '600' },
  sectionTitle: { color: Colors.text, fontSize: 15, fontWeight: '600', marginBottom: 12 }, input: { marginBottom: 8 }, hint: { color: Colors.textMuted, fontSize: 12, lineHeight: 18 },
});

export default OrganizeScreen;
