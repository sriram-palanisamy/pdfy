import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import Pdf from 'react-native-pdf';
import { RootStackParamList } from '../types';
import { Colors } from '../theme/colors';
import { resolveFilePath, getOutputFileName } from '../services/fileService';
import { isPDFEncrypted, unlockPDF } from '../services/pdfService';
import PasswordModal from '../components/PasswordModal';
import SaveDialog from '../components/SaveDialog';
import ErrorToast from '../components/ErrorToast';

type Route = RouteProp<RootStackParamList, 'Viewer'>;

const ZOOM_STEP = 0.25;
const MIN_SCALE = 0.5;
const MAX_SCALE = 4.0;

const ViewerScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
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

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>{'\u2190'}</Text>
        </TouchableOpacity>
        <Text style={styles.fileName} numberOfLines={1}>
          {fileName}
        </Text>
      </View>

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
      {!loading && (totalPages > 0 || (encrypted && password)) && (
        <View style={styles.bottomBar}>
          {totalPages > 0 && (
            <Text style={styles.pageInfo}>
              Page {currentPage} / {totalPages}
            </Text>
          )}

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

          {encrypted && password && (
            <TouchableOpacity
              style={styles.removeBtn}
              onPress={handleRemovePassword}
              disabled={removing}
            >
              {removing ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.removeText}>{'\u{1F513}  Remove password'}</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}

      <PasswordModal
        visible={askPassword}
        error={passwordError}
        onSubmit={handlePasswordSubmit}
        onCancel={() => {
          setAskPassword(false);
          navigation.goBack();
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
  backBtn: {
    marginRight: 12,
    padding: 4,
  },
  backText: {
    color: Colors.text,
    fontSize: 22,
  },
  fileName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageInfo: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  removeBtn: {
    backgroundColor: Colors.success,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  removeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  zoomControls: {
    flexDirection: 'row',
    alignItems: 'center',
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
