import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './WelcomePro.module.css';

const BENEFITS = [
  { icon: '🔓', title: 'Full Problem Library',       desc: 'Access the problems available on CompileX.' },
  { icon: '🤖', title: 'AI Tutor',                    desc: 'Ask for help while working through problems.' },
  { icon: '📊', title: 'Progress Dashboard',         desc: 'Review your activity and solved problems.' },
  { icon: '🎯', title: 'Topic Progress',              desc: 'Track your progress across problem topics.' },
  { icon: '💡', title: 'Problem Recommendations',    desc: 'Find problems to continue your practice.' },
  { icon: '🎤', title: 'Mock Interview Mode',        desc: 'Timed sessions that simulate real interviews.' },
  { icon: '🔍', title: 'AI Tutor',                    desc: 'Get help understanding a solution or concept.' },
];

export default function WelcomePro({ onClose }) {
  const navigate = useNavigate();

  useEffect(() => {
    localStorage.setItem('cf_pro_welcomed', '1');
  }, []);

  const goToDashboard = () => {
    onClose();
    navigate('/dashboard');
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>

        <div className={styles.header}>
          <h1 className={styles.title}>Welcome to Pro!</h1>
          <p className={styles.sub}>You've unlocked the full CompileX experience.</p>
        </div>


        <div className={styles.grid}>
          {BENEFITS.map(b => (
            <div key={b.title} className={styles.benefit}>
              <div>
                <div className={styles.benefitTitle}>{b.title}</div>
                <div className={styles.benefitDesc}>{b.desc}</div>
              </div>
            </div>
          ))}
        </div>


        <div className={styles.actions}>
          <button className="btn btn-primary btn-lg" onClick={goToDashboard} style={{ justifyContent: 'center' }}>
             Go to My Dashboard
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            I'll explore later
          </button>
        </div>
      </div>
    </div>
  );
}
