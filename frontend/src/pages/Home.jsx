import { Link, Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import Seo from '../components/Seo.jsx';
import styles from './Home.module.css';

const features = [
  {
    number: '01',
    title: 'Practice with purpose',
    text: 'Browse the problem set by difficulty and topic, then work through a focused description and examples.',
    accent: 'violet',
  },
  {
    number: '02',
    title: 'Run real code',
    text: 'Execute C++, Python, Java, C, and JavaScript in the connected Judge0 sandbox before you submit.',
    accent: 'cyan',
  },
  {
    number: '03',
    title: 'Learn from each attempt',
    text: 'Use the AI Tutor for hints and explanations, and review verdicts and activity in your profile.',
    accent: 'green',
  },
];

const codeLines = [
  <><span className={styles.syntaxPurple}>public class</span> <span className={styles.syntaxCyan}>Main</span> {'{'}</>,
  <>  <span className={styles.syntaxPurple}>public static void</span> <span className={styles.syntaxCyan}>main</span>(String[] args) {'{'}</>,
  <>    <span className={styles.syntaxCyan}>System</span>.out.println(<span className={styles.syntaxGreen}>"Keep going."</span>);</>,
  <>  {'}'}</>,
  <>{'}'}</>,
];

export default function Home() {
  const { user, openRegister, openLogin } = useApp();

  if (user) return <Navigate to="/problems" replace />;

  return (
    <>
      <Seo
        title="Code. Compete. Collaborate."
        description="Practice programming problems, run code in multiple languages, and get help from the CompileX AI Tutor."
        path="/"
      />
      <div className={styles.landing}>
        <section className={styles.hero} aria-labelledby="home-title">
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <div className={styles.eyebrow}><span /> A workspace for deliberate practice</div>
              <h1 id="home-title">Turn practice into <span>progress.</span></h1>
              <p className={styles.heroText}>
                Solve programming problems, run your code, and get a nudge when you need one.
                Everything you need to keep learning in one focused workspace.
              </p>
              <div className={styles.actions}>
                <button type="button" className={`btn btn-primary btn-lg ${styles.primaryAction}`} onClick={openRegister}>
                  Start coding <span aria-hidden="true">↗</span>
                </button>
                <button type="button" className={`btn btn-secondary btn-lg ${styles.secondaryAction}`} onClick={openRegister}>
                  Explore problems
                </button>
              </div>
              <p className={styles.accountNote}>Create a free account to open the problem set and coding workspace.</p>
              <div className={styles.languageLine}>
                <span>Write in</span>
                {['C++', 'Python', 'Java', 'C', 'JavaScript'].map(language => <code key={language}>{language}</code>)}
              </div>
            </div>

            <div className={styles.previewWrap} aria-label="Code editor preview">
              <div className={styles.previewGlow} />
              <div className={styles.previewWindow}>
                <div className={styles.previewTopbar}>
                  <div className={styles.windowDots} aria-hidden="true"><i /><i /><i /></div>
                  <span className={styles.previewPath}>workspace <span>/</span> Main.java</span>
                  <span className={styles.previewLanguage}>Java</span>
                </div>
                <div className={styles.editorPreview}>
                  <div className={styles.lineNumbers} aria-hidden="true">{codeLines.map((_, index) => <span key={index}>{index + 1}</span>)}</div>
                  <pre><code>{codeLines.map((line, index) => <span key={index}>{line}{'\n'}</span>)}</code></pre>
                </div>
                <div className={styles.previewFooter}>
                  <span><i /> Editor preview</span>
                  <span>Ready when you are</span>
                </div>
              </div>
              <div className={styles.previewCaption}>A quiet space to think, test, and improve.</div>
            </div>
          </div>
          <div className={styles.heroBottom}>
            <span>Code. Compete. Collaborate.</span>
            <span>Built for the next problem, and the one after that.</span>
          </div>
        </section>

        <section className={styles.featureSection} aria-labelledby="features-title">
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.sectionKicker}>THE WORKFLOW</span>
              <h2 id="features-title">Learn by doing.</h2>
            </div>
            <p>Small, useful tools that keep the focus on the problem in front of you.</p>
          </div>
          <div className={styles.featureGrid}>
            {features.map(feature => (
              <article className={`${styles.featureCard} ${styles[feature.accent]}`} key={feature.number}>
                <span className={styles.featureNumber}>{feature.number}</span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.bottomCta}>
          <div className={styles.bottomCtaCopy}>
            <span className={styles.sectionKicker}>YOUR NEXT STEP</span>
            <h2>One problem at a time.</h2>
            <p>Sign in to continue, or create an account to start practicing.</p>
          </div>
          <div className={styles.bottomActions}>
            <button type="button" className="btn btn-primary" onClick={openRegister}>Create your account</button>
            <button type="button" className="btn btn-ghost" onClick={openLogin}>Sign in</button>
            <Link to="/help" className={styles.helpLink}>How CompileX works</Link>
          </div>
        </section>
      </div>
    </>
  );
}
