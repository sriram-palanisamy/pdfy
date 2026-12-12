import React, { useCallback, useState } from 'react';
import {
  Dimensions,
  FlatList,
  ListRenderItem,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';
import { PickedFile, RootStackParamList } from '../types';
import {
  getPDFPageCount,
  isPDFEncrypted,
  PDFPageEdit,
  transformPDF,
} from '../services/pdfService';
import {
  resolveFilePath,
  getOutputFileName,
  formatFileSize,
  saveToCache,
} from '../services/fileService';
import BackButton from '../components/BackButton';
import GlassCard from '../components/GlassCard';
import GradientButton from '../components/GradientButton';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';
import ProcessingOverlay from '../components/ProcessingOverlay';

const LOCKED_MSG =
  'This PDF is password protected. Remove the password with Unlock PDF first, then organize it.';
const isTablet = Math.min(Dimensions.get('window').width, Dimensions.get('window').height) >= 600;

type Nav = NativeStackNavigationProp<RootStackParamList, 'Organize'>;

const OrganizeScreen = () => {
  const navigation = useNavigation<Nav>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [locked, setLocked] = useState(false);
  const [path, setPath] = useState('');
  const [pageEdits, setPageEdits] = useState<PDFPageEdit[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const activePages = pageEdits.filter(edit => !edit.deleted).length;
  const hasChanges = pageEdits.some(
    (edit, index) => edit.deleted || edit.rotation !== 0 || edit.sourcePage !== index + 1,
  );

  const handlePickFile = async () => {
    try {
      const [picked] = await pick({ type: [types.pdf] });
      if (!picked?.uri) return;
      setLocked(false);
      setResult(null);
      setBusy('Checking PDF\u2026');
      const resolved = await resolveFilePath(picked.uri);
      const isEncrypted = await isPDFEncrypted(resolved);
      setFile({ uri: picked.uri, name: picked.name ?? 'file.pdf', size: picked.size ?? undefined });
      setPath(resolved);
      setLocked(isEncrypted);
      if (isEncrypted) {
        setPageEdits([]);
        setToast({ msg: LOCKED_MSG, type: 'error' });
        return;
      }
      setBusy('Reading pages\u2026');
      const pageCount = await getPDFPageCount(resolved);
      setPageEdits(
        Array.from({ length: pageCount }, (_, index) => ({
          sourcePage: index + 1,
          rotation: 0 as const,
          deleted: false,
        })),
      );
    } catch (error: any) {
      if (!(isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED)) {
        setToast({ msg: error?.message ?? 'Could not open PDF', type: 'error' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleMove = useCallback((index: number, direction: -1 | 1) => {
    setPageEdits(current => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  const handleRotate = useCallback((sourcePage: number, direction: -1 | 1) => {
    setPageEdits(current => current.map(edit => {
      if (edit.sourcePage !== sourcePage) return edit;
      const rotation = ((edit.rotation + (direction === 1 ? 90 : 270)) % 360) as PDFPageEdit['rotation'];
      return { ...edit, rotation };
    }));
  }, []);

  const handleToggleDeleted = useCallback((sourcePage: number) => {
    setPageEdits(current => {
      const activeCount = current.filter(edit => !edit.deleted).length;
      const target = current.find(edit => edit.sourcePage === sourcePage);
      if (target && !target.deleted && activeCount === 1) {
        setToast({ msg: 'A PDF must contain at least one page.', type: 'error' });
        return current;
      }
      return current.map(edit =>
        edit.sourcePage === sourcePage ? { ...edit, deleted: !edit.deleted } : edit,
      );
    });
  }, []);

  const handleReset = () => {
    setPageEdits(current => [...current]
      .sort((a, b) => a.sourcePage - b.sourcePage)
      .map(edit => ({ ...edit, rotation: 0, deleted: false })));
  };

  const handlePreview = async () => {
    if (!file || locked || !activePages) return;
    setBusy('Preparing preview\u2026');
    try {
      const previewBytes = await transformPDF(path, pageEdits);
      setResult(previewBytes);
      const previewName = getOutputFileName('preview');
      const previewPath = await saveToCache(previewName, previewBytes);
      navigation.navigate('Viewer', { filePath: previewPath, fileName: previewName });
    } catch (error: any) {
      setToast({ msg: error?.message ?? 'Could not preview PDF', type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const handleSave = async () => {
    if (!file || locked || !activePages) return;
    setBusy('Applying page changes\u2026');
    try {
      setResult(await transformPDF(path, pageEdits));
      setShowSave(true);
    } catch (error: any) {
      setToast({ msg: error?.message ?? 'Could not organize PDF', type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const renderPage: ListRenderItem<PDFPageEdit> = useCallback(({ item, index }) => (
    <View style={[styles.pageRow, item.deleted && styles.pageRowDeleted]}>
      <View style={styles.pageDetails}>
        <Text style={[styles.pageTitle, item.deleted && styles.deletedText]}>Page {item.sourcePage}</Text>
        <Text style={styles.pageStatus}>
          {item.deleted
            ? 'Removed'
            : `Output ${pageEdits.slice(0, index + 1).filter(edit => !edit.deleted).length} · ${item.rotation}° change`}
        </Text>
      </View>
      {!item.deleted && (
        <>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Move page ${item.sourcePage} up`} onPress={() => handleMove(index, -1)} style={styles.iconButton}>
            <Text style={styles.iconText}>{'\u2191'}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Move page ${item.sourcePage} down`} onPress={() => handleMove(index, 1)} style={styles.iconButton}>
            <Text style={styles.iconText}>{'\u2193'}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Rotate page ${item.sourcePage} left`} onPress={() => handleRotate(item.sourcePage, -1)} style={styles.iconButton}>
            <Text style={styles.iconText}>{'\u21B6'}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Rotate page ${item.sourcePage} right`} onPress={() => handleRotate(item.sourcePage, 1)} style={styles.iconButton}>
            <Text style={styles.iconText}>{'\u21B7'}</Text>
          </TouchableOpacity>
        </>
      )}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${item.deleted ? 'Restore' : 'Remove'} page ${item.sourcePage}`} onPress={() => handleToggleDeleted(item.sourcePage)} style={styles.deleteButton}>
        <Text style={[styles.deleteText, item.deleted && styles.restoreText]}>{item.deleted ? 'Restore' : '\u2715'}</Text>
      </TouchableOpacity>
    </View>
  ), [handleMove, handleRotate, handleToggleDeleted, pageEdits]);

  const listHeader = (
    <View style={styles.topContent}>
      <TouchableOpacity style={styles.addButton} onPress={handlePickFile} activeOpacity={0.8}>
        <Text style={styles.addIcon}>{'\u{1F4C2}'}</Text>
        <Text style={styles.addLabel}>{file ? file.name : 'Pick a PDF File'}</Text>
      </TouchableOpacity>
      {file && (
        <GlassCard style={styles.infoCard}>
          <Text style={styles.infoTitle}>{file.name}</Text>
          {file.size ? <Text style={styles.infoText}>{formatFileSize(file.size)}</Text> : null}
          {locked ? <Text style={styles.warning}>{LOCKED_MSG}</Text> : <Text style={styles.infoText}>{activePages} of {pageEdits.length} pages included</Text>}
          <TouchableOpacity style={styles.viewButton} onPress={() => navigation.navigate('Viewer', { filePath: file.uri, fileName: file.name })} activeOpacity={0.8}>
            <Text style={styles.viewButtonText}>View PDF</Text>
          </TouchableOpacity>
        </GlassCard>
      )}
      {!!pageEdits.length && (
        <View style={styles.listHeading}>
          <View><Text style={styles.sectionTitle}>Pages</Text><Text style={styles.sectionHint}>Reorder, rotate, remove, or restore pages</Text></View>
          <TouchableOpacity disabled={!hasChanges} onPress={handleReset} style={[styles.resetButton, !hasChanges && styles.disabledButton]}>
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const listFooter = pageEdits.length ? (
    <View style={styles.footer}>
      <GradientButton label="Preview Changes" onPress={handlePreview} loading={!!busy} disabled={!hasChanges || locked || !activePages} color={Colors.secondary} />
      <GradientButton label="Apply & Save" onPress={handleSave} loading={!!busy} disabled={!hasChanges || locked || !activePages} color={Colors.warning} />
    </View>
  ) : null;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <BackButton />
        <View><Text style={styles.screenTitle}>Organize Pages</Text><Text style={styles.screenSubtitle}>Reorder, rotate, and remove pages</Text></View>
      </View>
      <FlatList
        data={pageEdits}
        renderItem={renderPage}
        keyExtractor={item => String(item.sourcePage)}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        contentContainerStyle={styles.listContent}
        windowSize={7}
        maxToRenderPerBatch={12}
        initialNumToRender={12}
        removeClippedSubviews
      />
      <SaveDialog visible={showSave} data={result} defaultName={getOutputFileName('organized')} onClose={() => setShowSave(false)} />
      <ErrorToast message={toast?.msg ?? ''} type={toast?.type ?? 'error'} visible={!!toast} onHide={() => setToast(null)} />
      <ProcessingOverlay visible={!!busy} message={busy} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingBottom: 16, paddingHorizontal: isTablet ? '18%' : 20, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  screenTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  screenSubtitle: { color: Colors.textMuted, fontSize: 13 },
  listContent: { paddingHorizontal: isTablet ? '18%' : 20, paddingBottom: 40 },
  topContent: { gap: 16, paddingTop: 20 },
  addButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.glass, borderWidth: 1.5, borderColor: Colors.warning + '60', borderStyle: 'dashed', borderRadius: 16, paddingVertical: 18, gap: 10 },
  addIcon: { fontSize: 20 },
  addLabel: { color: Colors.warning, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  infoCard: { gap: 5 },
  infoTitle: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  infoText: { color: Colors.textMuted, fontSize: 13 },
  warning: { color: Colors.warning, fontSize: 13, lineHeight: 18 },
  viewButton: { marginTop: 8, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: Colors.glass, borderWidth: 1, borderColor: Colors.glassBorder },
  viewButtonText: { color: Colors.text, fontSize: 12, fontWeight: '600' },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  sectionHint: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
  resetButton: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: Colors.glass, minHeight: 40, justifyContent: 'center' },
  disabledButton: { opacity: 0.4 },
  resetText: { color: Colors.warning, fontSize: 13, fontWeight: '600' },
  pageRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 12, marginTop: 10, backgroundColor: Colors.glass, borderWidth: 1, borderColor: Colors.glassBorder, borderRadius: 14 },
  pageRowDeleted: { opacity: 0.65 },
  pageDetails: { flex: 1, minWidth: 72 },
  pageTitle: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  pageStatus: { color: Colors.textMuted, fontSize: 10, marginTop: 3 },
  deletedText: { textDecorationLine: 'line-through' },
  iconButton: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  iconText: { color: Colors.text, fontSize: 19 },
  deleteButton: { minWidth: 38, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  deleteText: { color: Colors.error, fontSize: 15, fontWeight: '700' },
  restoreText: { color: Colors.success, fontSize: 11 },
  footer: { paddingTop: 20, gap: 12 },
});

export default OrganizeScreen;
