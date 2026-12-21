import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Clear anything the old version of the app left on the phone.
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {})
if ('caches' in window) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {})

class Boundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null }
  static getDerivedStateFromError(err: Error) { return { err } }
  render() {
    if (!this.state.err) return this.props.children
    return <main className="page"><div className="wordmark">VISION<b>2</b>VICTORY</div>
      <div className="card card-pad stack"><h3>Something went wrong</h3>
        <p className="small" style={{ margin: 0 }}>{this.state.err.message}</p>
        <button className="btn primary" onClick={() => location.reload()}>Reload</button></div></main>
  }
}
window.addEventListener('error', e => { const el = document.getElementById('root'); if (el && !el.children.length) el.innerHTML = `<p style="padding:24px;font-family:-apple-system,sans-serif">Couldn't start: ${e.message}</p>` })

createRoot(document.getElementById('root')!).render(<StrictMode><Boundary><App /></Boundary></StrictMode>)
