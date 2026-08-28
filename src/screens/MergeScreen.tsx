import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import { mergePDFs, isPDFEncrypted } from '../services/pdfService';
import {
  resolveFilePath,
  getOutputFileName,
} from '../services/fileService';
import BackButton from '../components/BackButton';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';
import ProcessingOverlay from '../components/ProcessingOverlay';

interface MergeFile extends PickedFile {
  path: string;
  locked: boolean;
}

const MergeScreen = () => {
  const [files, setFiles] = useState<MergeFile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickFiles = async () => {
    try {
      const picked = await pick({ type: [types.pdf], allowMultiSelection: true });
      if (!Array.isArray(picked)) {
        return;
      }
      const candidates = picked.filter(f => !!f?.uri);
      if (candidates.length === 0) {
        return;
      }
      setBusy(`Checking ${candidates.length} file(s)\u2026`);
      const newFiles: MergeFile[] = [];
      for (const f of candidates) {
        const path = await resolveFilePath(f.uri);
        newFiles.push({
          uri: f.uri,
          name: f.name ?? 'file.pdf',
          size: f.size ?? undefined,
          type: f.type ?? undefined,
          path,
          locked: await isPDFEncrypted(path),
        });
      }
      setFiles(prev => [...prev, ...newFiles]);
      const lockedCount = newFiles.filter(f => f.locked).length;
      if (lockedCount > 0) {
        setToast({
          msg: `${lockedCount} file(s) are password protected. Remove the password with Unlock PDF first, then merge.`,
          type: 'error',
        });
      }
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const removeFile = (index: number) =>
    setFiles(prev => prev.filter((_, i) => i !== index));

  const move = (index: number, dir: -1 | 1) => {
    setFiles(prev => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) {
        return prev;
      }
      const arr = [...prev];
      [arr[index], arr[target]] = [arr[target], arr[index]];
      return arr;
    });
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setToast({ msg: 'Select at least 2 PDF files to merge', type: 'error' });
      return;
    }
    if (files.some(f => f.locked)) {
      setToast({
        msg: 'Remove the password from the protected file(s) with Unlock PDF first, then merge.',
        type: 'error',
      });
      return;
    }
    setBusy(`Merging ${files.length} PDFs\u2026`);
    try {
      const merged = await mergePDFs(files.map(f => f.path));
      setResult(merged);
      setToast({ msg: 'PDFs merged successfully!', type: 'success' });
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
          <Text style={styles.screenTitle}>Merge PDF</Text>
          <Text style={styles.screenSub}>Combine multiple PDFs</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickFiles} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u2795'}</Text>
          <Text style={styles.addLabel}>Add PDF Files</Text>
        </TouchableOpacity>

        {files.length > 0 && (
          <View style={styles.listCard}>
            {files.map((f, i) => (
              <View key={f.uri + i} style={styles.fileRow}>
                <Text style={styles.fileIcon}>{'\u{1F4C4}'}</Text>
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {f.name}
                  </Text>
                  {f.locked ? (
                    <Text style={styles.lockedTag}>
                      {'\u{1F512}  Password protected \u00B7 unlock first'}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity onPress={() => move(i, -1)} style={styles.orderBtn}>
                  <Text style={styles.orderText}>{'\u25B2'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => move(i, 1)} style={styles.orderBtn}>
                  <Text style={styles.orderText}>{'\u25BC'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeFile(i)} style={styles.removeBtn}>
                  <Text style={styles.removeText}>{'\u2715'}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {files.length > 0 && (
          <Text style={styles.countInfo}>{files.length} file(s) selected</Text>
        )}

        <GradientButton
          label={'\u{1F517}  Merge & Save'}
          onPress={handleMerge}
          loading={!!busy}
          disabled={files.length < 2 || files.some(f => f.locked)}
          color={Colors.primary}
          style={styles.actionBtn}
        />
      </ScrollView>

      <SaveDialog
        visible={showSave}
        data={result}
        defaultName={getOutputFileName('merged')}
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
    borderColor: Colors.primary + '60',
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
  },
  addIcon: { fontSize: 20 },
  addLabel: { color: Colors.primary, fontWeight: '600', fontSize: 15 },
  listCard: {
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: 16,
    overflow: 'hidden',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.glassBorder,
  },
  fileIcon: { fontSize: 18 },
  fileInfo: { flex: 1, marginLeft: 10 },
  fileName: { color: Colors.text, fontSize: 13, fontWeight: '500' },
  lockedTag: { color: Colors.warning, fontSize: 11, marginTop: 2 },
  orderBtn: { padding: 6 },
  orderText: { color: Colors.textMuted, fontSize: 12 },
  removeBtn: { padding: 6, marginLeft: 2 },
  removeText: { color: Colors.error, fontSize: 13 },
  countInfo: { color: Colors.textMuted, fontSize: 13, textAlign: 'center' },
  actionBtn: { marginTop: 8 },
});

export default MergeScreen;
