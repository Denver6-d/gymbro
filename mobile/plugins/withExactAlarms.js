/**
 * Local Expo config plugin (no package to install): lets the rest-timer notification fire
 * exactly on time on every Android version.
 *
 *  - Android 13+ (API 33+): USE_EXACT_ALARM — granted automatically at install. Allowed for this
 *    app because it is installed directly as an APK, not published on Google Play (Play restricts
 *    this permission to alarm/calendar apps).
 *  - Android 12 / 12L (API 31–32): SCHEDULE_EXACT_ALARM, limited with maxSdkVersion="32" so it
 *    is not requested on newer versions where USE_EXACT_ALARM applies.
 *  - Android 11 and below need no permission for exact alarms.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const PERMISSIONS = [
  { $: { 'android:name': 'android.permission.SCHEDULE_EXACT_ALARM', 'android:maxSdkVersion': '32' } },
  { $: { 'android:name': 'android.permission.USE_EXACT_ALARM' } },
];

module.exports = function withExactAlarms(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const names = new Set(PERMISSIONS.map((p) => p.$['android:name']));
    // Replace any earlier declaration of these two, so the attributes above always win.
    const kept = (manifest['uses-permission'] ?? []).filter((p) => !names.has(p.$?.['android:name']));
    manifest['uses-permission'] = [...kept, ...PERMISSIONS];
    return cfg;
  });
};
