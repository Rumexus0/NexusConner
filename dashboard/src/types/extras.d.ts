declare module '*.css';

interface RequestInit {
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
}

interface Window {
  nexusRpc?: {
    isElectron: boolean;
    setActivity: (config: any) => Promise<{ ok: boolean; active?: boolean; error?: string }>;
    clear: () => Promise<{ ok: boolean; active?: boolean }>;
    status: () => Promise<{ active: boolean; clientId: string | null }>;
  };
}

