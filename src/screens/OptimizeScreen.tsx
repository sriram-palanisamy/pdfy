import React, { useState } from 'react';
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import {
  getPDFPageCount,
  isPDFEncrypted,
  optimizePDF,
  PDFOptimizationResult,
} from '../services/pdfService';
import { formatFileSize, getOutputFileName, resolveFilePath } from '../services/fileService';
import BackButton from '../components/BackButton';
import ErrorToast from '../components/ErrorToast';
import GlassCard from '../components/GlassCard';
import GradientButton from '../components/GradientButton';
import ProcessingOverlay from '../components/ProcessingOverlay';
import SaveDialog from '../components/SaveDialog';

const MAX_FILE_BYTES = 150 * 1024 * 1024;
const isTablet = Math.min(Dimensions.get('window').width, Dimensions.get('window').height) >= 600;

const OptimizeScreen = () => {
  const [file, setFile] = useState<PickedFile | null>(null);
  const [path, setPath] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [result, setResult] = useState<PDFOptimizationResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const handlePickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (!picked?.uri) return;
      if (picked.size && picked.size > MAX_FILE_BYTES) {
        setToast({ msg: 'Choose a PDF smaller than 150 MB to avoid running out of memory.', type: 'error' });
        return;
      }
      setBusy('Checking PDF\u2026');
      setResult(null);
      const resolved = await resolveFilePath(picked.uri);
      if (await isPDFEncrypted(resolved)) {
        setToast({ msg: 'This PDF is password protected. Unlock it before optimizing.', type: 'error' });
        setFile(null);
        setPath('');
        setPageCount(0);
        return;
      }
      const pages = await getPDFPageCount(resolved);
      setFile({ uri: picked.uri, name: picked.name ?? 'file.pdf', size: picked.size ?? undefined });
      setPath(resolved);
      setPageCount(pages);
    } catch (error: any) {
      if (!(isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: error?.message ?? 'Could not open PDF', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleOptimize = async () => {
    if (!file || !path) return;
    setBusy('Optimizing PDF structure\u2026');
    try {
      const optimized = await optimizePDF(path);
      setResult(optimized);
      setToast({
        msg: optimized.usedOriginal
          ? 'The PDF is already efficiently encoded. No smaller lossless version was found.'
          : `Reduced by ${optimized.reductionPercent.toFixed(1)}%.`,
        type: 'success',
      });
    } catch (error: any) {
      setToast({ msg: error?.message ?? 'Could not optimize PDF', type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <BackButton />
        <View>
          <Text style={styles.screenTitle}>Optimize PDF</Text>
          <Text style={styles.screenSubtitle}>Lossless structural compression</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addButton} onPress={handlePickFile} activeOpacity={0.8}>
          <Text style={styles.addIcon}>+</Text>
          <Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
        </TouchableOpacity>
        {file && (
          <GlassCard style={styles.fileCard}>
            <Text style={styles.fileName}>{file.name}</Text>
            {file.size ? <Text style={styles.fileInfo}>Selected size: {formatFileSize(file.size)}</Text> : null}
            <Text style={styles.fileInfo}>{pageCount} pages</Text>
          </GlassCard>
        )}
        <GlassCard style={styles.explanationCard}>
          <Text style={styles.cardTitle}>Lossless optimization</Text>
          <Text style={styles.cardText}>
            Rewrites the PDF with compressed object streams while preserving text, images, links,
            page quality, and selectable content. Image-heavy PDFs may not become smaller.
          </Text>
        </GlassCard>
        <GradientButton label="Optimize PDF" onPress={handleOptimize} loading={!!busy} disabled={!file} color={Colors.secondary} />
        {result && (
          <GlassCard style={styles.resultCard}>
            <Text style={styles.cardTitle}>Result</Text>
            <View style={styles.statRow}><Text style={styles.statLabel}>Original</Text><Text style={styles.statValue}>{formatFileSize(result.originalBytes)}</Text></View>
            <View style={styles.statRow}><Text style={styles.statLabel}>Optimized</Text><Text style={styles.statValue}>{formatFileSize(result.optimizedBytes)}</Text></View>
            <View style={styles.statRow}><Text style={styles.statLabel}>Reduction</Text><Text style={[styles.statValue, styles.reduction]}>{formatFileSize(result.reductionBytes)} ({result.reductionPercent.toFixed(1)}%)</Text></View>
            {result.usedOriginal && <Text style={styles.noReduction}>The optimized rewrite was not smaller, so PDFy kept the original bytes.</Text>}
            <GradientButton label="Save / Share" onPress={() => setShowSave(true)} color={Colors.success} style={styles.saveButton} />
          </GlassCard>
        )}
      </ScrollView>
      <SaveDialog visible={showSave} data={result?.bytes ?? null} defaultName={getOutputFileName('optimized')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
      <ProcessingOverlay visible={!!busy} message={busy} hint="Lossless processing runs locally and can use significant memory for large files." />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: isTablet ? '18%' : 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  screenSubtitle: { color: Colors.textMuted, fontSize: 13 },
  body: { paddingHorizontal: isTablet ? '18%' : 20, paddingVertical: 20, gap: 16 },
  addButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.secondary + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 },
  addLabel: { color: Colors.secondary, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  fileCard: { gap: 5 },
  fileName: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  fileInfo: { color: Colors.textMuted, fontSize: 13 },
  explanationCard: { gap: 8 },
  cardTitle: { color: Colors.text, fontSize: 15, fontWeight: '700' },
  cardText: { color: Colors.textMuted, fontSize: 13, lineHeight: 19 },
  resultCard: { gap: 10 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statLabel: { color: Colors.textMuted, fontSize: 13 },
  statValue: { color: Colors.text, fontSize: 13, fontWeight: '600' },
  reduction: { color: Colors.success },
  noReduction: { color: Colors.warning, fontSize: 12, lineHeight: 18 },
  saveButton: { marginTop: 6 },
});

export default OptimizeScreen;
