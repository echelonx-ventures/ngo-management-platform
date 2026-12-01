import React from 'react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Make React available globally for JSX transform
globalThis.React = React;

// Mock next-intl/navigation
vi.mock('next-intl/navigation', () => ({
  createNavigation: (config: any) => ({
    Link: ({ children, href, ...props }: any) => React.createElement('a', { href, ...props }, children),
    usePathname: () => '/',
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
    redirect: vi.fn(),
  }),
}));

// Mock next-intl/routing
vi.mock('next-intl/routing', () => ({
  defineRouting: (config: any) => config,
}));

// Mock next-intl - useTranslations with namespace support
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const fullKey = namespace ? `${namespace}.${key}` : key;
    if (values) return `${fullKey} ${JSON.stringify(values)}`;
    return fullKey;
  },
  useLocale: () => 'en',
}));

// Mock @vashundhara-foundation/i18n
vi.mock('@vashundhara-foundation/i18n', () => ({
  LOCALES: ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'or', 'pa', 'as', 'ur'] as const,
  DEFAULT_LOCALE: 'en',
  LOCALE_NAMES: {
    en: { english: 'English', native: 'English' },
    hi: { english: 'Hindi', native: 'हिन्दी' },
    bn: { english: 'Bengali', native: 'বাংলা' },
    ta: { english: 'Tamil', native: 'தமிழ்' },
    te: { english: 'Telugu', native: 'తెలుగు' },
    mr: { english: 'Marathi', native: 'मराठी' },
    gu: { english: 'Gujarati', native: 'ગુજરાતી' },
    kn: { english: 'Kannada', native: 'ಕನ್ನಡ' },
    ml: { english: 'Malayalam', native: 'മലയാളം' },
    or: { english: 'Odia', native: 'ଓଡ଼ିଆ' },
    pa: { english: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
    as: { english: 'Assamese', native: 'অসমীয়া' },
    ur: { english: 'Urdu', native: 'اردو' }
  },
  isLocale: (v: string) => ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'or', 'pa', 'as', 'ur'].includes(v),
  direction: (l: string) => (l === 'ur' ? 'rtl' : 'ltr'),
  withFallback: (base: any, over: any) => ({ ...base, ...over }),
}));

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));