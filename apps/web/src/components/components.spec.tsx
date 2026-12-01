import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock session hooks
vi.mock('@/session', () => ({
  useApi: vi.fn(() => ({ data: null, error: null, loading: false })),
  useAction: vi.fn(() => ({ run: vi.fn(), loading: false, error: null })),
  api: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}));

// Mock @vashundhara-foundation/ui components
vi.mock('@vashundhara-foundation/ui', () => ({
  Field: ({ label, hint, error, children }: any) => (
    <div>
      <label>{label}</label>
      {children({})}
      {hint && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </div>
  ),
  useAction: vi.fn(() => ({ run: vi.fn(), loading: false, error: null, done: null })),
  api: vi.fn(),
  post: vi.fn(),
  Loading: () => <div>Loading...</div>,
  Notice: ({ kind, children }: any) => <div className={`notice ${kind}`}>{children}</div>,
  Feedback: ({ action }: any) => action?.error ? <div className="error">{action.error.message}</div> : null,
  ApiError: class ApiError extends Error { constructor(public code: string, message: string) { super(message); } },
}));

import {
  Progress, CampaignCard, EventCard, Page, Narrow,
} from './cards';

import { LoginForm, RegisterForm, ForgotForm, ResetForm } from './auth-forms';

describe('Cards components', () => {
  describe('Progress', () => {
    it('renders with progress bar and labels', () => {
      render(<Progress raised={4500} goal={10000} count={5} />);
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '45');
      expect(screen.getByText(/campaign\.raised/)).toBeInTheDocument();
      expect(screen.getByText(/campaign\.goal/)).toBeInTheDocument();
      expect(screen.getByText(/campaign\.donations/)).toBeInTheDocument();
    });

    it('renders without goal', () => {
      render(<Progress raised={7500} goal={0} count={3} />);
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      expect(screen.getByText(/campaign\.raised/)).toBeInTheDocument();
      expect(screen.queryByText(/campaign\.goal/)).not.toBeInTheDocument();
    });

    it('handles zero value', () => {
      render(<Progress raised={0} goal={10000} count={0} />);
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
      expect(screen.getByText(/campaign\.raised/)).toBeInTheDocument();
    });

    it('caps at 100%', () => {
      render(<Progress raised={15000} goal={10000} count={10} />);
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
      expect(screen.getByText(/campaign\.raised/)).toBeInTheDocument();
    });
  });

  describe('CampaignCard', () => {
    it('renders with title and raised amount', () => {
      render(
        <CampaignCard
          c={{
            id: '1',
            slug: 'test-campaign',
            title: 'Test Campaign',
            summary: null,
            coverFileId: null,
            goalMinor: 100000,
            raisedMinor: 50000,
            donations: 10,
            status: 'active',
          }}
        />
      );
      expect(screen.getByText('Test Campaign')).toBeInTheDocument();
    });

    it('shows goal amount', () => {
      render(
        <CampaignCard
          c={{
            id: '2',
            slug: 'campaign',
            title: 'Campaign',
            summary: null,
            coverFileId: null,
            goalMinor: 5000000,
            raisedMinor: 2500000,
            donations: 5,
            status: 'active',
          }}
        />
      );
      expect(screen.getByText(/50,000/)).toBeInTheDocument();
    });
  });

  describe('EventCard', () => {
    it('renders with title and date', () => {
      render(
        <EventCard
          e={{
            id: '1',
            slug: 'test-event',
            title: 'Test Event',
            summary: null,
            venue: null,
            startsAt: '2026-12-15T10:00:00Z',
            capacity: 100,
          }}
        />
      );
      expect(screen.getByText('Test Event')).toBeInTheDocument();
    });
  });

  describe('Page', () => {
    it('renders children', () => {
      render(<Page title="Test Page"><span data-testid="child">Hello</span></Page>);
      expect(screen.getByTestId('child')).toBeInTheDocument();
    });
  });

  describe('Narrow', () => {
    it('renders children in narrow layout', () => {
      render(<Narrow title="Narrow Page"><span data-testid="narrow-child">Narrow</span></Narrow>);
      expect(screen.getByTestId('narrow-child')).toBeInTheDocument();
    });
  });
});

describe('Auth form components', () => {
  describe('LoginForm', () => {
    it('renders login and registration links', () => {
      render(<LoginForm />);
      expect(screen.getByText('auth.login')).toBeInTheDocument();
      expect(screen.getByText('auth.register')).toBeInTheDocument();
    });
  });

  describe('RegisterForm', () => {
    it('renders registration form fields', () => {
      render(<RegisterForm />);
      expect(screen.getByText('auth.register')).toBeInTheDocument();
    });
  });

  describe('ForgotForm', () => {
    it('renders forgot password form', () => {
      render(<ForgotForm />);
      expect(screen.getByText('auth.sendLink')).toBeInTheDocument();
    });
  });

  describe('ResetForm', () => {
    it('renders reset password form', () => {
      render(<ResetForm />);
      expect(screen.getByText('auth.newPassword')).toBeInTheDocument();
    });
  });
});