# PDFy

PDFy is an offline-first React Native PDF toolkit for viewing, unlocking, protecting, combining, and reorganizing PDF files on Android and iOS.

## Features

- **View PDF** — open and read local PDFs, including password-protected documents.
- **Unlock PDF** — enter the open password and save a genuinely unencrypted copy.
- **Protect PDF** — add AES-256 password protection and control printing, copying, and modification permissions.
- **Merge PDF** — combine multiple PDFs and reorder them before saving.
- **Split PDF** — extract a continuous page range into a new PDF.
- **Organize Pages** — reorder pages, remove unwanted pages, or extract arbitrary pages.
- **Images to PDF** — combine JPG and PNG images into an A4 PDF and control their page order.
- **Save or Share** — save generated files to Downloads or share them through installed apps.

PDF processing is performed locally on the device. Files and passwords are not uploaded to a server.

## Tech stack

- React Native 0.86 with TypeScript
- [`react-native-pdf`](https://www.npmjs.com/package/react-native-pdf) for native PDF viewing and password-protected document rendering
- [`@cantoo/pdf-lib`](https://www.npmjs.com/package/@cantoo/pdf-lib) for PDF decryption, AES-256 encryption, merging, splitting, page organization, and image embedding
- `react-native-fs` for local file access
- `react-native-share` for the system share sheet
- `@react-native-documents/picker` for PDF and image selection
- `@react-navigation/native` and native-stack for navigation

## Project structure

```text
src/
  components/   Reusable buttons, inputs, cards, dialogs, and feedback UI
  navigation/   Native-stack navigator and screen registration
  screens/      Home and individual PDF tool screens
  services/     File-system and PDF-processing operations
  theme/        Shared colors
  types/        Navigation and shared TypeScript types
```

## Requirements

- Node.js 22.11 or newer
- npm
- React Native Android development environment for Android builds
- Xcode, Ruby, Bundler, and CocoaPods for iOS builds

Use nvm to select a compatible Node version:

```sh
nvm use 22
```

## Installation

```sh
npm install
```

For iOS, install CocoaPods dependencies:

```sh
cd ios
bundle install
bundle exec pod install
cd ..
```

## Running the app

Start Metro:

```sh
npm start
```

Run Android with a device or emulator available:

```sh
npm run android
```

Run iOS on macOS:

```sh
npm run ios
```

## Quality checks

Always select Node 22 through nvm before running project commands:

```sh
nvm use 22
npm run lint
npx tsc --noEmit
npm test
```

## PDF password behavior

- `react-native-pdf` receives the password through its native `password` prop when viewing a protected file.
- `@cantoo/pdf-lib` validates the password and decrypts the document for processing.
- Unlocking copies decrypted pages into a new document. Re-saving the loaded source directly can retain its original encryption dictionary.
- Protect PDF uses AES-256 encryption. The user password opens the file; an internally generated owner password secures the selected permissions.
- Unsupported or unusual encryption handlers may not be decryptable.

## Platform notes

### Android

- Picker-provided `content://` URIs are copied into the app cache before PDF processing.
- Generated files can be written to Downloads or shared through another app.
- Legacy storage permissions are declared only for Android versions that require them.

### iOS

- Run `bundle exec pod install` before the first native build and whenever native dependencies change.
- Generated files are shared or saved through the iOS share sheet.

## Limitations

- Images to PDF currently supports JPG and PNG files.
- PDF compression, OCR, text extraction, and PDF-to-image conversion are not provided by the current libraries.
- Owner-only restrictions and uncommon PDF encryption implementations may require a different native PDF engine.
