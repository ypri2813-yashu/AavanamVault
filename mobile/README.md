# Aavanam Mobile App (React Native + Expo)

Independent Android mobile frontend for the Aavanam Family Document Vault.

## Run in Expo Go (Development)

```bash
cd mobile
cp .env.example .env
# Fill in EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, and EXPO_PUBLIC_API_BASE_URL
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on Android.

## Build an Android `.apk` (No Android Studio Required)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
```

See `/DEPLOYMENT.md` for full Supabase, Render, GitHub, and EAS Build instructions and free-tier limits.
