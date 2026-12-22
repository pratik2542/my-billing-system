/**
 * scripts/build-android.cjs
 * ─────────────────────────────────────────────────────────────────────────────
 * Builds the React web app, syncs Capacitor Android, and compiles the signed
 * Google Play Store App Bundle (.aab) ready for Play Console publishing.
 *
 * Output:
 *   - release/Universal-Billing-System-v<androidVersion>-playstore.aab
 * ─────────────────────────────────────────────────────────────────────────────
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.androidVersion || '1.0.0';
const versionCode = Number(pkg.androidVersionCode) || 1;

const isWin = process.platform === 'win32';
const JAVA_HOME = process.env.JAVA_HOME || (isWin ? '' : '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home');
const FALLBACK_JDK = isWin ? '' : '/opt/homebrew/opt/openjdk@21';
const resolvedJavaHome = (JAVA_HOME && fs.existsSync(JAVA_HOME))
  ? JAVA_HOME
  : ((FALLBACK_JDK && fs.existsSync(FALLBACK_JDK)) ? FALLBACK_JDK : process.env.JAVA_HOME);

const winSdkDefault = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '';
const ANDROID_HOME = process.env.ANDROID_HOME || (isWin ? winSdkDefault : '/opt/homebrew/share/android-commandlinetools');

const pathSep = isWin ? ';' : ':';
const env = {
  ...process.env,
  ...(resolvedJavaHome ? { JAVA_HOME: resolvedJavaHome, PATH: `${path.join(resolvedJavaHome, 'bin')}${pathSep}${process.env.PATH}` } : {}),
  ...(ANDROID_HOME && fs.existsSync(ANDROID_HOME) ? { ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME } : {}),
};

function run(cmd, cwd = ROOT) {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { cwd, env, stdio: 'inherit' });
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

(function main() {
  console.log(`\n📱 Building Play Store Bundle (AAB) v${version} (versionCode ${versionCode})...`);

  // Ensure android/local.properties points to SDK if present (use forward slashes for Gradle on Windows)
  if (ANDROID_HOME && fs.existsSync(ANDROID_HOME)) {
    const gradleSdkDir = ANDROID_HOME.replace(/\\/g, '/');
    fs.writeFileSync(path.join(ROOT, 'android', 'local.properties'), `sdk.dir=${gradleSdkDir}\n`);
  }

  // Remove any leftover public/downloads APK files
  const publicDownloadsDir = path.join(ROOT, 'public', 'downloads');
  if (fs.existsSync(publicDownloadsDir)) {
    fs.rmSync(publicDownloadsDir, { recursive: true, force: true });
  }

  // 1. Build web app bundle
  run('npm run build');

  // 2. Sync Capacitor Android assets
  run('npx cap sync android');

  // 3. Build signed Play Store AAB only
  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  run(`${gradlew} clean bundleRelease`, path.join(ROOT, 'android'));

  const builtAab = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
  if (!fs.existsSync(builtAab)) {
    throw new Error(`Expected Play Store AAB not found at: ${builtAab}`);
  }

  const releaseDir = path.join(ROOT, 'release');
  fs.mkdirSync(releaseDir, { recursive: true });

  const aabFileName = `Universal-Billing-System-v${version}-playstore.aab`;
  const releaseAabDest = path.join(releaseDir, aabFileName);
  fs.copyFileSync(builtAab, releaseAabDest);

  const aabSize = fs.statSync(releaseAabDest).size;
  console.log('\n✅ Google Play Store Build Complete!');
  console.log(`   • Version     : v${version} (versionCode: ${versionCode})`);
  console.log(`   • Play Store AAB: release/${aabFileName} (${formatBytes(aabSize)})\n`);
})();
