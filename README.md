# PDFy

A focused React Native PDF toolkit. Core features:

- **View PDF** — open and read any PDF. If the file is password protected, PDFy
  prompts for the password inline and, once opened, offers a **Remove password**
  action that saves a decrypted copy.
- **Unlock PDF** — pick a locked PDF, enter the password, and save an unlocked
  copy (Downloads or share sheet).
- **Merge PDF** — combine multiple PDFs into one (reorder before merging).
- **Split PDF** — extract a page range into a new PDF.

## Tech stack

- React Native 0.86 (TypeScript)
- [`react-native-pdf`](https://www.npmjs.com/package/react-native-pdf) — native
  viewer with password support
- [`pdf-lib`](https://www.npmjs.com/package/pdf-lib) — merge / split / unlock
- `react-native-fs`, `react-native-share`, `@react-native-documents/picker`
- `@react-navigation/native` + native-stack

## Project structure

```
src/
  components/   Reusable UI (buttons, inputs, cards, dialogs, PasswordModal)
  navigation/   Native-stack navigator
  screens/      Home, Viewer, Unlock, Merge, Split
  services/     fileService (fs + permissions), pdfService (pdf-lib ops)
  theme/        Colors
  types/        Navigation + shared types
```

## Getting started

> Requires Node >= 20. If you use nvm: `nvm use 20`.

```sh
# Install JS deps
npm install

# Start Metro
npm start

# Android (device/emulator running)
npm run android

# iOS (macOS + CocoaPods required)
cd ios && bundle install && bundle exec pod install && cd ..
npm run ios
```

## Notes

- **Android permissions** are requested at runtime; the manifest declares
  `READ_EXTERNAL_STORAGE` (maxSdkVersion 32) and `WRITE_EXTERNAL_STORAGE`
  (maxSdkVersion 29). Android 13+ uses scoped media access.
- **iOS** needs `pod install` before the first build (not run in this
  environment — CocoaPods is not installed here).
- Password removal is handled by `pdf-lib`. It supports standard-encrypted
  PDFs; some PDFs using unusual encryption handlers may not be decryptable.
