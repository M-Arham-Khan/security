import { encodeRoute } from '../domain/route'
import type { AppApi } from '../state/useApp'
import { Monogram } from './Glyph'
import { ExternalA, NavA } from './Nav'

export function Header({ app, surface }: { app: AppApi; surface: 'workspace' | 'reading' }) {
  const { state, navigate, setUi } = app
  const { route, ui } = state
  const showName = route.name !== 'overview' || ui.expanded
  const openNav = () => setUi({ railOpen: !ui.railOpen })
  const isActive = (name: string) => route.name === name

  return (
    <header className="topbar" id="top">
      <div className="topbar__left">
        <a
          className="brand"
          href={encodeRoute({ name: 'overview' })}
          onClick={(e) => {
            e.preventDefault()
            navigate({ name: 'overview' })
          }}
          aria-label="TRACE / MAK — Muhammad Arham Khan, home"
        >
          <Monogram size={24} />
          <span className="brand__wordmark">TRACE / 01</span>
          {showName && <span className="brand__name">Muhammad Arham Khan</span>}
        </a>
      </div>

      <nav className="topnav" aria-label="Primary">
        <NavA to={{ name: 'work' }} navigate={navigate} className={`topnav__link${isActive('work') ? ' is-active' : ''}`}>
          Work
        </NavA>
        <NavA to={{ name: 'papers' }} navigate={navigate} className={`topnav__link${isActive('papers') ? ' is-active' : ''}`}>
          Papers
        </NavA>
        <NavA to={{ name: 'about' }} navigate={navigate} className={`topnav__link${isActive('about') ? ' is-active' : ''}`}>
          About
        </NavA>
        <ExternalA href="https://github.com/M-Arham-Khan" className="topnav__link topnav__github">
          GitHub <span aria-hidden="true">↗</span>
        </ExternalA>
        <button type="button" id="cmd-button" className="btn btn--command" onClick={() => setUi({ paletteOpen: true })} aria-haspopup="dialog">
          <span className="cmd-key" aria-hidden="true">⌘K</span> <span className="cmd-label">Command</span>
        </button>
        <button
          type="button"
          className="menu-toggle"
          aria-expanded={ui.railOpen}
          aria-controls="symbol-rail"
          onClick={openNav}
        >
          {ui.railOpen ? 'Close' : 'Menu'}
        </button>
      </nav>

      {surface === 'reading' && ui.railOpen && (
        <nav className="mobile-sheet" aria-label="Mobile navigation">
          <NavA to={{ name: 'overview' }} navigate={navigate}>Overview</NavA>
          <NavA to={{ name: 'lab' }} navigate={navigate}>Lab</NavA>
          <NavA to={{ name: 'atlas' }} navigate={navigate}>Atlas</NavA>
          <NavA to={{ name: 'work' }} navigate={navigate}>Work</NavA>
          <NavA to={{ name: 'papers' }} navigate={navigate}>Papers</NavA>
          <NavA to={{ name: 'about' }} navigate={navigate}>About</NavA>
          <button type="button" onClick={() => { setUi({ railOpen: false, paletteOpen: true }) }}>Open command palette</button>
        </nav>
      )}
    </header>
  )
}
