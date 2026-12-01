const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @generated withAndroidReleaseSigning';

/**
 * Signs release builds with the app's own upload key instead of the debug keystore.
 *
 * The key never lives in the repo. Its location and passwords are Gradle properties, normally in
 * the user's ~/.gradle/gradle.properties (or ORG_GRADLE_PROJECT_<NAME> environment variables):
 *
 *   NUMBERWRIGHT_UPLOAD_STORE_FILE=C:/Users/me/keystores/numberwright-upload.jks
 *   NUMBERWRIGHT_UPLOAD_STORE_PASSWORD=...
 *   NUMBERWRIGHT_UPLOAD_KEY_ALIAS=upload
 *   NUMBERWRIGHT_UPLOAD_KEY_PASSWORD=...
 *
 * When NUMBERWRIGHT_UPLOAD_STORE_FILE isn't set, release builds fall back to the debug keystore
 * (fine for testing on a device; Google Play rejects those). scripts/release-android.js refuses
 * to build a store bundle without the key.
 *
 * Options: { prefix?: "NUMBERWRIGHT_UPLOAD" }
 */
module.exports = function withAndroidReleaseSigning(config, { prefix = 'NUMBERWRIGHT_UPLOAD' } = {}) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withAndroidReleaseSigning: expected a Groovy app/build.gradle');
    }
    let contents = cfg.modResults.contents;
    if (contents.includes(MARKER)) return cfg; // already applied (prebuild without --clean)

    const prop = (name) => `findProperty('${prefix}_${name}')`;
    const signingBlock = [
      `        ${MARKER}`,
      '        release {',
      `            if (${prop('STORE_FILE')}) {`,
      `                storeFile file(${prop('STORE_FILE')})`,
      `                storePassword ${prop('STORE_PASSWORD')}`,
      `                keyAlias ${prop('KEY_ALIAS')}`,
      `                keyPassword ${prop('KEY_PASSWORD')}`,
      '            }',
      '        }',
    ].join('\n');

    // 1. Add a release signing config next to the template's debug one.
    if (!/^ {4}signingConfigs \{$/m.test(contents)) {
      throw new Error('withAndroidReleaseSigning: could not find signingConfigs { } in app/build.gradle');
    }
    contents = contents.replace(/^ {4}signingConfigs \{$/m, `    signingConfigs {\n${signingBlock}`);

    // 2. Point the release build type at it (the template signs release with the debug key).
    const releaseType = /(^ {4}buildTypes \{[\s\S]*?^ {8}release \{[\s\S]*?)signingConfig signingConfigs\.debug/m;
    if (!releaseType.test(contents)) {
      throw new Error('withAndroidReleaseSigning: could not find the release build type signingConfig');
    }
    contents = contents.replace(
      releaseType,
      `$1${MARKER}\n            signingConfig ${prop('STORE_FILE')} ? signingConfigs.release : signingConfigs.debug`,
    );

    cfg.modResults.contents = contents;
    return cfg;
  });
};
