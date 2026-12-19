# Aavanam Mobile App (React Native + Expo + Firebase)

Standalone Android app connected directly to **Firebase Auth & Cloud Firestore** using `firebase-config.json`. **No Supabase keys or separate backend server needed.**

## 1. Run in VS Code with Expo Go (Fastest)

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on your Android phone.

## 2. Build an `.apk` from VS Code Terminal (Cloud — No Android Studio)

```bash
cd mobile
npm install -g eas-cli
eas login
eas init
eas build --platform android --profile preview
```

Expo builds your signed `.apk` in the cloud and gives you a direct download link.

## 3. Build an `.apk` Locally in VS Code (Requires Java 17 + Android SDK)

```bash
cd mobile
npm install
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```

On Windows PowerShell use: `.\gradlew.bat assembleRelease`

Your installable APK will be saved at:
`mobile/android/app/build/outputs/apk/release/app-release.apk`

## 4. Build an `.apk` in GitHub Actions (Zero Local Setup & Zero Secrets)

Push this repo to GitHub → open **Actions → Build Android APK → Run workflow** → download **`aavanam-android-apk`** from Artifacts.
