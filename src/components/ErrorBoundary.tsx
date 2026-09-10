import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component tree:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
        }}>
          <div style={{
            maxWidth: '480px',
            width: '100%',
            background: 'rgba(30, 27, 75, 0.9)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '24px',
            padding: '40px',
            textAlign: 'center',
            boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
          }}>
            <div style={{
              width: '64px', height: '64px',
              background: 'rgba(239,68,68,0.15)',
              borderRadius: '16px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px',
              fontSize: '28px',
            }}>⚠️</div>
            <h2 style={{ color: '#fff', fontSize: '22px', fontWeight: 700, marginBottom: '8px' }}>
              Something went wrong
            </h2>
            <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '24px' }}>
              An unexpected error occurred. Please check your <strong style={{color:'#f87171'}}>.env</strong> file has all required keys, then refresh.
            </p>
            {this.state.error?.message && (
              <div style={{
                padding: '12px 16px',
                background: 'rgba(127,29,29,0.4)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#fca5a5',
                marginBottom: '24px',
                textAlign: 'left',
                wordBreak: 'break-word',
                maxHeight: '120px',
                overflowY: 'auto',
              }}>
                <strong>Error:</strong> {this.state.error.message}
              </div>
            )}
            <button
              onClick={this.handleReload}
              style={{
                width: '100%',
                padding: '14px 24px',
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                color: '#fff',
                fontWeight: 600,
                fontSize: '15px',
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(124,58,237,0.4)',
              }}
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
