// IndexNow after every production deploy. Netlify calls a function named deploy-succeeded once a
// deploy is live (an event-triggered function: it cannot be called from outside).
//
// The URLs are worked out during the build (scripts/lib/indexnow_changes.mjs): the pages whose
// sitemap lastmod differs from the previous deploy's, plus new and removed pages. They arrive here
// bundled into this function, so each deploy pings only what it changed. A preview or branch deploy
// sends nothing, and so does a deploy with nothing changed.
//
// It always answers 200 and never throws: the deploy is already live, and a missed ping is only a
// later recrawl. To ping by hand instead, use scripts/indexnow_ping.mjs.
const changed = require('./data/indexnow-changed.json');

const HOST = 'nuevaliving.com';
const KEY = '5e0b8a3f7c4d42f19a6e2d1b0c9f8a37'; // scripts/lib/ai_discovery.mjs INDEXNOW_KEY; not a secret
const MAX_URLS = 10000;

exports.handler = async (event) => {
  try {
    const payload = (JSON.parse(event.body || '{}').payload) || {};
    if (payload.context !== 'production') return { statusCode: 200, body: `skipped: ${payload.context || 'no context'}` };
    const urls = (changed.urls || []).filter((url) => typeof url === 'string' && url.startsWith(`https://${HOST}`)).slice(0, MAX_URLS);
    if (!urls.length) {
      console.log('IndexNow: nothing changed in this deploy.');
      return { statusCode: 200, body: 'nothing to send' };
    }
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
      signal: AbortSignal.timeout(8000),
    });
    console.log(`IndexNow: ${urls.length} URL(s) -> HTTP ${response.status}`);
    return { statusCode: 200, body: `sent ${urls.length}: ${response.status}` };
  } catch (error) {
    console.log(`IndexNow: not sent (${error.message})`);
    return { statusCode: 200, body: 'not sent' };
  }
};
