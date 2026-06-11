/**
 * En-tête de l'application
 * Affiche le logo/titre et la navigation principale
 */

import { Link } from 'react-router-dom';

/**
 * @param {object} props
 * @param {boolean} props.showNav - Afficher les liens de navigation
 * @param {string} props.subtitle - Sous-titre optionnel
 */
function Header({ showNav = true, subtitle = '' }) {
  return (
    <header className="header">
      <div className="header__content">
        <Link to="/" className="header__logo">
          <span className="header__logo-icon">4+1</span>
          <div>
            <h1 className="header__title">NPSP 4 Images + 1 Mot</h1>
            {subtitle && <p className="header__subtitle">{subtitle}</p>}
          </div>
        </Link>

        {showNav && (
          <nav className="header__nav">
            <Link to="/classement" className="header__nav-link">
              Classement
            </Link>
            <Link to="/admin" className="header__nav-link header__nav-link--admin">
              Admin
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

export default Header;
