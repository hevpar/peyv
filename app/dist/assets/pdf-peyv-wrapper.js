import * as pdf from './pdf-BQ3kXcPF.js?peyv-original';

export * from './pdf-BQ3kXcPF.js?peyv-original';

export function getDocument(source) {
  if (source?.data instanceof Uint8Array) {
    return pdf.getDocument({ ...source, data: source.data.slice() });
  }
  if (source?.data instanceof ArrayBuffer) {
    return pdf.getDocument({ ...source, data: source.data.slice(0) });
  }
  return pdf.getDocument(source);
}
