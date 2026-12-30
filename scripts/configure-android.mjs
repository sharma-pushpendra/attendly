import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
const mainActivityPath = path.join(
  root,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'pushpendra',
  'attendly',
  'MainActivity.java'
);

if (!fs.existsSync(androidRes)) {
  console.error('Android project not found at', androidRes);
  process.exit(1);
}

// 1. Patch MainActivity.java to hide the Android status / notification bar on open
//    so it never overlaps the Attendly header, while allowing swipe-down to peek.
const mainActivityCode = `package com.pushpendra.attendly;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    hideSystemStatusBar();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) {
      hideSystemStatusBar();
    }
  }

  private void hideSystemStatusBar() {
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    WindowInsetsControllerCompat controller =
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    if (controller != null) {
      controller.setSystemBarsBehavior(
          WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      );
      controller.hide(WindowInsetsCompat.Type.statusBars());
    }
  }
}
`;

fs.mkdirSync(path.dirname(mainActivityPath), { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivityCode, 'utf8');
console.log('Patched MainActivity.java for fullscreen status-bar hiding.');

// 2. Patch styles.xml so the splash & main theme also start fullscreen cleanly
const stylesPath = path.join(androidRes, 'values', 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let stylesXml = fs.readFileSync(stylesPath, 'utf8');
  if (!stylesXml.includes('android:windowFullscreen')) {
    stylesXml = stylesXml.replace(
      /<style name="AppTheme\.NoActionBar"[^>]*>/,
      `$&\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>`
    );
    fs.writeFileSync(stylesPath, stylesXml, 'utf8');
    console.log('Patched styles.xml for fullscreen + cutout support.');
  }
}

// 3. Copy custom Attendly app icons into Android mipmap-* folders
const iconSrcRoot = path.join(root, 'public', 'android-icons');
if (fs.existsSync(iconSrcRoot)) {
  const densities = fs.readdirSync(iconSrcRoot);
  for (const density of densities) {
    const srcDir = path.join(iconSrcRoot, density);
    if (!fs.statSync(srcDir).isDirectory()) continue;
    const dstDir = path.join(androidRes, density);
    fs.mkdirSync(dstDir, { recursive: true });
    for (const file of fs.readdirSync(srcDir)) {
      fs.copyFileSync(path.join(srcDir, file), path.join(dstDir, file));
    }
  }

  // Update adaptive icon background color to match our emerald-teal icon
  const bgXmlPath = path.join(androidRes, 'values', 'ic_launcher_background.xml');
  const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#1E5C54</color>
</resources>
`;
  fs.writeFileSync(bgXmlPath, bgXml, 'utf8');
  console.log('Copied custom Attendly launcher icons into Android res/.');
}

// 4. Ensure Android 13+ POST_NOTIFICATIONS permission is declared in AndroidManifest.xml
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifestXml = fs.readFileSync(manifestPath, 'utf8');
  if (!manifestXml.includes('android.permission.POST_NOTIFICATIONS')) {
    manifestXml = manifestXml.replace(
      '<application',
      '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application'
    );
    fs.writeFileSync(manifestPath, manifestXml, 'utf8');
    console.log('Added POST_NOTIFICATIONS permission to AndroidManifest.xml.');
  }
}
