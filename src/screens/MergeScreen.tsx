import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import { mergePDFs } from '../services/pdfService';
import {
  resolveFilePath,
  getOutputFileName,
} from '../services/fileService';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';

const MergeScreen = () => {
  const navigation = useNavigation();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickFiles = async () => {
    try {
      const picked = await pick({ type: [types.pdf], allowMultiSelection: true });
      if (!Array.isArray(picked)) {
        return;
      }
      const newFiles: PickedFile[] = picked
        .filter(f => !!f?.uri)
        .map(f => ({
          uri: f.uri,
          name: f.name ?? 'file.pdf',
          size: f.size ?? undefined,
          type: f.type ?? undefined,
        }));
      setFiles(prev => [...prev, ...newFiles]);
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not pick file', type: 'error' });
      }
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
    setLoading(true);
    try {
      const paths = await Promise.all(files.map(f => resolveFilePath(f.uri)));
      const merged = await mergePDFs(paths);
      setResult(merged);
      setToast({ msg: 'PDFs merged successfully!', type: 'success' });
      setTimeout(() => setShowSave(true), 600);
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
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {f.name}
                  </Text>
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
          loading={loading}
          disabled={files.length < 2}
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
  fileName: { color: Colors.text, fontSize: 13, fontWeight: '500' },
  orderBtn: { padding: 6 },
  orderText: { color: Colors.textMuted, fontSize: 12 },
  removeBtn: { padding: 6, marginLeft: 2 },
  removeText: { color: Colors.error, fontSize: 13 },
  countInfo: { color: Colors.textMuted, fontSize: 13, textAlign: 'center' },
  actionBtn: { marginTop: 8 },
});

export default MergeScreen;
