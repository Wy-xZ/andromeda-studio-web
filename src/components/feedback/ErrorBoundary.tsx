import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallbackTitle?: string },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected render error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card p-8 text-frost">
          <p className="heading-skywash text-2xl mb-2">
            {this.props.fallbackTitle ?? 'Something interrupted this module'}
          </p>
          <p className="text-sm text-fog mb-5">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="btn-pill-ghost"
          >
            Reload module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
