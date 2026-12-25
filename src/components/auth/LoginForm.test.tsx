// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/(site)/(auth)/actions', () => ({ loginAction: vi.fn() }));

const { LoginForm } = await import('./LoginForm');

describe('LoginForm', () => {
  it('links to signup, and to the superadmin login only when the server says so', () => {
    const { unmount } = render(<LoginForm returnTo="/account" />);
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/signup',
    );
    expect(screen.queryByRole('link', { name: 'Superadmin login' })).toBeNull();
    unmount();

    render(<LoginForm returnTo="/account" showStaffLink />);
    expect(screen.getByRole('link', { name: 'Superadmin login' }).getAttribute('href')).toBe(
      '/admin/login',
    );
  });
});
