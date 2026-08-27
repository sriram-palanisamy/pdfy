import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import { getPDFPageCount, organizePDF } from '../services/pdfService';
import { resolveFilePath, getOutputFileName, formatFileSize } from '../services/fileService';
import GlassCard from '../components/GlassCard';
import GlassInput from '../components/GlassInput';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';

const OrganizeScreen = () => {
  const navigation = useNavigation();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [path, setPath] = useState('');
  const [totalPages, setTotalPages] = useState(0);
  const [pageOrder, setPageOrder] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (!picked?.uri) return;
      setLoading(true);
      const resolved = await resolveFilePath(picked.uri);
      const count = await getPDFPageCount(resolved);
      setFile({ uri: picked.uri, name: picked.name ?? 'file.pdf', size: picked.size ?? undefined });
      setPath(resolved);
      setTotalPages(count);
      setPageOrder(Array.from({ length: count }, (_, index) => index + 1).join(', '));
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not open PDF', type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const parseOrder = () => pageOrder.split(',').map(value => Number(value.trim())).filter(value => Number.isInteger(value));

  const handleOrganize = async () => {
    const pages = parseOrder();
    if (!file || !pages.length || pages.some(page => page < 1 || page > totalPages)) {
      setToast({ msg: `Enter comma-separated pages between 1 and ${totalPages}`, type: 'error' });
      return;
    }
    if (new Set(pages).size !== pages.length) {
      setToast({ msg: 'Each page can only be included once', type: 'error' });
      return;
    }
    setLoading(true);
    try {
      setResult(await organizePDF(path, pages));
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not organize PDF', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={styles.backText}>{'\u2190'}</Text></TouchableOpacity>
        <View><Text style={styles.screenTitle}>Organize Pages</Text><Text style={styles.screenSub}>Reorder, remove, or extract pages</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text><Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
        </TouchableOpacity>
        {file && <GlassCard style={styles.infoCard}><Text style={styles.infoRow}>{file.name}</Text>{file.size ? <Text style={styles.infoSub}>{formatFileSize(file.size)}</Text> : null}<Text style={styles.infoSub}>{totalPages} pages</Text></GlassCard>}
        <GlassCard>
          <Text style={styles.sectionTitle}>Output page order</Text>
          <GlassInput value={pageOrder} onChangeText={setPageOrder} placeholder="Example: 3, 1, 2" keyboardType="numbers-and-punctuation" containerStyle={styles.input} />
          <Text style={styles.hint}>Reorder the numbers or remove numbers to exclude pages. Example: 3, 1 keeps page 3 first, then page 1.</Text>
        </GlassCard>
        <GradientButton label={'\u{1F4D1}  Organize & Save'} onPress={handleOrganize} loading={loading} disabled={!file || !pageOrder.trim()} color={Colors.warning} />
      </ScrollView>
      <SaveDialog visible={showSave} data={result} defaultName={getOutputFileName('organized')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  backBtn: { marginRight: 14, padding: 4 }, backText: { color: Colors.text, fontSize: 22 }, screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' }, screenSub: { color: Colors.textMuted, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.warning + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 }, addLabel: { color: Colors.warning, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  infoCard: { gap: 4 }, infoRow: { color: Colors.text, fontSize: 14, fontWeight: '600' }, infoSub: { color: Colors.textMuted, fontSize: 13 },
  sectionTitle: { color: Colors.text, fontSize: 15, fontWeight: '600', marginBottom: 12 }, input: { marginBottom: 8 }, hint: { color: Colors.textMuted, fontSize: 12, lineHeight: 18 },
});

export default OrganizeScreen;
