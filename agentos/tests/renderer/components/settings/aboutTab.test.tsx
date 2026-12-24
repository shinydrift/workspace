import React from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AboutTab } from '../../../../src/renderer/components/settings/AboutTab';
import { useUIStore } from '../../../../src/renderer/store/uiStore';

const checkForUpdates = vi.fn();

beforeEach(() => {
  checkForUpdates.mockReset();
  useUIStore.setState({ updateReady: null });
  Object.assign(window.electronAPI!, {
    app: { getInfo: vi.fn().mockResolvedValue({ version: '1.2.3' }), checkForUpdates },
  });
});
afterEach(cleanup);

const button = () => screen.getByRole('button', { name: 'Check for updates' }) as HTMLButtonElement;

test('checks on click, disabling the button until the result arrives', async () => {
  let finish: (result: string) => void = () => {};
  checkForUpdates.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  render(<AboutTab />);
  await screen.findByText('Version 1.2.3');
  expect(checkForUpdates).not.toHaveBeenCalled();

  await userEvent.click(button());
  expect(screen.getByRole('status').textContent).toContain('Checking');
  expect(button().disabled).toBe(true);

  finish('up-to-date');
  await screen.findByText("You're on the latest version.");
  expect(button().disabled).toBe(false);
});

test('shows a failure when the check rejects', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  checkForUpdates.mockRejectedValue(new Error('offline'));
  render(<AboutTab />);
  await userEvent.click(button());
  await screen.findByText(/Couldn't check for updates/);
});

test('switches from downloading to ready when the download finishes', async () => {
  checkForUpdates.mockResolvedValue('downloading');
  render(<AboutTab />);
  await userEvent.click(button());
  await screen.findByText(/Downloading/);
  useUIStore.setState({ updateReady: { releaseName: 'v1.2.4' } });
  await screen.findByText(/Restart AgentOS/);
});
