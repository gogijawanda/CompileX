import { Helmet } from 'react-helmet-async';

const BASE_URL = import.meta.env.VITE_SITE_URL || 'http://localhost:5173';
const OG_IMAGE = `${BASE_URL}/og-image.png`;
const SITE_NAME = 'CompileX';

export default function Seo({ title, description, path = '/', noindex = false }) {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} | Code. Compete. Collaborate.`;
  const url = `${BASE_URL}${path}`;
  const desc = description || 'Practice programming problems, run code in multiple languages, and get help from the CompileX AI Tutor.';

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={OG_IMAGE} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={OG_IMAGE} />
    </Helmet>
  );
}
