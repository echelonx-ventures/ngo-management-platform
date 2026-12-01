import { describe, expect, it } from 'vitest';
import { render, toHtml, TEMPLATES } from './templates';

describe('notification templates', () => {
  it('has all required template keys', () => {
    const keys = Object.keys(TEMPLATES);
    expect(keys).toContain('auth.verify');
    expect(keys).toContain('auth.reset');
    expect(keys).toContain('donation.thanks');
    expect(keys).toContain('member.invite');
    expect(keys).toContain('newsletter.confirm');
    expect(keys).toContain('contact.received');
    expect(keys).toContain('report.ready');
  });

  describe('render', () => {
    it('replaces simple variables', () => {
      expect(render('Hello {{name}}!', { name: 'Alice' })).toBe('Hello Alice!');
    });

    it('replaces multiple variables', () => {
      expect(render('{{a}} and {{b}}', { a: 'one', b: 'two' })).toBe('one and two');
    });

    it('leaves unknown variables empty', () => {
      expect(render('Hi {{name}}', { foo: 'bar' })).toBe('Hi ');
    });

    it('renders template variables from TEMPLATES', () => {
      const tmpl = TEMPLATES['donation.thanks'];
      const rendered = render(tmpl.body, {
        org: 'Test NGO',
        name: 'Alice',
        amount: '₹100',
        receipt: 'R-123',
        link: 'https://example.com/receipt',
      });
      expect(rendered).toContain('Alice');
      expect(rendered).not.toContain('{{');
    });
  });

  describe('toHtml', () => {
    it('wraps text in a basic HTML document', () => {
      const html = toHtml('hello');
      expect(html).toContain('<!doctype html>');
      expect(html).toContain('hello');
    });

    it('escapes HTML entities to prevent XSS', () => {
      const html = toHtml('a & b < c > d "e"');
      expect(html).toContain('&amp;');
      expect(html).toContain('&lt;');
      expect(html).toContain('&gt;');
      expect(html).toContain('&quot;');
    });

    it('converts URLs to links', () => {
      const html = toHtml('visit https://example.com please');
      expect(html).toContain('href="https://example.com"');
    });

    it('converts newlines to <br>', () => {
      expect(toHtml('line1\nline2')).toContain('line1<br>line2');
    });
  });
});