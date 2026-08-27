import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { Colors } from '../theme/colors';
import { PickedFile } from '../types';
import { imagesToPDF } from '../services/pdfService';
import { resolveFilePath, getOutputFileName } from '../services/fileService';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';

const ImagesToPDFScreen = () => {
  const navigation = useNavigation();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const pickImages = async () => {
    try {
      const picked = await pick({ type: [types.images], allowMultiSelection: true });
      const supported = picked.filter(file => /image\/(jpeg|jpg|png)/i.test(file.type ?? '') || /\.(jpe?g|png)$/i.test(file.name ?? ''));
      if (supported.length !== picked.length) {
        setToast({ msg: 'Only JPG and PNG images are supported', type: 'error' });
      }
      setFiles(prev => [...prev, ...supported.map(file => ({ uri: file.uri, name: file.name ?? 'image.jpg', size: file.size ?? undefined, type: file.type ?? undefined }))]);
    } catch (e: any) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: e?.message ?? 'Could not pick images', type: 'error' });
      }
    }
  };

  const move = (index: number, direction: -1 | 1) => setFiles(prev => {
    const target = index + direction;
    if (target < 0 || target >= prev.length) return prev;
    const next = [...prev];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });

  const createPDF = async () => {
    if (!files.length) return;
    setLoading(true);
    try {
      const images = await Promise.all(files.map(async file => ({ filePath: await resolveFilePath(file.uri), name: file.name, type: file.type })));
      setResult(await imagesToPDF(images));
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not create PDF', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={styles.backText}>{'\u2190'}</Text></TouchableOpacity>
        <View><Text style={styles.screenTitle}>Images to PDF</Text><Text style={styles.screenSub}>Combine JPG and PNG images</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.addBtn} onPress={pickImages} activeOpacity={0.8}>
          <Text style={styles.addIcon}>{'\u2795'}</Text><Text style={styles.addLabel}>Add Images</Text>
        </TouchableOpacity>
        {files.length > 0 && <View style={styles.listCard}>{files.map((file, index) => (
          <View key={file.uri + index} style={styles.fileRow}>
            <Text style={styles.fileIcon}>{'\u{1F5BC}\uFE0F'}</Text>
            <Text style={styles.fileName} numberOfLines={1}>{index + 1}. {file.name}</Text>
            <TouchableOpacity onPress={() => move(index, -1)} style={styles.rowBtn}><Text style={styles.rowBtnText}>{'\u25B2'}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => move(index, 1)} style={styles.rowBtn}><Text style={styles.rowBtnText}>{'\u25BC'}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => setFiles(prev => prev.filter((_, i) => i !== index))} style={styles.rowBtn}><Text style={styles.removeText}>{'\u2715'}</Text></TouchableOpacity>
          </View>
        ))}</View>}
        {files.length > 0 && <Text style={styles.hint}>{files.length} image(s) · one A4 page per image</Text>}
        <GradientButton label={'\u{1F4C4}  Create & Save PDF'} onPress={createPDF} loading={loading} disabled={!files.length} color={Colors.secondary} />
      </ScrollView>
      <SaveDialog visible={showSave} data={result} defaultName={getOutputFileName('images')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  backBtn: { marginRight: 14, padding: 4 }, backText: { color: Colors.text, fontSize: 22 }, screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' }, screenSub: { color: Colors.textMuted, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.secondary + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 }, addLabel: { color: Colors.secondary, fontWeight: '600', fontSize: 15 },
  listCard: { backgroundColor: Colors.glass, borderWidth: 1, borderColor: Colors.glassBorder, borderRadius: 16, overflow: 'hidden' },
  fileRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  fileIcon: { fontSize: 17, marginRight: 8 }, fileName: { color: Colors.text, fontSize: 13, flex: 1 }, rowBtn: { padding: 6 }, rowBtnText: { color: Colors.textMuted, fontSize: 12 }, removeText: { color: Colors.error, fontSize: 13 },
  hint: { color: Colors.textMuted, fontSize: 13, textAlign: 'center' },
});

export default ImagesToPDFScreen;
