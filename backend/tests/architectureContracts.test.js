const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const FE_ROOT = path.join(REPO_ROOT, 'frontend');
const BE_ROOT = path.join(REPO_ROOT, 'backend');

function walk(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', '.expo', 'android', 'ios', 'scripts', 'tests'].includes(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, exts, out);
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

const countLines = (file) => fs.readFileSync(file, 'utf8').split(/\r?\n/).length;

describe('Monorepo architecture contracts', () => {
  const feFiles = walk(FE_ROOT, ['.js', '.jsx', '.ts', '.tsx']);

  it('has zero deprecated react-native SafeAreaView imports in mobile source', () => {
    const offenders = feFiles.filter((f) =>
      /import\s*\{[^}]*\bSafeAreaView\b[^}]*\}\s*from\s*['"]react-native['"]/.test(fs.readFileSync(f, 'utf8'))
    );
    assert.deepEqual(offenders, []);
  });

  it('has zero bare InteractionManager references in mobile source', () => {
    const offenders = feFiles.filter((f) => /\bInteractionManager\b/.test(fs.readFileSync(f, 'utf8')));
    assert.deepEqual(offenders, []);
  });

  it('stores zero JWT tokens directly via AsyncStorage', () => {
    const offenders = [];
    for (const f of feFiles) {
      const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/AsyncStorage\.(setItem|getItem|removeItem|multiRemove).*(customer|vendor|delivery)Token/.test(line)) {
          offenders.push(`${path.relative(FE_ROOT, f)}:${idx + 1}`);
        }
      });
    }
    assert.deepEqual(offenders, []);
  });

  it('keeps all 42 redesigned light-theme screens free of dark fills, light-content bars, and RN Image', () => {
    const darkBgRe = /backgroundColor\s*:\s*['"]#(0f172a|111827|1e293b|171a29|02060c|000000|000|1a1a2e|0d1117)['"]/i;
    const targets = [
      ...fs.readdirSync(path.join(FE_ROOT, 'screens', 'Customer'))
        .filter((f) => f.endsWith('.js') && f !== 'CustomerHomeScreen.js' && f !== 'GaonMartComponent.js')
        .map((f) => path.join(FE_ROOT, 'screens', 'Customer', f)),
      ...fs.readdirSync(path.join(FE_ROOT, 'screens', 'Vendor'))
        .filter((f) => f.endsWith('.js'))
        .map((f) => path.join(FE_ROOT, 'screens', 'Vendor', f)),
      ...fs.readdirSync(path.join(FE_ROOT, 'screens', 'Delivery'))
        .filter((f) => f.endsWith('.js'))
        .map((f) => path.join(FE_ROOT, 'screens', 'Delivery', f)),
      path.join(FE_ROOT, 'navigation', 'VendorNavigator.js'),
      path.join(FE_ROOT, 'navigation', 'DeliveryNavigator.js'),
    ];
    const issues = [];
    for (const f of targets) {
      const src = fs.readFileSync(f, 'utf8');
      if (darkBgRe.test(src)) issues.push(`dark-bg: ${path.relative(FE_ROOT, f)}`);
      if (/barStyle\s*=\s*['"{]*light-content/i.test(src)) issues.push(`light-content: ${path.relative(FE_ROOT, f)}`);
      if (/import\s*\{[^}]*\bImage\b[^}]*\}\s*from\s*['"]react-native['"]/.test(src)) {
        issues.push(`rn-image: ${path.relative(FE_ROOT, f)}`);
      }
    }
    assert.deepEqual(issues, []);
  });

  it('prevents regression of split monoliths above 1,600 lines', () => {
    const watched = [
      ...walk(path.join(BE_ROOT, 'routes'), ['.js']),
      ...walk(path.join(BE_ROOT, 'controllers'), ['.js']),
      ...walk(path.join(FE_ROOT, 'screens'), ['.js']),
    ];
    const tooBig = watched
      .map((f) => ({ file: path.relative(REPO_ROOT, f), lines: countLines(f) }))
      .filter((x) => x.lines > 1600);
    assert.deepEqual(tooBig, [], `Monolith ceiling (>1600L) exceeded: ${JSON.stringify(tooBig)}`);
  });
});
