import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import { splitPDF, getPDFPageCount } from '../services/pdfService';
import {
  resolveFilePath,
  getOutputFileName,
  formatFileSize,
} from '../services/fileService';
import GlassCard from '../components/GlassCard';
import GlassInput from '../components/GlassInput';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';

const SplitScreen = () => {
  const navigation = useNavigation();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [fromPage, setFromPage] = useState('1');
  const [toPage, setToPage] = useState('1');
  const [loading, setLoading] = useState(false);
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
      setLoading(true);
      const resolved = await resolveFilePath(picked.uri);
      const count = await getPDFPageCount(resolved);
      setTotalPages(count);
      setFromPage('1');
      setToPage(String(count));
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSplit = async () => {
    if (!file) {
      setToast({ msg: 'Please select a PDF first', type: 'error' });
      return;
    }
    const from = parseInt(fromPage, 10);
    const to = parseInt(toPage, 10);
    if (isNaN(from) || isNaN(to) || from < 1 || to < from || to > totalPages) {
      setToast({ msg: `Enter pages between 1 and ${totalPages}`, type: 'error' });
      return;
    }
    setLoading(true);
    try {
      const resolved = await resolveFilePath(file.uri);
      const bytes = await splitPDF(resolved, from, to);
      setResult(bytes);
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'An error occurred', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>{'\u2190'}</Text>
        </TouchableOpacity>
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
            <Text style={styles.infoSub}>{totalPages} pages</Text>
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
          loading={loading}
          disabled={!file}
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
  backBtn: { marginRight: 14, padding: 4 },
  backText: { color: Colors.text, fontSize: 22 },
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
  rangeTitle: { color: Colors.text, fontSize: 15, fontWeight: '600', marginBottom: 12 },
  rangeRow: { flexDirection: 'row' },
  rangeHint: { color: Colors.textMuted, fontSize: 12, marginTop: 10 },
  actionBtn: { marginTop: 4 },
});

export default SplitScreen;
