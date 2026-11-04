// Tests for the comparison in scripts/checkSync.js: the config check, the section cut and the
// diff. Only the pure helpers are tested: nothing here reads another repo or fetches.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readConfig, sectionOf, compareTexts } = require('./checkSync');

// Writes `config` to a temp file and returns its path.
function configFile(t, config) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-config-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'sync.config.json');
  fs.writeFileSync(file, JSON.stringify(config));
  return file;
}

describe('readConfig', () => {
  it('accepts a one-repo config with no pairs', (t) => {
    const file = configFile(t, { mode: 'mono', pairs: [] });

    assert.deepEqual(readConfig(file), { mode: 'mono', pairs: [] });
  });

  it('refuses a mode other than mono or split', (t) => {
    const file = configFile(t, { mode: 'both', pairs: [] });

    assert.throws(() => readConfig(file), /mode must be "mono" or "split"/);
  });

  it('refuses a pair without both paths', (t) => {
    const file = configFile(t, { mode: 'mono', pairs: [{ name: 'hook', here: 'a.js' }] });

    assert.throws(() => readConfig(file), /every pair needs a name, here and there/);
  });

  it('refuses split mode without the other repo', (t) => {
    const file = configFile(t, { mode: 'split', pairs: [] });

    assert.throws(() => readConfig(file), /split mode needs otherRepo/);
  });
});

describe('sectionOf', () => {
  it('takes the section from its heading up to the first --- line', () => {
    const markdown = '# Endpoints\n\nIntro.\n\n## API Contract\n\nShapes.\n\n---\n\n## Middleware';

    assert.equal(sectionOf(markdown, '## API Contract'), '## API Contract\n\nShapes.\n');
  });

  it('runs to the end of the file when no --- follows', () => {
    assert.equal(
      sectionOf('## API Contract\n\nShapes.', '## API Contract'),
      '## API Contract\n\nShapes.',
    );
  });

  it('returns null when the heading is missing', () => {
    assert.equal(sectionOf('# API\n\nNo contract here.', '## API Contract'), null);
  });
});

describe('compareTexts', () => {
  it('reports identical text as identical', () => {
    assert.deepEqual(compareTexts('API Contract', 'a\nb\n', 'a\nb\n'), { status: 'identical' });
  });

  it('reports a changed line as differs, with that line in the diff', () => {
    const result = compareTexts('API Contract', 'a\nold line\nc\n', 'a\nnew line\nc\n');

    assert.equal(result.status, 'differs');
    assert.match(result.diff, /^-old line$/m);
    assert.match(result.diff, /^\+new line$/m);
  });

  it('reports a missing side as missing', () => {
    assert.deepEqual(compareTexts('guard hook', 'a\n', null), { status: 'missing' });
    assert.deepEqual(compareTexts('guard hook', null, 'a\n'), { status: 'missing' });
  });
});
