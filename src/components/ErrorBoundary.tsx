import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App error boundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = 'Something went wrong while communicating with the database.';
    if (this.state.message.includes('Quota exceeded')) {
      friendly = 'Daily database usage limit was reached. Quota resets at midnight Pacific time.';
    } else if (this.state.message.includes('insufficient permissions')) {
      friendly = 'You do not have permission to perform this action. Please sign in again or contact the admin.';
    }

    return (
      <div className="min-h-screen bg-[#eaf0f6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#b7c7db] rounded-lg overflow-hidden shadow-md">
          <div className="bg-[#0a192f] px-5 py-4 flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
            <h1 className="text-sm font-bold text-white">
              AXUM EC2 Beam Detailer(ETABS IMPORTED)
            </h1>
          </div>
          <div className="p-5 space-y-4 text-xs text-slate-700">
            <p className="text-sm font-medium text-[#0a192f]">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0a192f] rounded-md hover:bg-[#143058]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }
}
