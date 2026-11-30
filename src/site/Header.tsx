import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'

const links = [
  ['About', '/about'],
  ['Resume', '/resume'],
  ['Tapes', '/tapes'],
  ['Gallery', '/gallery'],
] as const

export default function Header({ overPhoto }: { overPhoto: boolean }) {
  const { key } = useLocation()
  // Remembers which visit the menu was opened on, so navigating closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const open = openedOn === key

  return (
    <header className={`site-header gutter ${overPhoto ? 'over-photo' : ''}`}>
      <Link to="/" className="site-brand">
        Evan Litchfield
      </Link>
      <nav
        className={`site-nav ${open ? 'open' : ''}`}
        aria-label="Main"
        onKeyDown={(event) => event.key === 'Escape' && setOpenedOn(null)}
      >
        <button
          type="button"
          className="menu-button"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpenedOn(open ? null : key)}
        >
          Menu
        </button>
        <ul id="main-menu">
          {links.map(([label, to]) => (
            <li key={to}>
              <NavLink to={to}>{label}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
