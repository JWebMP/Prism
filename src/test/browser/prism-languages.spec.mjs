import test from 'node:test';
import assert from 'node:assert/strict';

const { openFixture, assertCleanLoad, closeBrowser } = await import(process.env.JWEBMP_BROWSER_HARNESS);
const dir = process.env.PLUGIN_DIR;
// the browser asks for /favicon.ico once the page settles; answer it so a real missing file is the only 404 that can fail the check
const NO_JW = { jwScript: false, extraRoutes: { '/favicon.ico': (req, res) => { res.writeHead(204); res.end(); return true; } } };

test.after(closeBrowser);

test('every language code the enum can render has a grammar in the declared prismjs package', async () => {
  const f = await openFixture(dir, 'prism-languages', NO_JW);
  try {
    await f.page.waitForLoadState('networkidle');
    const codes = await f.page.evaluate(() => [...document.querySelectorAll('pre code')].map((c) => c.className.replace('language-', '')));
    assert.ok(codes.length >= 40, 'one block per enum constant expected: ' + codes.length);
    // the autoloader finishes asynchronously: wait until every code has its grammar or the requests settled
    await f.page.waitForFunction((cs) => cs.every((c) => Prism.languages[c]), codes, { timeout: 20000 }).catch(() => {});
    const missing = await f.page.evaluate((cs) => cs.filter((c) => !Prism.languages[c]), codes);
    assert.deepEqual(missing, [], 'languages the enum offers but prismjs has no grammar for: ' + JSON.stringify(missing)
      + '\nfailed: ' + JSON.stringify(f.failedRequests));
    assertCleanLoad(f);
    assert.deepEqual(f.site.requests.filter((r) => r.status >= 400), []);
  } finally { await f.close(); }
});
