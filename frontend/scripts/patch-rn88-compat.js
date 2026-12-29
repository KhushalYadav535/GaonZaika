/**
 * Compatibility patch for React Native 0.88 (Expo SDK 58)
 *
 * React Native 0.88 removed InteractionManager from core (accessing it throws
 * an Invariant Violation). Legacy packages (@react-navigation/stack v6 and
 * react-native-modal v13) still call createInteractionHandle /
 * clearInteractionHandle. This script replaces those calls with safe no-ops
 * until those packages are migrated to major versions.
 */
const fs = require('fs');
const path = require('path');

const SHIM =
  'const __rn88InteractionManager = { createInteractionHandle: () => 1, clearInteractionHandle: () => {}, runAfterInteractions: (fn) => { const h = setTimeout(() => fn && fn(), 0); return { cancel: () => clearTimeout(h) }; } };\n';

const root = path.join(__dirname, '..');

function patchEsmFile(relPath) {
  const fullPath = path.join(root, relPath);
  if (!fs.existsSync(fullPath)) return;
  let content = fs.readFileSync(fullPath, 'utf8');
  if (!content.includes('InteractionManager') || content.includes('__rn88InteractionManager')) {
    return;
  }
  // Remove InteractionManager from `import { ..., InteractionManager, ... } from 'react-native'`
  const updated = content
    .replace(/,\s*InteractionManager\b/g, '')
    .replace(/\bInteractionManager\s*,\s*/g, '')
    .replace(/\bInteractionManager\./g, '__rn88InteractionManager.');
  if (updated !== content) {
    fs.writeFileSync(fullPath, SHIM + updated, 'utf8');
    console.log('✅ Patched RN 0.88 InteractionManager in', relPath);
  }
}

function patchCjsFile(relPath) {
  const fullPath = path.join(root, relPath);
  if (!fs.existsSync(fullPath)) return;
  let content = fs.readFileSync(fullPath, 'utf8');
  if (
    !content.includes('_reactNative.InteractionManager') ||
    content.includes('__rn88InteractionManager')
  ) {
    return;
  }
  const updated = content.replace(
    /_reactNative\.InteractionManager\./g,
    '__rn88InteractionManager.'
  );
  if (updated !== content) {
    fs.writeFileSync(fullPath, SHIM + updated, 'utf8');
    console.log('✅ Patched RN 0.88 InteractionManager in', relPath);
  }
}

try {
  patchEsmFile('node_modules/@react-navigation/stack/src/views/Stack/Card.tsx');
  patchEsmFile('node_modules/@react-navigation/stack/lib/module/views/Stack/Card.js');
  patchCjsFile('node_modules/@react-navigation/stack/lib/commonjs/views/Stack/Card.js');
  patchEsmFile('node_modules/react-native-modal/dist/modal.js');
} catch (err) {
  console.error('Failed to apply RN 0.88 compatibility patch:', err);
}
