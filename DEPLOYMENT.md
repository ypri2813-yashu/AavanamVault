# Aavanam — Firebase & Android APK Guide

Aavanam now uses **Firebase Authentication & Cloud Firestore** directly across both the **Web PWA** (`/src/`) and the **Android Mobile App** (`/mobile/`), plus optional **keyless Firebase Auth** in the **Spring Boot backend** (`/backend/`).

You do **not** need Supabase keys, a service-account JSON file, or a separate backend server to run the app.

---

## Project Structure

```text
.
├── firebase-applet-config.json          # Existing public Firebase config (used by Web PWA)
├── firestore.rules                      # Firestore security rules (owner-only access)
├── .github/workflows/build-android-apk.yml  # Zero-secret GitHub Actions APK builder
├── mobile/                              # Standalone React Native + Expo Android app
│   ├── firebase-config.json             # Same public Firebase config (works out of the box)
│   ├── App.js                           # 4-tab app + Firebase Auth + email verification check
│   ├── app.json                         # Android package com.aavanam.vault
│   ├── eas.json                         # Cloud APK build profiles
│   ├── metro.config.js                  # Firebase JS SDK Metro config
│   ├── package.json
│   └── src/
│       ├── lib/firebase.js              # Firebase Auth (AsyncStorage) + named Firestore DB
│       ├── services/vaultApi.js         # Direct Firestore CRUD + local device file storage
│       ├── screens/                     # AuthScreen, HomeScreen, FamilyScreen, DocumentsScreen, AccountScreen
│       └── components/                  # AddMemberModal, UploadDocumentModal, DocumentViewerModal
└── backend/                             # Optional Java 21 Spring Boot REST API
    ├── Dockerfile                       # Multi-stage Java 21 build
    ├── pom.xml                          # Uses Spring OAuth2 Resource Server (no firebase-admin key!)
    └── src/main/java/com/aavanam/vault/
        └── security/FirebaseAuthFilter.java  # Verifies Firebase ID tokens via Google public JWKS
```

---

## Yes — You Can Run It in VS Code to Get the `.apk`

Open the project folder in **VS Code**, open the integrated terminal (`Ctrl + ~`), and choose whichever method fits your laptop best:

### Option A: Build the `.apk` from VS Code using Expo Cloud (Easiest — No Android Studio)
1. Install dependencies:
   ```bash
   cd mobile
   npm install
   ```
2. Build in the cloud:
   ```bash
   npm install -g eas-cli
   eas login
   eas init
   eas build --platform android --profile preview
   ```
3. When it finishes, Expo prints a **download URL / QR code** for your installable `.apk`.

### Option B: Build the `.apk` Directly on Your Own Laptop in VS Code
Requires **Node.js 20+**, **Java 17 (Temurin)**, and **Android SDK** (`ANDROID_HOME` set via Android Studio or command-line tools).
```bash
cd mobile
npm install
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```
*(On Windows PowerShell, run `.\gradlew.bat assembleRelease` instead.)*

Your APK file will be generated at:
```text
mobile/android/app/build/outputs/apk/release/app-release.apk
```
Copy `app-release.apk` to your Android phone and tap it to install.

### Option C: Preview Instantly on Your Phone from VS Code (Expo Go)
```bash
cd mobile
npm install
npx expo start
```
Scan the QR code with the **Expo Go** app on Android.

### Option D: One-Click GitHub Actions APK Build (No Local SDK, No Secrets)
1. Push this repository to GitHub.
2. Open **Actions → Build Android APK → Run workflow**.
3. Wait for the green checkmark, then download **`aavanam-android-apk`** from **Artifacts** and install `app-release.apk` on your phone.
   - **Direct Android APK Download URL**: `PENDING — paste your GitHub release or EAS APK download link here after running the build`

---

## Notes on Firebase Sign-In & Files

- **Google Sign-In**: Enabled on this Firebase project (`gen-lang-client-0725714018`). If you build a standalone APK for Google Sign-In on Android, register your app's SHA-1 fingerprint and Android OAuth Client ID in Google Cloud / Firebase Console (optional `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` in `mobile/.env`).
- **Email/Password Sign-In**: To use email/password on mobile, enable **Email/Password** in **Firebase Console → Authentication → Sign-in method**. Users verify their email once via the link sent by Firebase (`firestore.rules` requires verified emails).
- **Document Files**: Family member lists and document metadata sync across devices through **Cloud Firestore**. Attached PDF/JPG/PNG files are stored locally on the device (`IndexedDB` on Web, `FileSystem.documentDirectory` on Android) so you do **not** hit Firebase Storage billing.

---

## Optional: Run the Spring Boot Backend (No Service-Account Key Required)

The Spring Boot backend in `/backend/` verifies Firebase ID tokens using Google's public JWKS endpoint (`FIREBASE_PROJECT_ID=gen-lang-client-0725714018`) — no JSON service-account key is needed.
```bash
cd backend
mvn spring-boot:run
```
It starts on `http://localhost:8080` with an embedded H2 database (`./data/aavanam`) and inert `.vaultbin` file storage (`./uploads`).
