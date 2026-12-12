import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Keyboard,
  BackHandler,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import Pdf from 'react-native-pdf';
import { RootStackParamList } from '../types';
import { Colors } from '../theme/colors';
import { resolveFilePath, getOutputFileName } from '../services/fileService';
import { isPDFEncrypted, unlockPDF } from '../services/pdfService';
import { searchPDF, PDFSearchMatch } from '../services/pdfSearchService';
import BackButton from '../components/BackButton';
import PasswordModal from '../components/PasswordModal';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';
import ProcessingOverlay from '../components/ProcessingOverlay';

type Route = RouteProp<RootStackParamList, 'Viewer'>;

const ZOOM_STEP = 0.25;
const MIN_SCALE = 0.5;
const MAX_SCALE = 4.0;

const ViewerScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();

  // Viewer is the root screen when launched via "Open with"; exit instead of no-op.
  const goBackOrExit = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      BackHandler.exitApp();
    }
  };
  const { filePath, fileName = 'document.pdf' } = route.params;

  // Plain filesystem path (for pdf-lib) and the file:// uri (for the viewer).
  const [fsPath, setFsPath] = useState<string | null>(null);
  const [password, setPassword] = useState<string | undefined>(undefined);
  const [encrypted, setEncrypted] = useState(false);

  const [askPassword, setAskPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [removing, setRemoving] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState<PDFSearchMatch[]>([]);
  const [activeMatch, setActiveMatch] = useState(0);

  const [scale, setScale] = useState(1);
  const pdfRef = useRef<any>(null);

  const applyScale = (next: number) => {
    const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, next));
    setScale(clamped);
    if (pdfRef.current?.setNativeProps) {
      pdfRef.current.setNativeProps({ scale: clamped });
    }
  };

  const zoomIn = () => applyScale(scale + ZOOM_STEP);
  const zoomOut = () => applyScale(scale - ZOOM_STEP);
  const resetZoom = () => applyScale(1);

  useEffect(() => {
    const prepare = async () => {
      try {
        const resolved = await resolveFilePath(filePath);
        setFsPath(resolved);
        const isEnc = await isPDFEncrypted(resolved);
        setEncrypted(isEnc);
        if (isEnc) {
          setLoading(false);
          setAskPassword(true);
        }
      } catch (e: any) {
        setLoading(false);
        setToast({ msg: 'Could not open file: ' + (e?.message ?? ''), type: 'error' });
      }
    };
    prepare();
  }, [filePath]);

  const viewerUri = fsPath
    ? fsPath.startsWith('file://')
      ? fsPath
      : `file://${fsPath}`
    : null;

  // Only render the Pdf once we either know it's unencrypted, or we have a password.
  const canRender = !!viewerUri && (!encrypted || !!password);

  const pagesReady = !loading && totalPages > 0;
  const canGoPrevious = pagesReady && currentPage > 1;
  const canGoNext = pagesReady && currentPage < totalPages;

  const goToPage = (target: number) => {
    if (!pagesReady) {
      return;
    }
    const clamped = Math.max(1, Math.min(totalPages, target));
    if (clamped === currentPage) {
      return;
    }
    pdfRef.current?.setPage(clamped);
    setCurrentPage(clamped);
  };

  const handlePasswordSubmit = (pwd: string) => {
    setPassword(pwd);
    setPasswordError(null);
    setAskPassword(false);
    setLoading(true);
  };

  const handleRemovePassword = async () => {
    if (!fsPath || !password) {
      return;
    }
    if (!encrypted) {
      setToast({
        msg: 'This PDF is not password protected. There is nothing to remove.',
        type: 'error',
      });
      return;
    }
    setRemoving(true);
    try {
      const bytes = await unlockPDF(fsPath, password);
      setResult(bytes);
      setShowSave(true);
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not remove password', type: 'error' });
    } finally {
      setRemoving(false);
    }
  };

  const resetSearch = () => {
    setMatches([]);
    setActiveMatch(0);
  };

  const toggleSearch = () => {
    setSearchOpen(open => {
      if (open) {
        setQuery('');
        resetSearch();
      }
      return !open;
    });
  };

  const runSearch = async () => {
    const trimmed = query.trim();

    if (!trimmed) {
      setToast({ msg: 'Enter text to search for.', type: 'error' });
      return;
    }
    if (!fsPath || !pagesReady) {
      setToast({ msg: 'The PDF is still loading. Try again in a moment.', type: 'error' });
      return;
    }
    if (encrypted && !password) {
      setToast({ msg: 'Unlock the PDF before searching.', type: 'error' });
      return;
    }

    Keyboard.dismiss();
    setSearching(true);
    resetSearch();

    try {
      const found = await searchPDF(fsPath, trimmed, password);
      setMatches(found);

      if (!found.length) {
        setToast({ msg: `No matches for "${trimmed}".`, type: 'error' });
        return;
      }

      setActiveMatch(0);
      goToPage(found[0].page);

      const hits = found.reduce(
        (sum: number, match: PDFSearchMatch) => sum + match.count,
        0,
      );
      setToast({
        msg: `${hits} match(es) on ${found.length} page(s).`,
        type: 'success',
      });
    } catch (e: any) {
      setToast({ msg: e?.message ?? 'Could not search this PDF.', type: 'error' });
    } finally {
      setSearching(false);
    }
  };

  const stepMatch = (direction: -1 | 1) => {
    if (matches.length === 0) {
      return;
    }
    const next = (activeMatch + direction + matches.length) % matches.length;
    setActiveMatch(next);
    goToPage(matches[next].page);
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <BackButton onPress={goBackOrExit} />
        <Text style={styles.fileName} numberOfLines={1}>
          {fileName}
        </Text>

        <View style={styles.headerActions}>
          {encrypted && password && (
            <TouchableOpacity
              onPress={handleRemovePassword}
              disabled={removing}
              style={[styles.headerBtn, styles.unlockBtn]}
              activeOpacity={0.7}
              accessibilityLabel="Remove password"
            >
              {removing ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.headerBtnText}>{'\u{1F513}'}</Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={toggleSearch}
            style={[styles.headerBtn, searchOpen && styles.headerBtnActive]}
            activeOpacity={0.7}
            accessibilityLabel={searchOpen ? 'Close search' : 'Search text'}
          >
            <Text style={styles.headerBtnText}>
              {searchOpen ? '\u2715' : '\u{1F50D}'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {encrypted && password && (
        <Text style={styles.unlockHint}>
          {'\u{1F512}  Protected file \u00B7 tap \u{1F513} above to save an unlocked copy'}
        </Text>
      )}

      {searchOpen && (
        <View style={styles.searchBar}>
          <View style={styles.searchRow}>
            <TextInput
              value={query}
              onChangeText={text => {
                setQuery(text);
                resetSearch();
              }}
              placeholder={'Search text in this PDF\u2026'}
              placeholderTextColor={Colors.textSubtle}
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={runSearch}
              editable={!searching}
            />
            <TouchableOpacity
              onPress={runSearch}
              style={[styles.searchBtn, !query.trim() && styles.btnDisabled]}
              disabled={searching || !query.trim()}
              activeOpacity={0.7}
            >
              {searching ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.searchBtnText}>Search</Text>
              )}
            </TouchableOpacity>
          </View>

          {matches.length > 0 && (
            <View style={styles.matchRow}>
              <Text style={styles.matchInfo}>
                Page {matches[activeMatch].page} {'\u00B7'} result {activeMatch + 1} of{' '}
                {matches.length}
              </Text>
              <View style={styles.matchNav}>
                <TouchableOpacity
                  onPress={() => stepMatch(-1)}
                  style={styles.matchBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.matchBtnText}>{'\u2039'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => stepMatch(1)}
                  style={styles.matchBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.matchBtnText}>{'\u203A'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {canRender ? (
        <Pdf
          ref={pdfRef}
          key={password ?? 'no-pass'}
          source={{ uri: viewerUri as string, cache: true }}
          password={password}
          minScale={MIN_SCALE}
          maxScale={MAX_SCALE}
          enableDoubleTapZoom={true}
          onScaleChanged={(s: number) => setScale(s)}
          onLoadComplete={pages => {
            setTotalPages(pages);
            setLoading(false);
          }}
          onPageChanged={page => setCurrentPage(page)}
          onError={(err: any) => {
            setLoading(false);
            const msg = String(err?.message ?? err).toLowerCase();
            if (msg.includes('password')) {
              setEncrypted(true);
              setPasswordError(password ? 'Incorrect password. Try again.' : null);
              setPassword(undefined);
              setAskPassword(true);
            } else {
              setToast({ msg: 'Failed to load PDF: ' + String(err), type: 'error' });
            }
          }}
          style={styles.pdf}
          horizontal={false}
        />
      ) : (
        <View style={styles.center}>
          {loading ? (
            <>
              <ActivityIndicator color={Colors.primary} size="large" />
              <Text style={styles.loadingText}>{'Loading PDF\u2026'}</Text>
            </>
          ) : (
            <Text style={styles.loadingText}>
              {encrypted
                ? 'This PDF is password protected.'
                : 'Preparing document\u2026'}
            </Text>
          )}
        </View>
      )}

      {/* Bottom bar */}
      {!loading && totalPages > 0 && (
        <View style={styles.bottomBar}>
          <View style={styles.pageRow}>
            <TouchableOpacity
              onPress={() => goToPage(currentPage - 1)}
              disabled={!canGoPrevious}
              style={[styles.pageBtn, !canGoPrevious && styles.btnDisabled]}
              activeOpacity={0.7}
            >
              <Text style={styles.pageBtnText}>{'\u2039  Prev'}</Text>
            </TouchableOpacity>

            <Text style={styles.pageInfo}>
              Page {currentPage} / {totalPages}
            </Text>

            <TouchableOpacity
              onPress={() => goToPage(currentPage + 1)}
              disabled={!canGoNext}
              style={[styles.pageBtn, !canGoNext && styles.btnDisabled]}
              activeOpacity={0.7}
            >
              <Text style={styles.pageBtnText}>{'Next  \u203A'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.zoomControls}>
            <TouchableOpacity onPress={zoomOut} style={styles.zoomBtn} activeOpacity={0.7}>
              <Text style={styles.zoomBtnText}>-</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={resetZoom} style={styles.zoomValue} activeOpacity={0.7}>
              <Text style={styles.zoomText}>{Math.round(scale * 100)}%</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={zoomIn} style={styles.zoomBtn} activeOpacity={0.7}>
              <Text style={styles.zoomBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <PasswordModal
        visible={askPassword}
        error={passwordError}
        onSubmit={handlePasswordSubmit}
        onCancel={() => {
          setAskPassword(false);
          goBackOrExit();
        }}
      />

      <SaveDialog
        visible={showSave}
        data={result}
        defaultName={getOutputFileName('unlocked')}
        onClose={() => setShowSave(false)}
      />

      <ErrorToast
        message={toast?.msg ?? ''}
        type={toast?.type ?? 'error'}
        visible={!!toast}
        onHide={() => setToast(null)}
      />

      <ProcessingOverlay
        visible={removing || searching}
        message={removing ? 'Removing password\u2026' : 'Searching the PDF\u2026'}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E0E26',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: Colors.glass,
    borderBottomWidth: 1,
    borderBottomColor: Colors.glassBorder,
  },
  fileName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 8,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  headerBtnActive: {
    borderColor: Colors.glassBorderFocus,
  },
  headerBtnText: {
    color: Colors.text,
    fontSize: 15,
  },
  unlockBtn: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  unlockHint: {
    color: Colors.textMuted,
    fontSize: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.glass,
    borderBottomWidth: 1,
    borderBottomColor: Colors.glassBorder,
  },
  searchBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: Colors.glass,
    borderBottomWidth: 1,
    borderBottomColor: Colors.glassBorder,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: Colors.text,
    fontSize: 14,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  searchBtn: {
    minWidth: 84,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  searchBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  matchInfo: {
    color: Colors.textMuted,
    fontSize: 13,
    flex: 1,
  },
  matchNav: {
    flexDirection: 'row',
    gap: 8,
  },
  matchBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  matchBtnText: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 22,
  },
  pdf: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F5F5F5',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  loadingText: {
    color: Colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  bottomBar: {
    backgroundColor: Colors.glass,
    borderTopWidth: 1,
    borderTopColor: Colors.glassBorder,
    paddingVertical: 10,
    paddingHorizontal: 20,
    gap: 10,
  },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  pageBtnText: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  pageInfo: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  zoomControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  zoomBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnText: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 22,
  },
  zoomValue: {
    paddingHorizontal: 8,
    minWidth: 50,
    alignItems: 'center',
  },
  zoomText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default ViewerScreen;
