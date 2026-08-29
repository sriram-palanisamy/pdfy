import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';
import { PickedFile, RootStackParamList } from '../types';
import { splitPDF, getPDFPageCount, isPDFEncrypted } from '../services/pdfService';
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

const LOCKED_MSG =
  'This PDF is password protected. Remove the password with Unlock PDF first, then split it.';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Split'>;

const SplitScreen = () => {
  const navigation = useNavigation<Nav>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [locked, setLocked] = useState(false);
  const [totalPages, setTotalPages] = useState(0);
  const [fromPage, setFromPage] = useState('1');
  const [toPage, setToPage] = useState('1');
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
      const pf: PickedFile = {
        uri: picked.uri,
        name: picked.name ?? 'file.pdf',
        size: picked.size ?? undefined,
      };
      setFile(pf);
      setTotalPages(0);
      setLocked(false);
      setBusy('Checking PDF\u2026');
      const resolved = await resolveFilePath(picked.uri);
      const isEnc = await isPDFEncrypted(resolved);
      setLocked(isEnc);
      if (isEnc) {
        setToast({ msg: LOCKED_MSG, type: 'error' });
        return;
      }
      setBusy('Reading PDF\u2026');
      const count = await getPDFPageCount(resolved);
      setTotalPages(count);
      setFromPage('1');
      setToPage(String(count));
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleSplit = async () => {
    if (!file) {
      setToast({ msg: 'Please select a PDF first', type: 'error' });
      return;
    }
    if (locked) {
      setToast({ msg: LOCKED_MSG, type: 'error' });
      return;
    }
    const from = parseInt(fromPage, 10);
    const to = parseInt(toPage, 10);
    if (isNaN(from) || isNaN(to) || from < 1 || to < from || to > totalPages) {
      setToast({ msg: `Enter pages between 1 and ${totalPages}`, type: 'error' });
      return;
    }
    setBusy(`Extracting pages ${from}\u2013${to}\u2026`);
    try {
      const resolved = await resolveFilePath(file.uri);
      const bytes = await splitPDF(resolved, from, to);
      setResult(bytes);
      setShowSave(true);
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
          <Text style={styles.screenTitle}>Split PDF</Text>
          <Text style={styles.screenSub}>Extract a page range</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text>
          <Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
        </TouchableOpacity>

        {file && (
          <GlassCard style={styles.infoCard}>
            <Text style={styles.infoRow}>{'\u{1F4C4}  '}{file.name}</Text>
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
          <Text style={styles.rangeTitle}>Page Range</Text>
          <View style={styles.rangeRow}>
            <GlassInput
              label="From"
              value={fromPage}
              onChangeText={setFromPage}
              keyboardType="number-pad"
              containerStyle={{ flex: 1, marginRight: 12, marginBottom: 0 }}
            />
            <GlassInput
              label="To"
              value={toPage}
              onChangeText={setToPage}
              keyboardType="number-pad"
              containerStyle={{ flex: 1, marginBottom: 0 }}
            />
          </View>
          {totalPages > 0 && (
            <Text style={styles.rangeHint}>
              Pages {fromPage}{'\u2013'}{toPage} {'\u2192'} split.pdf
            </Text>
          )}
        </GlassCard>

        <GradientButton
          label={'\u2702\uFE0F  Split & Save'}
          onPress={handleSplit}
          loading={!!busy}
          disabled={!file || locked}
          color={Colors.warning}
          style={styles.actionBtn}
        />
      </ScrollView>

      <SaveDialog
        visible={showSave}
        data={result}
        defaultName={getOutputFileName('split')}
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.glass,
    borderWidth: 1.5,
    borderColor: Colors.warning + '60',
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
  },
  addIcon: { fontSize: 20 },
  addLabel: { color: Colors.warning, fontWeight: '600', fontSize: 15 },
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
  rangeTitle: { color: Colors.text, fontSize: 15, fontWeight: '600', marginBottom: 12 },
  rangeRow: { flexDirection: 'row' },
  rangeHint: { color: Colors.textMuted, fontSize: 12, marginTop: 10 },
  actionBtn: { marginTop: 4 },
});

export default SplitScreen;
