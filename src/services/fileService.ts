import RNFS from 'react-native-fs';
import { Platform } from 'react-native';
import { keepLocalCopy } from '@react-native-documents/picker';

// Provided at runtime by React Native's Hermes engine.
declare const btoa: (data: string) => string;
declare const atob: (data: string) => string;

/**
 * Turn a picker URI (content:// or file://) into a real filesystem path that
 * pdf-lib / RNFS can read. content:// URIs are copied into the cache first.
 */
export const resolveFilePath = async (uri: string): Promise<string> => {
  if (!uri) {
    throw new Error('Invalid file URI');
  }
  if (Platform.OS === 'android') {
    if (uri.startsWith('content://')) {
      try {
        const [copyResult] = await keepLocalCopy({
          files: [{ uri, fileName: `pdfy_${Date.now()}.pdf` }],
          destination: 'cachesDirectory',
        });
        if (!copyResult || copyResult.status === 'error') {
          throw new Error(copyResult?.copyError ?? 'Could not access file');
        }
        if (!copyResult.localUri) {
          throw new Error('Could not access file');
        }
        return copyResult.localUri.replace(/^file:\/\//, '');
      } catch (error) {
        throw new Error(`Could not access file: ${error}`);
      }
    }
    if (uri.startsWith('file://')) {
      return decodeURIComponent(uri.replace('file://', ''));
    }
    return decodeURIComponent(uri);
  }
  return decodeURIComponent(uri.replace('file://', ''));
};

export const saveToDownloads = async (
  fileName: string,
  bytes: Uint8Array,
): Promise<string> => {
  const base64 = uint8ArrayToBase64(bytes);
  const dlPath = `${RNFS.DownloadDirectoryPath}/${fileName}`;
  await RNFS.writeFile(dlPath, base64, 'base64');
  return dlPath;
};

export const saveToCache = async (
  fileName: string,
  bytes: Uint8Array,
): Promise<string> => {
  const base64 = uint8ArrayToBase64(bytes);
  const cachePath = `${RNFS.CachesDirectoryPath}/${fileName}`;
  await RNFS.writeFile(cachePath, base64, 'base64');
  return cachePath;
};

export const readFileAsBase64 = async (filePath: string): Promise<string> => {
  if (!filePath) {
    throw new Error('Invalid file path');
  }
  const cleanPath = decodeURIComponent(filePath.replace('file://', ''));
  return RNFS.readFile(cleanPath, 'base64');
};

export const uint8ArrayToBase64 = (arr: Uint8Array): string => {
  let binary = '';
  const len = arr.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
};

export const base64ToUint8Array = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

export const formatFileSize = (bytes?: number): string => {
  if (bytes === undefined) {
    return '';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const getOutputFileName = (prefix: string): string => {
  return `${prefix}_${Date.now()}.pdf`;
};
