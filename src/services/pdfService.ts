import { degrees, PDFDocument } from '@cantoo/pdf-lib';
import { readFileAsBase64, base64ToUint8Array } from './fileService';

const loadDoc = async (bytes: Uint8Array, password?: string) => {
  // @cantoo/pdf-lib supports decrypting user-password protected PDFs via the
  // `password` load option. Without a password an encrypted file must fail to
  // load: `ignoreEncryption` would let it through and copy page streams that
  // are still encrypted, producing unreadable output.
  return PDFDocument.load(bytes, password ? { password } : undefined);
};

// A PDF is encrypted but no/blank password was supplied.
const isEncryptedError = (error: any): boolean => {
  const msg = String(error?.message ?? '').toLowerCase();
  return msg.includes('is encrypted');
};

// The supplied password was rejected by the decryptor.
const isWrongPasswordError = (error: any): boolean => {
  const msg = String(error?.message ?? '').toLowerCase();
  return (
    msg.includes('password incorrect') ||
    msg.includes('incorrect password') ||
    msg.includes('invalid password') ||
    msg.includes('wrong password')
  );
};

/**
 * Returns true if the PDF is password protected / encrypted.
 */
export const isPDFEncrypted = async (filePath: string): Promise<boolean> => {
  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    await PDFDocument.load(bytes); // default: does NOT ignore encryption
    return false;
  } catch (error: any) {
    if (isEncryptedError(error)) {
      return true;
    }
    throw error;
  }
};

export const getPDFPageCount = async (
  filePath: string,
  password?: string,
): Promise<number> => {
  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    const pdfDoc = await loadDoc(bytes, password);
    return pdfDoc.getPageCount();
  } catch (error: any) {
    if (isWrongPasswordError(error)) {
      throw new Error('Incorrect password. Please try again.');
    }
    if (isEncryptedError(error)) {
      throw new Error('PDF is password protected. Please unlock it first.');
    }
    throw error;
  }
};

/**
 * Remove the password from an encrypted PDF and return the decrypted bytes.
 */
export const unlockPDF = async (
  filePath: string,
  password: string,
): Promise<Uint8Array> => {
  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    let encrypted = false;
    try {
      await PDFDocument.load(bytes);
    } catch (probe: any) {
      if (isEncryptedError(probe)) {
        encrypted = true;
      } else {
        throw probe;
      }
    }
    if (!encrypted) {
      throw new Error('This PDF is not password protected.');
    }

    const srcDoc = await loadDoc(bytes, password);
    // Simply re-saving the decrypted document leaves the original /Encrypt
    // dictionary behind, so the output is still treated as protected. Copying
    // the pages into a fresh document produces a genuinely unencrypted PDF.
    const cleanDoc = await PDFDocument.create();
    const copied = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    copied.forEach(p => cleanDoc.addPage(p));
    return cleanDoc.save();
  } catch (error: any) {
    if (isWrongPasswordError(error)) {
      throw new Error('Incorrect password. Please try again.');
    }
    if (isEncryptedError(error)) {
      // Encrypted, password was accepted for open but couldn't be stripped
      // (e.g. owner-only permissions or an unsupported encryption handler).
      throw new Error(
        'This PDF uses an encryption type that cannot be removed automatically.',
      );
    }
    throw new Error(`Failed to unlock PDF: ${error?.message}`);
  }
};

export const mergePDFs = async (
  filePaths: string[],
  passwords?: string[],
): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();
  for (let i = 0; i < filePaths.length; i++) {
    const bytes = base64ToUint8Array(await readFileAsBase64(filePaths[i]));
    try {
      const pdfDoc = await loadDoc(bytes, passwords?.[i]);
      const copied = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      copied.forEach(p => mergedPdf.addPage(p));
    } catch (error: any) {
      if (isWrongPasswordError(error)) {
        throw new Error(`Incorrect password for file ${i + 1}.`);
      }
      if (isEncryptedError(error)) {
        throw new Error(`File ${i + 1} is password protected. Unlock it first.`);
      }
      throw error;
    }
  }
  return mergedPdf.save();
};

export const splitPDF = async (
  filePath: string,
  fromPage: number,
  toPage: number,
  password?: string,
): Promise<Uint8Array> => {
  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    const pdfDoc = await loadDoc(bytes, password);
    const total = pdfDoc.getPageCount();
    const start = Math.max(0, fromPage - 1);
    const end = Math.min(total - 1, toPage - 1);
    const indices = Array.from({ length: end - start + 1 }, (_, i) => start + i);

    const newPdf = await PDFDocument.create();
    const copied = await newPdf.copyPages(pdfDoc, indices);
    copied.forEach(p => newPdf.addPage(p));
    return newPdf.save();
  } catch (error: any) {
    if (isWrongPasswordError(error)) {
      throw new Error('Incorrect password. Please try again.');
    }
    if (isEncryptedError(error)) {
      throw new Error('PDF is password protected. Please unlock it first.');
    }
    throw error;
  }
};

export interface PDFPermissions {
  printing: boolean;
  copying: boolean;
  modifying: boolean;
}

export const protectPDF = async (
  filePath: string,
  userPassword: string,
  ownerPassword: string,
  permissions: PDFPermissions,
): Promise<Uint8Array> => {
  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    const pdfDoc = await PDFDocument.load(bytes);
    pdfDoc.encrypt({ userPassword, ownerPassword, permissions });
    return pdfDoc.save();
  } catch (error: any) {
    if (isEncryptedError(error)) {
      throw new Error('This PDF is already password protected. Unlock it first.');
    }
    throw new Error(`Failed to protect PDF: ${error?.message}`);
  }
};

export const imagesToPDF = async (
  images: { filePath: string; type?: string; name: string }[],
): Promise<Uint8Array> => {
  const pdfDoc = await PDFDocument.create();
  for (const image of images) {
    const bytes = base64ToUint8Array(await readFileAsBase64(image.filePath));
    const kind = `${image.type ?? ''} ${image.name}`.toLowerCase();
    const embedded = kind.includes('png')
      ? await pdfDoc.embedPng(bytes)
      : await pdfDoc.embedJpg(bytes);
    const maxWidth = 595;
    const maxHeight = 842;
    const scale = Math.min(maxWidth / embedded.width, maxHeight / embedded.height, 1);
    const width = embedded.width * scale;
    const height = embedded.height * scale;
    const page = pdfDoc.addPage([maxWidth, maxHeight]);
    page.drawImage(embedded, {
      x: (maxWidth - width) / 2,
      y: (maxHeight - height) / 2,
      width,
      height,
    });
  }
  return pdfDoc.save();
};

export interface PDFPageEdit {
  sourcePage: number;
  rotation: 0 | 90 | 180 | 270;
  deleted: boolean;
}

export const transformPDF = async (
  filePath: string,
  pageEdits: PDFPageEdit[],
): Promise<Uint8Array> => {
  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    const srcDoc = await PDFDocument.load(bytes);
    const activeEdits = pageEdits.filter(edit => !edit.deleted);
    if (!activeEdits.length) {
      throw new Error('A PDF must contain at least one page.');
    }
    const indices = activeEdits.map(edit => edit.sourcePage - 1);
    if (indices.some(index => index < 0 || index >= srcDoc.getPageCount())) {
      throw new Error('Page selection contains an invalid page number.');
    }
    const output = await PDFDocument.create();
    const copied = await output.copyPages(srcDoc, indices);
    copied.forEach((page, index) => {
      const rotation = (page.getRotation().angle + activeEdits[index].rotation) % 360;
      page.setRotation(degrees(rotation));
      output.addPage(page);
    });
    return output.save({ useObjectStreams: true });
  } catch (error: any) {
    if (isEncryptedError(error)) {
      throw new Error('PDF is password protected. Please unlock it first.');
    }
    throw error;
  }
};

export const organizePDF = async (
  filePath: string,
  pageOrder: number[],
): Promise<Uint8Array> =>
  transformPDF(
    filePath,
    pageOrder.map(sourcePage => ({ sourcePage, rotation: 0, deleted: false })),
  );

export interface PDFOptimizationResult {
  bytes: Uint8Array;
  originalBytes: number;
  optimizedBytes: number;
  reductionBytes: number;
  reductionPercent: number;
  usedOriginal: boolean;
}

export const optimizePDF = async (
  filePath: string,
): Promise<PDFOptimizationResult> => {
  const original = base64ToUint8Array(await readFileAsBase64(filePath));
  try {
    const pdfDoc = await PDFDocument.load(original);
    const optimized = await pdfDoc.save({ useObjectStreams: true });
    const useOptimized = optimized.byteLength < original.byteLength;
    const bytes = useOptimized ? optimized : original;
    const reductionBytes = original.byteLength - bytes.byteLength;
    return {
      bytes,
      originalBytes: original.byteLength,
      optimizedBytes: bytes.byteLength,
      reductionBytes,
      reductionPercent: original.byteLength
        ? (reductionBytes / original.byteLength) * 100
        : 0,
      usedOriginal: !useOptimized,
    };
  } catch (error: any) {
    if (isEncryptedError(error)) {
      throw new Error('PDF is password protected. Please unlock it first.');
    }
    throw new Error(`Failed to optimize PDF: ${error?.message}`);
  }
};
