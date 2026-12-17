import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong. Please reload the page.',
    };
  }

  componentDidCatch(error, info) {
    console.error('Application error caught by ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Something went wrong while loading your family vault.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendlyMessage = parsed.error.includes('permissions')
            ? 'Please make sure you are signed in with a verified Google account to access this vault.'
            : parsed.error;
        }
      } catch {
        friendlyMessage = this.state.message;
      }

      return (
        <div className="min-h-dvh bg-[#F5F8FD] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
            <h1 className="text-xl font-display font-bold text-slate-800">
              Unable to Open Vault
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
