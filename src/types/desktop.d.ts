export interface AppUpdateState {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'downloading'
    | 'downloaded'
    | 'up-to-date'
    | 'error'
    | 'unavailable';
  currentVersion: string;
  latestVersion: string | null;
  percent: number;
  message: string;
  releaseNotesUrl: string;
}

export interface KuroShelfDesktopBridge {
  isDesktopApp?: boolean;
  platform?: string;
  getUpdateState?: () => Promise<AppUpdateState>;
  checkForUpdates?: () => Promise<AppUpdateState>;
  installUpdate?: () => Promise<boolean>;
  onUpdateStatus?: (callback: (state: AppUpdateState) => void) => () => void;
}

declare global {
  interface Window {
    kuroShelfDesktop?: KuroShelfDesktopBridge;
  }
}

export {};
