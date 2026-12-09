import test from 'node:test';
import assert from 'node:assert/strict';

const { openFixture, assertCleanLoad, closeBrowser } = await import(process.env.JWEBMP_BROWSER_HARNESS);
const dir = process.env.PLUGIN_DIR;
// Prism is a plain script and does not use the jw framework script (which needs jQuery, a plugin Prism does not depend on)
const NO_JW = { jwScript: false };
const BLOCKS = 'prism-blocks';

test.after(closeBrowser);

/** Waits until Prism has finished with every block (the autoloader fetches grammars asynchronously). */
async function highlighted(page, selector) {
  await page.locator(selector + ' .token').first().waitFor();
}

test('a javascript block is tokenised by Prism and its text is unchanged', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#js');
    const code = f.page.locator('#js code');
    assert.ok((await code.locator('.token.keyword').allTextContents()).includes('const'));
    assert.ok((await code.locator('.token.number').allTextContents()).includes('12'));
    assert.ok((await code.locator('.token.comment').allTextContents()).some((t) => t.includes('note')));
    // braces and quotes are escaped as entities for Angular's template parser; the browser must show the originals
    assert.equal(await code.evaluate((e) => e.textContent), "const units = 12; // note\nif (units > 3) { run('x'); }");
    assert.match(await code.getAttribute('class'), /language-javascript/);
  } finally { await f.close(); }
});

test('a java block gets its grammar from the language code the enum rendered', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#java');
    const keywords = await f.page.locator('#java .token.keyword').allTextContents();
    assert.ok(keywords.includes('class') && keywords.includes('int'), JSON.stringify(keywords));
    assert.equal(await f.page.locator('#java code').evaluate((e) => e.textContent), 'class A { int x = 1; }');
    assert.ok(f.site.requests.some((r) => /components\/prism-java(\.min)?\.js$/.test(r.path) && r.status === 200), 'the java grammar must have been loaded');
  } finally { await f.close(); }
});

test('line numbers: only the block that asked for them gets the gutter, one row per line', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#lines');
    await f.page.locator('#lines .line-numbers-rows').waitFor();
    assert.equal(await f.page.locator('#lines .line-numbers-rows > span').count(), 3);
    assert.equal(await f.page.locator('#js .line-numbers-rows').count(), 0, 'line numbers are off by default');
    assert.equal(await f.page.locator('#js.line-numbers').count(), 0);
  } finally { await f.close(); }
});

test('an empty block renders without error and stays empty', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#js');
    assert.equal(await f.page.locator('#empty code').count(), 1);
    assert.equal(await f.page.locator('#empty code').evaluate((e) => e.textContent), '');
    assert.equal(await f.page.locator('#empty .token').count(), 0);
  } finally { await f.close(); }
});

test('without a language (or with plain text) the code is shown verbatim and not tokenised', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#js');
    for (const id of ['nolang', 'plain']) {
      assert.equal(await f.page.locator('#' + id + ' code').evaluate((e) => e.textContent), 'const a = 1;', id);
      assert.equal(await f.page.locator('#' + id + ' .token').count(), 0, id + ' must not be tokenised');
    }
    assert.equal(await f.page.locator('#nolang code').getAttribute('class'), null, 'no language class without a language');
  } finally { await f.close(); }
});

test('hostile code is shown as text and never executes', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#js');
    await f.page.locator('#hostilejs .token').first().waitFor();
    for (const id of ['hostile', 'hostilejs']) {
      assert.equal(await f.page.locator('#' + id + ' script, #' + id + ' img').count(), 0, id + ': no element may be created from the payload');
    }
    assert.equal(await f.page.evaluate(() => window.__prismXss), undefined, 'the payload must not run');
    assert.equal(await f.page.locator('#hostile code').evaluate((e) => e.textContent),
      '</code></pre><script>window.__prismXss = 1</script><img src=x onerror="window.__prismXss = 2">');
    assert.equal(await f.page.locator('#hostilejs code').evaluate((e) => e.textContent),
      "var s = '</code><script>window.__prismXss = 3</script>';");
    assert.equal(await f.page.locator('pre').count(), 9, 'the payloads did not close their block and add siblings');
  } finally { await f.close(); }
});

test('a very large block (3000 lines) highlights completely', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await f.page.waitForFunction(() => document.querySelectorAll('#big .token.keyword').length === 3000, undefined, { timeout: 20000 });
    assert.equal(await f.page.locator('#big .token.number').count(), 3000);
    const text = await f.page.locator('#big code').evaluate((e) => e.textContent);
    assert.equal(text, 'int v = 0;\n'.repeat(3000));
  } finally { await f.close(); }
});

test('changing the code and highlighting again updates the tokens, and repeating it changes nothing', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#js');
    const before = await f.page.locator('#js code').innerHTML();
    await f.page.evaluate(() => Prism.highlightElement(document.querySelector('#js code')));
    assert.equal(await f.page.locator('#js code').innerHTML(), before, 'highlighting twice must not nest tokens');
    await f.page.evaluate(() => {
      const code = document.querySelector('#js code');
      code.textContent = 'let late = "x";';
      Prism.highlightElement(code);
    });
    assert.deepEqual(await f.page.locator('#js .token.keyword').allTextContents(), ['let']);
    assert.deepEqual(await f.page.locator('#js .token.string').allTextContents(), ['"x"']);
    assert.deepEqual(f.pageErrors, []);
  } finally { await f.close(); }
});

test('an unknown language class falls back to plain text without an error', async () => {
  const f = await openFixture(dir, BLOCKS, NO_JW);
  try {
    assertCleanLoad(f);
    await highlighted(f.page, '#js');
    const r = await f.page.evaluate(() => {
      const code = document.querySelector('#nolang code');
      code.className = 'language-notalanguage';
      code.textContent = 'a < b && "c"';
      Prism.highlightElement(code);
      return [code.textContent, code.querySelectorAll('.token').length];
    });
    assert.deepEqual(r, ['a < b && "c"', 0]);
  } finally { await f.close(); }
});

test('without the Prism core script nothing is highlighted but the code stays readable (regression guard)', async () => {
  const f = await openFixture(dir, BLOCKS, {
    ...NO_JW,
    extraRoutes: { '/node_modules/prismjs/prism.js': (req, res) => { res.writeHead(404); res.end('gone'); return true; } },
  });
  try {
    await f.page.waitForLoadState('networkidle');
    assert.ok(f.failedRequests.some((r) => /prism\.js HTTP 404/.test(r)), JSON.stringify(f.failedRequests));
    assert.equal(await f.page.locator('.token').count(), 0);
    assert.equal(await f.page.locator('#java code').evaluate((e) => e.textContent), 'class A { int x = 1; }');
  } finally { await f.close(); }
});

test('without the java grammar only the java block loses its tokens (regression guard)', async () => {
  const f = await openFixture(dir, BLOCKS, {
    ...NO_JW,
    extraRoutes: { '/node_modules/prismjs/components/prism-java.min.js': (req, res) => { res.writeHead(404); res.end('gone'); return true; },
                   '/node_modules/prismjs/components/prism-java.js': (req, res) => { res.writeHead(404); res.end('gone'); return true; } },
  });
  try {
    await highlighted(f.page, '#js');
    await f.page.waitForLoadState('networkidle');
    assert.equal(await f.page.locator('#java .token').count(), 0, 'no grammar, no tokens');
    assert.ok(await f.page.locator('#js .token').count() > 0, 'javascript is unaffected');
  } finally { await f.close(); }
});
