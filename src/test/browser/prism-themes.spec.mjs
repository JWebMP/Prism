import test from 'node:test';
import assert from 'node:assert/strict';

const { openFixture, closeBrowser } = await import(process.env.JWEBMP_BROWSER_HARNESS);
const dir = process.env.PLUGIN_DIR;
const NO_JW = { jwScript: false };

test.after(closeBrowser);

/** The themes PrismTheme marks @Deprecated because prismjs does not ship them. */
const DEPRECATED = ['prism-one-dark', 'prism-one-light'];

test('every non-deprecated theme the enum offers is a stylesheet the declared package ships, with rules', async () => {
  const f = await openFixture(dir, 'prism-themes', NO_JW);
  try {
    await f.page.waitForLoadState('networkidle');
    const links = await f.page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => ({
      href: new URL(l.getAttribute('href'), location.href).pathname, rules: l.sheet ? l.sheet.cssRules.length : -1 })));
    assert.equal(links.length, 10, 'one stylesheet per enum constant');
    for (const l of links) {
      const name = l.href.split('/').pop().replace('.css', '');
      if (DEPRECATED.includes(name)) continue;
      assert.ok(l.rules > 0, name + ' did not load rules');
      assert.ok(f.site.requests.some((r) => r.path === l.href && r.status === 200), name + ' was not served');
    }
  } finally { await f.close(); }
});

test('the deprecated themes really are absent from the package (deprecation is justified)', async () => {
  const f = await openFixture(dir, 'prism-themes', NO_JW);
  try {
    await f.page.waitForLoadState('networkidle');
    for (const name of DEPRECATED) {
      assert.ok(f.site.requests.some((r) => r.path === '/node_modules/prismjs/themes/' + name + '.css' && r.status === 404), name + ' should 404');
    }
  } finally { await f.close(); }
});

test('a theme stylesheet colours the tokens', async () => {
  const f = await openFixture(dir, 'prism-themes', NO_JW);
  try {
    await f.page.waitForLoadState('networkidle');
    await f.page.locator('#t .token.keyword').first().waitFor();
    const colours = await f.page.evaluate(() => ({
      keyword: getComputedStyle(document.querySelector('#t .token.keyword')).color,
      plain: getComputedStyle(document.querySelector('#t code')).color,
    }));
    assert.notEqual(colours.keyword, colours.plain);
  } finally { await f.close(); }
});
