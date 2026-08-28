import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { searchPDF } from '../../src/services/pdfSearchService';
import { base64ToUint8Array } from '../../src/services/fileService';

jest.mock('../../src/services/fileService', () => ({
  readFileAsBase64: jest.fn().mockResolvedValue(''),
  base64ToUint8Array: jest.fn(),
}));

const buildPDF = async (pages: string[]) => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (const text of pages) {
    const page = doc.addPage([595, 842]);
    page.drawText(text, { x: 50, y: 700, size: 14, font });
  }

  return doc.save();
};

const usePDF = async (pages: string[]) => {
  const bytes = await buildPDF(pages);
  (base64ToUint8Array as jest.Mock).mockReturnValue(bytes);
};

describe('searchPDF', () => {
  it('reports every page containing the query', async () => {
    await usePDF([
      'Invoice total is due',
      'Nothing relevant here',
      'Invoice copy for records',
    ]);

    const matches = await searchPDF('/tmp/doc.pdf', 'invoice');

    expect(matches).toEqual([
      { page: 1, count: 1 },
      { page: 3, count: 1 },
    ]);
  });

  it('counts repeated matches on a page', async () => {
    await usePDF(['total total total']);

    const matches = await searchPDF('/tmp/doc.pdf', 'total');

    expect(matches).toEqual([{ page: 1, count: 3 }]);
  });

  it('returns no matches when the text is absent', async () => {
    await usePDF(['Invoice total is due']);

    await expect(searchPDF('/tmp/doc.pdf', 'refund')).resolves.toEqual([]);
  });

  it('ignores case and surrounding whitespace in the query', async () => {
    await usePDF(['Quarterly Report']);

    const matches = await searchPDF('/tmp/doc.pdf', '  QUARTERLY  ');

    expect(matches).toEqual([{ page: 1, count: 1 }]);
  });

  it('rejects an empty query', async () => {
    await usePDF(['Anything']);

    await expect(searchPDF('/tmp/doc.pdf', '   ')).rejects.toThrow(
      'Enter text to search for.',
    );
  });

  it('rejects a missing file path', async () => {
    await usePDF(['Anything']);

    await expect(searchPDF('', 'invoice')).rejects.toThrow(
      'The PDF is not ready yet.',
    );
  });

  it('explains when a PDF has no readable text', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]);
    (base64ToUint8Array as jest.Mock).mockReturnValue(await doc.save());

    await expect(searchPDF('/tmp/scan.pdf', 'invoice')).rejects.toThrow(
      'No readable text in this PDF.',
    );
  });
});
