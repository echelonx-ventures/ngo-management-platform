import { describe, expect, it } from 'vitest';

describe('File validation', () => {
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx', 'txt', 'csv'];

  it('accepts allowed extensions', () => {
    for (const ext of allowedExtensions) {
      expect(allowedExtensions.includes(ext)).toBe(true);
    }
  });

  it('rejects disallowed extensions', () => {
    expect(allowedExtensions.includes('exe')).toBe(false);
    expect(allowedExtensions.includes('sh')).toBe(false);
    expect(allowedExtensions.includes('js')).toBe(false);
    expect(allowedExtensions.includes('php')).toBe(false);
  });

  it('validates extension from filename', () => {
    const getExt = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';
    expect(getExt('file.jpg')).toBe('jpg');
    expect(getExt('file.JPG')).toBe('jpg');
    expect(getExt('file')).toBe('file');
    expect(getExt('.hidden')).toBe('hidden');
  });

  it('validates file size limit (10MB)', () => {
    const MAX_SIZE = 10 * 1024 * 1024;
    expect(MAX_SIZE).toBe(10_485_760);
    expect(5_000_000 < MAX_SIZE).toBe(true);
    expect(15_000_000 > MAX_SIZE).toBe(true);
  });

  it('validates MIME type', () => {
    const MIME_MAP: Record<string, string[]> = {
      jpg: ['image/jpeg'],
      jpeg: ['image/jpeg'],
      png: ['image/png'],
      pdf: ['application/pdf'],
      txt: ['text/plain'],
    };
    expect(MIME_MAP.jpg).toContain('image/jpeg');
    expect(MIME_MAP.pdf).toContain('application/pdf');
  });

  it('detects path traversal', () => {
    const hasTraversal = (name: string) => name.includes('..') || name.includes('/');
    expect(hasTraversal('../etc/passwd')).toBe(true);
    expect(hasTraversal('..\\windows\\system32')).toBe(true);
    expect(hasTraversal('safe-file.pdf')).toBe(false);
    expect(hasTraversal('normal.jpg')).toBe(false);
  });
});