const fs = require('fs');
const path = require('path');

try {
  const baseDir = path.join(__dirname, '..', 'node_modules', 'expo-notifications', 'build');

  // 1. Patch warnOfExpoGoPushUsage.js
  const warnFilePath = path.join(baseDir, 'warnOfExpoGoPushUsage.js');
  if (fs.existsSync(warnFilePath)) {
    let content = fs.readFileSync(warnFilePath, 'utf8');
    if (content.includes('throw new Error(message);')) {
      content = content.replace(
        'throw new Error(message);',
        'didWarn = true; console.warn(message);'
      );
      fs.writeFileSync(warnFilePath, content, 'utf8');
      console.log('✅ Patched warnOfExpoGoPushUsage.js for Expo Go');
    }
  }

  // 2. Patch DevicePushTokenAutoRegistration.fx.js
  const autoRegFilePath = path.join(baseDir, 'DevicePushTokenAutoRegistration.fx.js');
  if (fs.existsSync(autoRegFilePath)) {
    let content = fs.readFileSync(autoRegFilePath, 'utf8');
    let modified = false;

    if (!content.includes("from 'expo'")) {
      content = "import { isRunningInExpoGo } from 'expo';\n" + content;
      modified = true;
    }

    if (content.includes('if (ServerRegistrationModule.getRegistrationInfoAsync) {')) {
      content = content.replace(
        'if (ServerRegistrationModule.getRegistrationInfoAsync) {',
        'if (ServerRegistrationModule.getRegistrationInfoAsync && !isRunningInExpoGo()) {'
      );
      modified = true;
    }

    if (modified) {
      fs.writeFileSync(autoRegFilePath, content, 'utf8');
      console.log('✅ Patched DevicePushTokenAutoRegistration.fx.js for Expo Go');
    }
  }

  // 3. Patch TopicSubscriptionModule.android.js (missing in Expo Go on Android)
  const topicModPath = path.join(baseDir, 'TopicSubscriptionModule.android.js');
  if (fs.existsSync(topicModPath)) {
    const safeTopicContent = `import { requireNativeModule } from 'expo-modules-core';
let nativeModule = null;
try {
  nativeModule = requireNativeModule('ExpoTopicSubscriptionModule');
} catch (e) {
  nativeModule = {
    addListener: () => ({ remove: () => {} }),
    removeListeners: () => {},
    subscribeToTopicAsync: () => Promise.resolve(null),
    unsubscribeFromTopicAsync: () => Promise.resolve(null),
  };
}
export default nativeModule;
`;
    fs.writeFileSync(topicModPath, safeTopicContent, 'utf8');
    console.log('✅ Patched TopicSubscriptionModule.android.js for Expo Go');
  }

  // 4. Patch PushTokenManager.native.js (guard against missing native module in Expo Go)
  const pushTokenModPath = path.join(baseDir, 'PushTokenManager.native.js');
  if (fs.existsSync(pushTokenModPath)) {
    const safePushTokenContent = `import { requireNativeModule } from 'expo-modules-core';
let nativeModule = null;
try {
  nativeModule = requireNativeModule('ExpoPushTokenManager');
} catch (e) {
  nativeModule = {
    addListener: () => ({ remove: () => {} }),
    removeListeners: () => {},
    getDevicePushTokenAsync: () => Promise.resolve('expo-go-mock-token'),
  };
}
export default nativeModule;
`;
    fs.writeFileSync(pushTokenModPath, safePushTokenContent, 'utf8');
    console.log('✅ Patched PushTokenManager.native.js for Expo Go');
  }

  // 5. Patch ServerRegistrationModule.native.js (guard against missing native module in Expo Go)
  const serverRegModPath = path.join(baseDir, 'ServerRegistrationModule.native.js');
  if (fs.existsSync(serverRegModPath)) {
    const safeServerRegContent = `import { requireNativeModule } from 'expo-modules-core';
let nativeModule = null;
try {
  nativeModule = requireNativeModule('NotificationsServerRegistrationModule');
} catch (e) {
  nativeModule = {};
}
export default nativeModule;
`;
    fs.writeFileSync(serverRegModPath, safeServerRegContent, 'utf8');
    console.log('✅ Patched ServerRegistrationModule.native.js for Expo Go');
  }

} catch (err) {
  console.error('Failed to patch expo-notifications:', err);
}
