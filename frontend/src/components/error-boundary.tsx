import { Component, type ReactNode } from 'react'
import { Button } from './ui/button'
import { EmptyState } from './ui/empty-state'

/** A render error anywhere would otherwise leave a blank page with no way out. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="mx-auto max-w-2xl p-6" role="alert">
        <EmptyState
          message={`Something broke while showing this page: ${this.state.error.message}. Your data is safe.`}
          action={<Button onClick={() => window.location.reload()}>Reload</Button>}
        />
      </main>
    )
  }
}
