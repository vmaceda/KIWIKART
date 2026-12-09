/**
 * Automated audit for Google Play Product Requirements:
 * - Target API & SDK compliance
 * - DEX / R8 code & resource shrinking
 * - Edge-to-Edge display support
 * - Manifest & permission hygiene
 * - Runtime memory & lifecycle trimming
 * - Built asset / bitmap / bundle size budgets
 */
import fs from 'node:fs';
import path from 'node:path';

export interface PlayCheckResult {
  id: string;
  passed: boolean;
  detail: string;
}

export interface PlayAuditReport {
  checks: PlayCheckResult[];
  failures: PlayCheckResult[];
}

function readText(rootDir: string, relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

export function auditPlayRequirements(rootDir: string, checkDist = true): PlayAuditReport {
  const checks: PlayCheckResult[] = [];
  const add = (id: string, passed: boolean, detail: string) => checks.push({ id, passed, detail });

  // 1. Target & Compile SDK versions
  const varsGradle = readText(rootDir, 'android/variables.gradle');
  const minSdk = Number(varsGradle.match(/minSdkVersion\s*=\s*(\d+)/)?.[1] ?? 0);
  const compileSdk = Number(varsGradle.match(/compileSdkVersion\s*=\s*(\d+)/)?.[1] ?? 0);
  const targetSdk = Number(varsGradle.match(/targetSdkVersion\s*=\s*(\d+)/)?.[1] ?? 0);
  add('sdk:min', minSdk >= 24, `minSdkVersion=${minSdk} (expected >= 24)`);
  add('sdk:compile', compileSdk >= 35, `compileSdkVersion=${compileSdk} (expected >= 35)`);
  add('sdk:target', targetSdk >= 35, `targetSdkVersion=${targetSdk} (expected >= 35)`);

  // 2. DEX/R8 shrinking & resource optimization
  const appGradle = readText(rootDir, 'android/app/build.gradle');
  add('gradle:targetSdk', /targetSdk\s*=?\s*rootProject\.ext\.targetSdkVersion/.test(appGradle), 'defaultConfig sets targetSdk');
  add('gradle:minify', /minifyEnabled\s+true/.test(appGradle), 'release build enables R8 minifyEnabled');
  add('gradle:shrinkResources', /shrinkResources\s+true/.test(appGradle), 'release build enables shrinkResources');

  const proguard = readText(rootDir, 'android/app/proguard-rules.pro');
  add(
    'proguard:lineNumbers',
    /^-keepattributes\s+SourceFile,LineNumberTable/m.test(proguard),
    'proguard-rules.pro preserves SourceFile,LineNumberTable for symbolicated traces',
  );

  // 3. Edge-to-edge display
  const mainActivity = readText(rootDir, 'android/app/src/main/java/nz/co/kiwikart/app/MainActivity.java');
  add('ui:edgeToEdge', /EdgeToEdge\.enable\(this\)/.test(mainActivity), 'MainActivity enables EdgeToEdge');

  // 4. Manifest & permissions hygiene
  const manifest = readText(rootDir, 'android/app/src/main/AndroidManifest.xml');
  add('manifest:exported', /android:exported="true"/.test(manifest), 'launcher activity declares android:exported="true"');
  const dangerousPerms = [
    'READ_EXTERNAL_STORAGE',
    'WRITE_EXTERNAL_STORAGE',
    'ACCESS_FINE_LOCATION',
    'CAMERA',
    'RECORD_AUDIO',
  ];
  const foundDangerous = dangerousPerms.filter((p) => manifest.includes(p));
  add(
    'manifest:minimalPermissions',
    foundDangerous.length === 0,
    foundDangerous.length === 0 ? 'no unnecessary dangerous permissions' : `unexpected permissions: ${foundDangerous.join(', ')}`,
  );

  // 5. Runtime memory & lifecycle optimization
  const sceneTs = readText(rootDir, 'src/render/scene.ts');
  add('memory:pixelRatioCap', /setPixelRatio\(Math\.min\(window\.devicePixelRatio,\s*1\.5\)\)/.test(sceneTs), 'WebGL pixelRatio capped at 1.5');
  add('memory:trimMemory', /trimMemory\(\)/.test(sceneTs) && /renderLists\.dispose\(\)/.test(sceneTs), 'SceneBundle exposes trimMemory() disposing renderLists');

  const appTs = readText(rootDir, 'src/app.ts');
  add(
    'lifecycle:backgroundTrim',
    /visibilityState\s*===\s*'hidden'/.test(appTs) && /trimMemory\(\)/.test(appTs) && /pagehide/.test(appTs),
    'App pauses audio/session and trims GPU memory on visibilitychange(hidden) and pagehide',
  );

  // 6. Built dist/ asset & bundle memory budget
  const distDir = path.join(rootDir, 'dist');
  if (checkDist && fs.existsSync(distDir)) {
    const files = walkFiles(distDir);
    const nonMapFiles = files.filter((f) => !f.endsWith('.map'));
    const nonMapBytes = nonMapFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);
    const oversizedNonAudio: string[] = [];
    const oversizedAudio: string[] = [];
    for (const f of nonMapFiles) {
      const size = fs.statSync(f).size;
      const isAudio = /\.(mp3|ogg|wav|m4a)$/i.test(f);
      if (isAudio) {
        if (size > 5 * 1024 * 1024) {
          oversizedAudio.push(`${path.relative(distDir, f)} (${(size / (1024 * 1024)).toFixed(2)} MB)`);
        }
      } else if (size > 2 * 1024 * 1024) {
        oversizedNonAudio.push(`${path.relative(distDir, f)} (${(size / (1024 * 1024)).toFixed(2)} MB)`);
      }
    }
    add('budget:distTotal', nonMapBytes <= 50 * 1024 * 1024, `dist non-map size ${(nonMapBytes / (1024 * 1024)).toFixed(2)} MB <= 50 MB`);
    add(
      'budget:codeAndBitmaps',
      oversizedNonAudio.length === 0,
      oversizedNonAudio.length === 0 ? 'all JS/image assets <= 2 MB' : `oversized: ${oversizedNonAudio.join(', ')}`,
    );
    add(
      'budget:streamedAudio',
      oversizedAudio.length === 0,
      oversizedAudio.length === 0 ? 'all audio tracks <= 5 MB' : `oversized: ${oversizedAudio.join(', ')}`,
    );
  }

  return { checks, failures: checks.filter((c) => !c.passed) };
}
