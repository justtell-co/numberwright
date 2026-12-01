#!/usr/bin/env node
/**
 * Builds the signed Android App Bundle (.aab) for Google Play.
 *
 *   npm run release:android
 *
 * 1. Reads the real AdMob IDs from .env.release (git-ignored; copy .env.release.example).
 *    Expo doesn't load that file by itself (SDK 58 only loads .env, .env.local and the
 *    .env.development / .env.production variants), so everyday and test builds keep test ads.
 * 2. Checks the upload key is configured in Gradle properties (see plugins/withAndroidReleaseSigning.js).
 * 3. Runs a clean prebuild and `gradlew bundleRelease` with those IDs in the environment.
 * 4. Confirms the bundle is signed with the upload key, not the debug key, and copies it to
 *    dist/numberwright-<version>-<versionCode>.aab.
 * 5. Runs a clean prebuild again without the real IDs, so android/ goes back to test ads and later
 *    development builds can't serve real ads. This also runs if the Gradle build fails.
 *
 * Bump android.versionCode in app.config.ts before each upload; Play rejects a repeated number.
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env.release');
const REQUIRED = ['ADMOB_ANDROID_APP_ID', 'EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID'];
const SIGNING_PREFIX = 'NUMBERWRIGHT_UPLOAD';
const GOOGLE_SAMPLE_PUBLISHER = 'ca-app-pub-3940256099942544';
const AAB = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
const DIST = path.join(ROOT, 'dist');
const PREBUILD = ['expo', 'prebuild', '--platform', 'android', '--clean'];

// Set once android/ holds the real IDs; fail() then puts the test IDs back before exiting.
let restoreEnv = null;

function fail(message) {
  console.error(`\nrelease:android: ${message}\n`);
  if (restoreEnv) restoreTestIds();
  process.exit(1);
}

/** Regenerates android/ without the real AdMob IDs, so app.config.ts falls back to Google's test IDs. */
function restoreTestIds() {
  const env = restoreEnv;
  restoreEnv = null;
  console.log(`\n> npx ${PREBUILD.join(' ')}   (back to test ad IDs)`);
  const result = spawnSync('npx', PREBUILD, { cwd: ROOT, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) {
    console.error(
      '\nrelease:android: could not regenerate android/ with test IDs, so it still has the real AdMob app ID.\n' +
        `Run \`npx ${PREBUILD.join(' ')}\` before the next development build.\n`,
    );
    process.exitCode = 1;
  }
}

/** Minimal KEY=value parser (also used for gradle.properties); ignores blanks and # comments. */
function readProperties(file) {
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_.]+)\s*[=:]\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#')) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function run(cmd, args, options) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...options });
  if (result.status !== 0) fail(`${cmd} ${args.join(' ')} failed (exit ${result.status}).`);
}

// 1. AdMob IDs.
if (!fs.existsSync(ENV_FILE)) {
  fail('.env.release not found. Copy .env.release.example to .env.release and fill in the AdMob IDs.');
}
const releaseEnv = readProperties(ENV_FILE);
for (const name of REQUIRED) {
  const value = releaseEnv[name];
  if (!value || value.startsWith('REPLACE_WITH_')) fail(`${name} is not set in .env.release.`);
  if (value.startsWith(GOOGLE_SAMPLE_PUBLISHER)) fail(`${name} is Google's test ID. Use the real ID from AdMob.`);
}

// 2. Upload key.
const gradleHome = process.env.GRADLE_USER_HOME || path.join(os.homedir(), '.gradle');
const gradleProps = path.join(gradleHome, 'gradle.properties');
const signing = fs.existsSync(gradleProps) ? readProperties(gradleProps) : {};
for (const suffix of ['STORE_FILE', 'STORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD']) {
  const name = `${SIGNING_PREFIX}_${suffix}`;
  if (!signing[name] && !process.env[`ORG_GRADLE_PROJECT_${name}`]) {
    fail(`${name} is not set in ${gradleProps}. See docs/build/release-build.md.`);
  }
}
const storeFile = signing[`${SIGNING_PREFIX}_STORE_FILE`] || process.env[`ORG_GRADLE_PROJECT_${SIGNING_PREFIX}_STORE_FILE`];
if (!fs.existsSync(storeFile)) fail(`The upload keystore ${storeFile} does not exist.`);

// 3. Build.
// Pass on only filled-in values: the iOS lines may still be placeholders for an Android release,
// and app.config.ts rejects any placeholder it sees.
const filled = Object.fromEntries(Object.entries(releaseEnv).filter(([, v]) => v && !v.startsWith('REPLACE_WITH_')));
const env = { ...process.env, ...filled };
// The restore prebuild drops every .env.release key, even ones the shell exported itself.
restoreEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !(key in releaseEnv)));
run('npx', PREBUILD, { cwd: ROOT, env });
// Full path: Windows doesn't always search the working directory for commands.
const gradlew = path.join(ROOT, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
// --no-daemon: a running daemon could have been started without these environment variables.
run(gradlew, ['bundleRelease', '--no-daemon'], { cwd: path.join(ROOT, 'android'), env });

// 4. Check the signature.
if (!fs.existsSync(AAB)) fail(`Expected bundle not found at ${AAB}.`);
const cert = spawnSync('keytool', ['-printcert', '-jarfile', AAB], { encoding: 'utf8', shell: process.platform === 'win32' });
const certText = `${cert.stdout ?? ''}${cert.stderr ?? ''}`;
if (/CN=Android Debug/.test(certText)) fail('The bundle is signed with the debug key. Check the signing properties.');
const sha256 = certText.match(/SHA256:\s*([0-9A-F:]+)/);

const versionCode = spawnSync('npx', ['expo', 'config', '--json'], { cwd: ROOT, env, encoding: 'utf8', shell: process.platform === 'win32' });
let version = '';
let fileName = 'numberwright-release.aab';
try {
  const cfg = JSON.parse(versionCode.stdout);
  version = ` (version ${cfg.version}, versionCode ${cfg.android?.versionCode})`;
  fileName = `numberwright-${cfg.version}-${cfg.android?.versionCode}.aab`;
} catch {
  // The version only names the file.
}

// 5. Keep the bundle, then put android/ back on test IDs (the clean prebuild deletes android/app/build).
fs.mkdirSync(DIST, { recursive: true });
const output = path.join(DIST, fileName);
fs.copyFileSync(AAB, output);
restoreTestIds();

console.log(`\nSigned bundle${version}:\n  ${output}`);
if (sha256) console.log(`Upload key SHA-256: ${sha256[1]}`);
console.log('android/ has been regenerated with test ad IDs.');
console.log('Upload it in Play Console (Test and release → Testing → Internal testing → Create new release).\n');
