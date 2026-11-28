import { Component, type ReactNode } from 'react';

/** Zeigt bei einem Absturz den Fehler statt eines weißen Bildschirms. Daten bleiben erhalten. */
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Trainingslog-Fehler', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="app-error" role="alert">
        <h2>Da ist etwas schiefgelaufen</h2>
        <p>{this.props.label ? `Bereich: ${this.props.label}. ` : ''}Deine Daten sind nicht betroffen. Mach bitte einen Screenshot dieser Meldung und schick ihn mir.</p>
        <pre>{String(this.state.error?.stack ?? this.state.error)}</pre>
        <button className="primary" onClick={() => this.setState({ error: null })}>
          Erneut versuchen
        </button>{' '}
        <button onClick={() => location.reload()}>App neu laden</button>
      </div>
    );
  }
}
