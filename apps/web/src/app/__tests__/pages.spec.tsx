import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * This test verifies that all page files exist in the web app.
 * We check file existence instead of importing to avoid issues with
 * Next.js-specific code and client-side dependencies.
 */

const APP_DIR = path.resolve(__dirname, '../');

function pageExists(relativePath: string): boolean {
  const fullPath = path.join(APP_DIR, relativePath);
  return fs.existsSync(fullPath) || fs.existsSync(fullPath + '.tsx') || fs.existsSync(fullPath + '.ts') || fs.existsSync(fullPath.replace('.tsx', '.ts'));
}

describe('Public pages exist', () => {
  const pages = [
    '[locale]/page',
    '[locale]/login/page',
    '[locale]/register/page',
    '[locale]/donate/page',
    '[locale]/campaigns/page',
    '[locale]/campaigns/[slug]/page',
    '[locale]/events/page',
    '[locale]/events/[slug]/page',
    '[locale]/courses/page',
    '[locale]/volunteer/page',
    '[locale]/library/page',
    '[locale]/contact/page',
    '[locale]/newsletter/page',
    '[locale]/forgot-password/page',
    '[locale]/reset-password/page',
    '[locale]/verify-email/page',
    '[locale]/verify/[code]/page',
    '[locale]/register-ngo/page',
    '[locale]/field/page',
    '[locale]/blog/page',
    '[locale]/blog/[slug]/page',
    '[locale]/invite/page',
    '[locale]/[slug]/page',
  ];

  for (const page of pages) {
    it(`${page} exists`, () => {
      expect(pageExists(page)).toBe(true);
    });
  }
});

describe('Account pages exist', () => {
  const pages = [
    '[locale]/account/page',
    '[locale]/account/profile/page',
    '[locale]/account/security/page',
    '[locale]/account/privacy/page',
    '[locale]/account/support/page',
    '[locale]/account/volunteering/page',
    '[locale]/account/learning/page',
    '[locale]/account/learning/[id]/page',
    '[locale]/account/notifications/page',
    '[locale]/account/csr/page',
    '[locale]/account/giving/page',
  ];

  for (const page of pages) {
    it(`${page} exists`, () => {
      expect(pageExists(page)).toBe(true);
    });
  }
});

describe('Staff pages exist', () => {
  const pages = [
    '[locale]/staff/page',
    '[locale]/staff/[...path]/page',
  ];

  for (const page of pages) {
    it(`${page} exists`, () => {
      expect(pageExists(page)).toBe(true);
    });
  }
});