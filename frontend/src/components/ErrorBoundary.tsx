import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    // Log to console so it shows up in the browser dev tools and container logs.
    // eslint-disable-next-line no-console
    console.error('Dashboard render error', error, info);
  }

  render(): React.ReactNode {
    if (this.state.error !== null) {
      return (
        <div className="app">
          <div className="error-banner" role="alert">
            <strong>Dashboard crashed.</strong>
            <div style={{ marginTop: 8, fontSize: '0.9rem' }}>{this.state.error.message}</div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
