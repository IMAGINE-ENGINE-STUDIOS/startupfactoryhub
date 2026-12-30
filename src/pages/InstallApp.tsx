import SitePage, { SiteHero } from '@/components/site/SitePage';
import { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const InstallApp = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'desktop'>('desktop');

  useEffect(() => {
    const ua = navigator.userAgent;
    if (/iPad|iPhone|iPod/.test(ua)) {
      setPlatform('ios');
    } else if (/Android/.test(ua)) {
      setPlatform('android');
    } else {
      setPlatform('desktop');
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const guides = [
    ['android', 'Android', ['Open this site in Chrome', 'Tap the ⋮ menu', 'Tap “Install app”']],
    ['ios', 'iPhone and iPad', ['Open this site in Safari', 'Tap Share', 'Tap “Add to Home Screen”']],
    ['desktop', 'Computer', ['Open this site in Chrome, Edge or Opera', 'Click the install icon in the address bar', 'Click “Install”']],
  ] as const;

  return (
    <SitePage>
      <SiteHero
        shape="orb"
        title={isInstalled ? 'The app is installed' : 'Install Startup Factory Hub'}
        lead={
          isInstalled
            ? 'Open it from your home screen.'
            : 'Keep the whole platform one tap away on your phone or computer. No app store needed.'
        }
      >
        {!isInstalled && deferredPrompt && (
          <button className="site-btn" onClick={handleInstall}>Install now</button>
        )}
      </SiteHero>
      {!isInstalled && (
        <div className="site-grid border-x-0 border-t-0 md:grid-cols-3">
          {guides.map(([id, name, steps]) => (
            <section key={id} className={platform === id ? '!bg-[hsl(160_60%_9%)]' : ''}>
              <h2 className="text-xl">{name}</h2>
              {platform === id && <p className="mt-1 text-sm text-accent">This is your device</p>}
              <ol className="mt-5 list-decimal space-y-3 pl-5 text-foreground/85 marker:font-semibold marker:text-accent">
                {steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </section>
          ))}
        </div>
      )}
    </SitePage>
  );
};

export default InstallApp;
