import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import Brand from './Brand.jsx';
import styles from './Footer.module.css';

export default function Footer() {
  const { user } = useApp();
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <Link to={user ? '/problems' : '/'} className={styles.brandLink} aria-label="CompileX home">
          <Brand className={styles.brand} markSize={27} tagline />
        </Link>
        <nav className={styles.links} aria-label="Footer navigation">
          {user && <Link to="/problems">Problems</Link>}
          {user && <Link to="/dashboard">Dashboard</Link>}
          {user && <Link to="/leaderboard">Leaderboard</Link>}
          <Link to="/help">Help &amp; Support</Link>
        </nav>
        <div className={styles.right}>
          <span>Code. Compete. Collaborate.</span>
          <span>© {new Date().getFullYear()} CompileX</span>
        </div>
      </div>
    </footer>
  );
}
