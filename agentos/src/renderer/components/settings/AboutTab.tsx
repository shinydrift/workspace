import React, { useState } from 'react';
import { ArrowClockwise, GithubLogo } from '@phosphor-icons/react';
import { useAppVersion } from '../../hooks/useAppVersion';
import { useUIStore } from '../../store/uiStore';
import { Button } from '../ui/button';
import type { UpdateCheckResult } from '../../../shared/types';

const CHECK_MESSAGES: Record<UpdateCheckResult | 'checking' | 'failed', string> = {
  checking: 'Checking for updates…',
  'up-to-date': "You're on the latest version.",
  downloading: 'Update found. Downloading in the background…',
  ready: 'Update downloaded. Restart AgentOS to apply it.',
  unsupported: "Updates aren't available in this build.",
  failed: "Couldn't check for updates. Try again later.",
};

export function AboutTab() {
  const version = useAppVersion();
  const updateReady = useUIStore((s) => s.updateReady);
  const [checkState, setCheckState] = useState<keyof typeof CHECK_MESSAGES | null>(null);
  const status = updateReady ? 'ready' : checkState;

  const checkForUpdates = async () => {
    if (!window.electronAPI) return;
    setCheckState('checking');
    try {
      setCheckState(await window.electronAPI.app.checkForUpdates());
    } catch (err) {
      console.warn('Failed to check for updates', err);
      setCheckState('failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium mb-1">AgentOS</p>
        <div className="flex items-center gap-1">
          <p className="text-xs text-muted-foreground">Version {version ?? '…'}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={checkForUpdates}
            disabled={status === 'checking'}
            title="Check for updates"
            aria-label="Check for updates"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
          >
            <ArrowClockwise size={14} className={status === 'checking' ? 'animate-spin' : ''} />
          </Button>
        </div>
        <p role="status" className="text-xs text-muted-foreground">
          {status && CHECK_MESSAGES[status]}
        </p>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Repository</p>
        <button
          type="button"
          onClick={() => window.electronAPI?.shell.openExternal('https://github.com/shinydrift/workspace')}
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <GithubLogo size={14} />
          <span>shinydrift/workspace</span>
        </button>
      </div>

      <div>
        <p className="text-sm font-medium mb-1">Author</p>
        <p className="text-xs text-muted-foreground">pradeepgodara</p>
      </div>
    </div>
  );
}
