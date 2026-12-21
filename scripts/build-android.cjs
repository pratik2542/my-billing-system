/**
 * scripts/build-android.cjs
 * ─────────────────────────────────────────────────────────────────────────────
 * Builds the React web app (with .env Firebase config), syncs Capacitor Android,
 * compiles BOTH:
 *   1. Signed Release APK (for direct download/testing from Admin Console)
 *   2. Signed Release AAB (Android App Bundle for Google Play Store upload)
 *
 * Outputs:
 *   - public/downloads/universal-billing-system.apk
 *   - public/downloads/apk-meta.json
 *   - release/Universal-Billing-System-v<version>.apk
 *   - release/Universal-Billing-System-v<version>-playstore.aab
 * ─────────────────────────────────────────────────────────────────────────────
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.version || '1.0.12';
const parts = version.split('.').map((n) => parseInt(n, 10) || 0);
const versionCode = parts.length >= 3 ? parts[0] * 10000 + parts[1] * 100 + parts[2] : 10012;

const JAVA_HOME = process.env.JAVA_HOME || '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home';
const FALLBACK_JDK = '/opt/homebrew/opt/openjdk@21';
const resolvedJavaHome = fs.existsSync(JAVA_HOME) ? JAVA_HOME : (fs.existsSync(FALLBACK_JDK) ? FALLBACK_JDK : process.env.JAVA_HOME);

const ANDROID_HOME = process.env.ANDROID_HOME || '/opt/homebrew/share/android-commandlinetools';

const env = {
  ...process.env,
  ...(resolvedJavaHome ? { JAVA_HOME: resolvedJavaHome, PATH: `${resolvedJavaHome}/bin:${process.env.PATH}` } : {}),
  ...(fs.existsSync(ANDROID_HOME) ? { ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME } : {}),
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
  console.log(`\n📱 Building Universal Billing System Android v${version} (Build ${versionCode})...`);

  // Ensure android/local.properties points to SDK if present
  if (fs.existsSync(ANDROID_HOME)) {
    fs.writeFileSync(path.join(ROOT, 'android', 'local.properties'), `sdk.dir=${ANDROID_HOME}\n`);
  }

  // 1. Build web app bundle
  run('npm run build');

  // Remove any previously generated APK from dist/downloads so the APK never bundles itself
  const distDownloadsDir = path.join(ROOT, 'dist', 'downloads');
  if (fs.existsSync(distDownloadsDir)) {
    for (const f of fs.readdirSync(distDownloadsDir)) {
      if (f.endsWith('.apk') || f.endsWith('.aab')) {
        fs.unlinkSync(path.join(distDownloadsDir, f));
      }
    }
  }

  // 2. Sync Capacitor Android assets
  run('npx cap sync android');

  // 3. Build signed APK and Play Store AAB
  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  run(`${gradlew} assembleRelease bundleRelease`, path.join(ROOT, 'android'));

  const builtApk = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  const builtAab = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');

  if (!fs.existsSync(builtApk)) {
    throw new Error(`Expected APK not found at: ${builtApk}`);
  }
  if (!fs.existsSync(builtAab)) {
    throw new Error(`Expected Play Store AAB not found at: ${builtAab}`);
  }

  const publicDownloadsDir = path.join(ROOT, 'public', 'downloads');
  const releaseDir = path.join(ROOT, 'release');
  fs.mkdirSync(publicDownloadsDir, { recursive: true });
  fs.mkdirSync(releaseDir, { recursive: true });

  const apkFileName = `Universal-Billing-System-v${version}.apk`;
  const aabFileName = `Universal-Billing-System-v${version}-playstore.aab`;

  const publicApkDest = path.join(publicDownloadsDir, 'universal-billing-system.apk');
  const releaseApkDest = path.join(releaseDir, apkFileName);
  const releaseAabDest = path.join(releaseDir, aabFileName);

  fs.copyFileSync(builtApk, publicApkDest);
  fs.copyFileSync(builtApk, releaseApkDest);
  fs.copyFileSync(builtAab, releaseAabDest);

  const apkSize = fs.statSync(publicApkDest).size;
  const aabSize = fs.statSync(releaseAabDest).size;

  const meta = {
    version,
    versionCode,
    fileName: apkFileName,
    aabFileName,
    packageId: 'com.universal.billingsystem',
    sizeBytes: apkSize,
    sizeFormatted: formatBytes(apkSize),
    aabSizeFormatted: formatBytes(aabSize),
    builtAt: new Date().toISOString(),
    downloadPath: '/downloads/universal-billing-system.apk',
  };

  fs.writeFileSync(path.join(publicDownloadsDir, 'apk-meta.json'), JSON.stringify(meta, null, 2));

  // 4. Rebuild dist/ so local dist/ includes updated apk-meta.json and universal-billing-system.apk
  run('npm run build');

  console.log('\n✅ Android Build Complete!');
  console.log(`   • Admin Console APK : public/downloads/universal-billing-system.apk (${meta.sizeFormatted})`);
  console.log(`   • Release APK       : release/${apkFileName} (${meta.sizeFormatted})`);
  console.log(`   • Play Store AAB    : release/${aabFileName} (${meta.aabSizeFormatted})\n`);
})();
