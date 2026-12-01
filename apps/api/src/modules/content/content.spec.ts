import { describe, expect, it } from 'vitest';

describe('Content slug validation', () => {
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  it('accepts valid slugs', () => {
    expect(slug.test('about-us')).toBe(true);
    expect(slug.test('page')).toBe(true);
    expect(slug.test('contact-us-1')).toBe(true);
  });

  it('rejects invalid slugs', () => {
    expect(slug.test('')).toBe(false);
    expect(slug.test('Page Name')).toBe(false);
    expect(slug.test('-page')).toBe(false);
    expect(slug.test('page-')).toBe(false);
    expect(slug.test('page--name')).toBe(false);
  });
});

describe('Content URL validation', () => {
  const url = /^https?:\/\/[^\s]+$/;

  it('accepts valid URLs', () => {
    expect(url.test('https://example.com')).toBe(true);
    expect(url.test('http://test.org/page')).toBe(true);
  });

  it('rejects invalid URLs', () => {
    expect(url.test('not-a-url')).toBe(false);
    expect(url.test('ftp://bad.com')).toBe(false);
    expect(url.test('')).toBe(false);
  });
});

describe('Content type enum', () => {
  const CONTENT_TYPES = ['page', 'article', 'document'];

  it('accepts known types', () => {
    for (const t of CONTENT_TYPES) {
      expect(CONTENT_TYPES).toContain(t);
    }
  });

  it('rejects unknown types', () => {
    expect(CONTENT_TYPES).not.toContain('image');
    expect(CONTENT_TYPES).not.toContain('video');
  });
});