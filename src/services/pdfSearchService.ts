import {
  PDFDocument,
  PDFArray,
  PDFDict,
  PDFName,
  PDFRawStream,
  PDFStream,
  decodePDFRawStream,
} from '@cantoo/pdf-lib';
import { readFileAsBase64, base64ToUint8Array } from './fileService';

export interface PDFSearchMatch {
  page: number;
  count: number;
}

type UnicodeMap = Map<number, string>;

interface FontInfo {
  codeBytes: 1 | 2;
  toUnicode?: UnicodeMap;
}

const latin1 = (bytes: Uint8Array): string => {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
};

const streamToString = (stream: PDFStream): string => {
  if (stream instanceof PDFRawStream) {
    return latin1(decodePDFRawStream(stream).decode());
  }
  return latin1(stream.getContents());
};

/**
 * ToUnicode CMaps map raw character codes to the text they render, which is the
 * only reliable way to read text drawn with subset/embedded fonts.
 */
const parseToUnicode = (cmap: string): UnicodeMap => {
  const map: UnicodeMap = new Map();
  const hexToText = (hex: string) => {
    if (!hex) {
      return '';
    }
    const clean = hex.replace(/[^0-9A-Fa-f]/g, '');
    if (!clean) {
      return '';
    }
    // Most ToUnicode entries are UTF-16BE code units. Some PDFs emit byte-width
    // values (e.g. <41>), so decode those safely as single-byte chars.
    if (clean.length <= 2) {
      return String.fromCharCode(parseInt(clean, 16));
    }
    let text = '';
    for (let i = 0; i + 3 < clean.length; i += 4) {
      text += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
    }
    if (!text) {
      for (let i = 0; i < clean.length; i += 2) {
        text += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
      }
    }
    return text;
  };

  const charSections = cmap.match(/beginbfchar([\s\S]*?)endbfchar/g) ?? [];
  for (const section of charSections) {
    const pairs = section.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g) ?? [];
    for (const pair of pairs) {
      const [src, dst] = pair.match(/<([0-9A-Fa-f]+)>/g) ?? [];
      if (src && dst) {
        map.set(parseInt(src.slice(1, -1), 16), hexToText(dst.slice(1, -1)));
      }
    }
  }

  const rangeSections = cmap.match(/beginbfrange([\s\S]*?)endbfrange/g) ?? [];
  for (const section of rangeSections) {
    const ranges =
      section.match(
        /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g,
      ) ?? [];
    for (const range of ranges) {
      const parts = range.match(/<([0-9A-Fa-f]+)>/g) ?? [];
      if (parts.length !== 3) {
        continue;
      }
      const low = parseInt(parts[0].slice(1, -1), 16);
      const high = parseInt(parts[1].slice(1, -1), 16);
      const startHex = parts[2].slice(1, -1);
      const start = parseInt(startHex, 16);
      // Guard against malformed ranges that would otherwise spin for ages.
      if (high < low || high - low > 65535) {
        continue;
      }
      for (let code = low; code <= high; code++) {
        map.set(code, String.fromCharCode(start + (code - low)));
      }
    }
  }

  return map;
};

const readFonts = (resources: PDFDict | undefined): Map<string, FontInfo> => {
  const fonts = new Map<string, FontInfo>();
  const fontDict = resources?.lookupMaybe(PDFName.of('Font'), PDFDict);
  if (!fontDict) {
    return fonts;
  }

  for (const [name] of fontDict.entries()) {
    const font = fontDict.lookupMaybe(name, PDFDict);
    if (!font) {
      continue;
    }

    const subtype = font.lookupMaybe(PDFName.of('Subtype'), PDFName);
    const codeBytes = subtype?.asString() === '/Type0' ? 2 : 1;

    let toUnicode: UnicodeMap | undefined;
    const cmapStream = font.lookupMaybe(PDFName.of('ToUnicode'), PDFStream);
    if (cmapStream) {
      try {
        toUnicode = parseToUnicode(streamToString(cmapStream));
      } catch {
        toUnicode = undefined;
      }
    }

    fonts.set(name.asString(), { codeBytes, toUnicode });
  }

  return fonts;
};

const decodeLiteral = (raw: string): number[] => {
  const codes: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    if (char !== '\\') {
      codes.push(raw.charCodeAt(i));
      continue;
    }

    const next = raw[++i];
    if (next === undefined) {
      break;
    }
    const escapes: Record<string, number> = {
      n: 10,
      r: 13,
      t: 9,
      b: 8,
      f: 12,
    };
    if (next in escapes) {
      codes.push(escapes[next]);
    } else if (next >= '0' && next <= '7') {
      let octal = next;
      while (octal.length < 3 && raw[i + 1] >= '0' && raw[i + 1] <= '7') {
        octal += raw[++i];
      }
      codes.push(parseInt(octal, 8));
    } else {
      codes.push(next.charCodeAt(0));
    }
  }
  return codes;
};

const decodeHex = (raw: string): number[] => {
  const clean = raw.replace(/[^0-9A-Fa-f]/g, '');
  const codes: number[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    codes.push(parseInt(clean.slice(i, i + 2).padEnd(2, '0'), 16));
  }
  return codes;
};

const codesToText = (codes: number[], font?: FontInfo): string => {
  const width = font?.codeBytes ?? 1;
  let text = '';

  for (let i = 0; i < codes.length; i += width) {
    const code =
      width === 2 ? codes[i] * 256 + (codes[i + 1] ?? 0) : codes[i];

    const mapped = font?.toUnicode?.get(code);
    if (mapped !== undefined) {
      text += mapped;
    } else if (width === 1) {
      text += String.fromCharCode(code);
    } else {
      // Composite font without a usable ToUnicode map: the codes are glyph ids,
      // so emitting them would only produce noise.
      text += ' ';
    }
  }

  return text;
};

/**
 * Walks a page's content stream and rebuilds the text drawn by the text
 * operators (Tj, TJ, ' and ").
 */
const extractPageText = (content: string, fonts: Map<string, FontInfo>): string => {
  const tokens =
    content.match(
      /\/[^\s/<>[\]()]+\s+[\d.]+\s+Tf|\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|\[[^\]]*\]\s*TJ|T\*|Td|TD|ET/g,
    ) ?? [];

  let font: FontInfo | undefined;
  let text = '';

  for (const token of tokens) {
    if (token.endsWith('Tf')) {
      font = fonts.get(token.slice(0, token.indexOf(' ')));
    } else if (token.startsWith('[')) {
      const parts =
        token.match(/\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>/g) ?? [];
      for (const part of parts) {
        const codes = part.startsWith('(')
          ? decodeLiteral(part.slice(1, -1))
          : decodeHex(part.slice(1, -1));
        text += codesToText(codes, font);
      }
    } else if (token.startsWith('(')) {
      text += codesToText(decodeLiteral(token.slice(1, -1)), font);
    } else if (token.startsWith('<')) {
      text += codesToText(decodeHex(token.slice(1, -1)), font);
    } else {
      // Line/section breaks: keep words on separate lines apart.
      text += ' ';
    }
  }

  return text;
};

const countOccurrences = (haystack: string, needle: string): number => {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index >= 0) {
    count++;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
};

const normalizeForSearch = (value: string): string =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Searches the text of every page and returns the pages that contain the query.
 * Text is read from the PDF content streams, so scanned/image-only PDFs return
 * no results.
 */
export const searchPDF = async (
  filePath: string,
  query: string,
  password?: string,
): Promise<PDFSearchMatch[]> => {
  const needle = normalizeForSearch(query);
  if (!needle) {
    throw new Error('Enter text to search for.');
  }
  if (!filePath) {
    throw new Error('The PDF is not ready yet.');
  }

  const bytes = base64ToUint8Array(await readFileAsBase64(filePath));
  const options = password ? { password } : { ignoreEncryption: true };
  const pdfDoc = await PDFDocument.load(bytes, options);

  const matches: PDFSearchMatch[] = [];
  let readableText = false;

  pdfDoc.getPages().forEach((page, index) => {
    const contents = page.node.Contents();
    if (!contents) {
      return;
    }

    const streams =
      contents instanceof PDFArray
        ? contents.asArray().map(ref => pdfDoc.context.lookup(ref, PDFStream))
        : [contents];

    let content = '';
    for (const stream of streams) {
      try {
        content += `${streamToString(stream)}\n`;
      } catch {
        // Skip streams using a filter we cannot decode.
      }
    }

    const text = normalizeForSearch(extractPageText(content, readFonts(page.node.Resources())));

    if (text.trim().length > 0) {
      readableText = true;
    }

    const count = countOccurrences(text, needle);
    if (count > 0) {
      matches.push({ page: index + 1, count });
    }
  });

  if (!matches.length && !readableText) {
    throw new Error(
      'No readable text in this PDF. Scanned documents cannot be searched.',
    );
  }

  return matches;
};
