import { Suspense } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { CommandsBrowser } from '@/components/commands/CommandsBrowser';
import { getCommandsData } from '@/lib/commands';

export const metadata = {
  title: 'Komutlar | Nexus Platform',
  description: 'NexusConner ve NexusMusic botlarında bulunan tüm komutların eksiksiz listesi.',
};

export default function KomutlarPage() {
  const data = getCommandsData();

  return (
    <>
      <Navbar />
      <main
        className="min-h-screen text-[#f5f3ef]"
        style={{
          background:
            'radial-gradient(ellipse 80% 45% at 50% 0%, #1c1622 0%, #10111a 52%, #090a10 100%)',
        }}
      >
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
            </div>
          }
        >
          <CommandsBrowser data={data} />
        </Suspense>
      </main>
    </>
  );
}
