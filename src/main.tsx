import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error || 'Unknown error'),
    };
  }

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('azan_user_profile');
    } catch {
      // ignore
    }
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
        });
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#FBF6E8] text-[#172A28] flex items-center justify-center p-6 font-cairo"
        >
          <div className="moazen-widget max-w-md w-full rounded-3xl p-6 text-center space-y-4">
            <h1 className="text-lg font-black text-[#104B40]">
              حدث خطأ أثناء تحميل التطبيق
            </h1>
            <p className="text-xs text-[#4B5B58] break-words">
              {this.state.message}
            </p>
            <div className="flex gap-2 justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-[#104B40] text-white text-xs font-bold cursor-pointer"
              >
                إعادة تحميل الصفحة
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="px-4 py-2 rounded-xl bg-[#EDE2C8] text-[#104B40] border border-[#C5A059] text-xs font-bold cursor-pointer"
              >
                إصلاح البيانات وإعادة التشغيل
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>,
);
