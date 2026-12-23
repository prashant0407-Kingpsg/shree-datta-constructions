import { useCallback, useEffect, useState } from 'react';
import { FloatingActions } from './components/FloatingActions';
import { RutuilovexChat } from './components/RutuilovexChat';
import { Toast, type ToastMessage } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { StaffPortalPage } from './pages/StaffPortalPage';

export default function App() {
  const [view, setView] = useState<'home' | 'portal'>(() =>
    window.location.hash === '#portal' ? 'portal' : 'home'
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === '#portal') {
        setView('portal');
        setChatOpen(false);
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3200);
  }, []);

  const openPortal = () => {
    setChatOpen(false);
    setView('portal');
    window.history.replaceState(null, '', '#portal');
    window.scrollTo({ top: 0 });
  };

  const exitPortal = () => {
    setView('home');
    window.history.replaceState(null, '', '#home');
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      {view === 'portal' ? (
        <StaffPortalPage onExit={exitPortal} onNotify={showToast} />
      ) : (
        <>
          <HomePage onOpenPortal={openPortal} />
          <FloatingActions
            chatOpen={chatOpen}
            onToggleChat={() => setChatOpen((prev) => !prev)}
          />
          <RutuilovexChat open={chatOpen} onClose={() => setChatOpen(false)} />
        </>
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
