# Attendly — Android APK Build Guide

Is upgraded project mein naya tactile UI, micro-interactions, sound/haptic feedback, aur Android APK build setup dono included hain.

## Option 1: Sabse Aasaan Tarika — GitHub Actions (No Android Studio Needed!)
Is tarike se aapko apne laptop par Android Studio ya Android SDK install nahi karna padega:

1. GitHub par ek naya (public ya private) repository banao.
2. Is `attendly` folder ki saari files (including `.github/workflows/build-apk.yml`) us repo mein upload / push kar do.
3. Repo ke **Actions** tab mein jao → **Build Attendly Android APK** automatically run ho jayega (ya **Run workflow** click karo).
4. ~2–3 minute baad run complete hone par niche **Artifacts** section mein **`Attendly-Android-APK`** milega.
5. Download karke unzip karo — andar `app-debug.apk` milegi. Ise kisi bhi Android phone mein transfer karke install kar lo!

## Option 2: Apne Windows Laptop Par Local APK Banana
Agar aapke laptop par **Node.js**, **Java 17/21**, aur **Android Studio (Android SDK)** installed hai:

1. `attendly` folder mein `build-apk.bat` par double-click karo (ya terminal mein chalao).
2. Build complete hone par APK yahan milegi:
   `android\app\build\outputs\apk\debug\app-debug.apk`

## Option 3: Instant Mobile App (Without APK — PWA)
1. Apne PC par `npm install && npm run build` chalao aur `dist/` ko Vercel / Netlify / GitHub Pages par free deploy karo.
2. Android Chrome mein link kholo → **⋮ → Install app / Add to Home screen**.
3. Yeh offline bilkul native app jaisa chalega!
