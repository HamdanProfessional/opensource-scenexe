# Scenexe Android app

This folder turns the browser game into an Android app for the Play Store. The app bundles the game client (HTML, CSS, JavaScript and tank data) inside the APK. It connects to a game server over WebSocket for accounts and matches, so it is not a thin wrapper around a website.

- App id: `com.openscenexe.app`
- App name: `Scenexe`
- Min Android: 8.0 (API 26)
- Target/compile SDK: 37
- Orientation: landscape
- Ads, analytics and trackers: none

## 1. What you need

- Node.js 20 or newer.
- JDK 21 or newer (JDK 25 is used by this build).
- Android SDK with platform 37, build-tools 37.0.0 and platform-tools.

Install the SDK on Windows with the command line tools:

```powershell
# Download https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip
# Unzip it to C:\Android\Sdk\cmdline-tools\latest
$env:ANDROID_HOME = 'C:\Android\Sdk'
& "$env:ANDROID_HOME\cmdline-tools\latest\bin\sdkmanager.bat" --licenses
& "$env:ANDROID_HOME\cmdline-tools\latest\bin\sdkmanager.bat" `
  "platform-tools" "platforms;android-37.2" "platforms;android-37.0" "build-tools;37.0.0"
```

Point Gradle at the SDK:

```powershell
Set-Content android\local.properties 'sdk.dir=C:/Android/Sdk'
```

## 2. Build the app

```powershell
cd mobile
npm install
npm run sync        # rebuild web/ and copy it into android/
npm run apk         # debug APK for testing
npm run aab         # release AAB for the Play Store
```

Outputs:

- Debug APK: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`
- Release AAB: `mobile/android/app/build/outputs/bundle/release/app-release.aab`
- Ready-to-upload copies of both, plus SHA-256 checksums, are in `mobile/release/`.

The debug APK can be installed with `adb install -r app-debug.apk`. The release AAB is signed with the upload key described below.

### Rebuilding after a game change

```powershell
cd mobile
npm run sync
npm run aab
```

`npm run sync` rebuilds `web/` from the current `client/`, `style.css`, `tankData/`, `shared/` and `mobile/mobile.css`, then copies it into the Android project.

## 3. Configuration

Edit `mobile/app.config.json`:

| Key | Meaning |
| --- | --- |
| `appId` | Android package name. This is permanent after the first Play upload. |
| `appName` | Name under the launcher icon. |
| `versionName` | User-facing version, for example `1.0.0`. |
| `versionCode` | Integer that must increase for every Play upload. |
| `server` | Default game server, for example `http://1.2.3.4:22440`. |
| `secure` | `true` builds `https://`/`wss://` addresses from bare addresses. |
| `discord`, `github` | Links opened in the phone browser. |

After changing `appId`, also change:

- `mobile/capacitor.config.json` (`appId`)
- `mobile/android/app/build.gradle` (`namespace` and `applicationId`)
- `mobile/android/app/src/main/res/values/strings.xml` (`package_name`, `custom_url_scheme`)
- The folder and package of `MainActivity.java`

Then run `npm run sync`. The package name in `app.config.json` is not read by Gradle automatically.

To change the version in the built app, edit `versionCode` / `versionName` in `mobile/android/app/build.gradle` as well (Gradle does not read `app.config.json`). Increment `versionCode` for every Play Console upload.

## 4. Signing and the upload key

The build created:

- `mobile/android/release.keystore` - the upload key.
- `mobile/android/keystore.properties` - its passwords and alias.

Both files are gitignored. **Back them up now.** If you lose the upload key you may be able to reset it with Play App Signing, but it is much easier to keep a copy. Never commit the keystore or its password.

Enable **Play App Signing** in Play Console. Upload the AAB; Google keeps the app signing key and this keystore becomes the upload key.

## 5. Server requirements

The app talks to the server you set in `app.config.json`. Deploy the updated server code from this repository, because the mobile client uses these endpoints cross-origin:

- `/ticket` and `/servers` - already had CORS.
- `/changelog`, `/account` and `/tankcode` - now send `Access-Control-Allow-Origin: *`.
- `/privacy-policy`, `/terms-of-service` and `/delete-account` - new pages in the repository root.
- Account deletion (`deleteAccount` packet and `Accounts.remove`) - required for Play's account deletion policy.
- Chat reports (`/report`) and client-side blocking (`/block`) are available in the app.

Players can switch servers from **Servers** on the main menu. The address is stored on the device. Servers should use HTTPS/WSS in production; the app allows cleartext for the default community server, but Play asks whether data is encrypted in transit. The default server is currently plain HTTP/WS, so answer **No** on the data safety form and tell players not to reuse important passwords. Moving the server behind TLS is strongly recommended before a public release.

## 6. Play Store checklist

1. Create the app in Play Console with package `com.openscenexe.app` (or your package).
2. Upload `app-release.aab` to Internal testing first.
3. Fill in the store listing with the text in `store/listing.md`.
4. Upload the icon and images from `store/`:
   - `icon-512.png` (512x512)
   - `feature-graphic.png` (1024x500)
   - `screenshots/phone-1-menu.png`, `phone-2-game.png`, `phone-3-menu.png`, `phone-4-arena.png` (1920x1080)
5. Set the privacy policy URL to `https://YOUR_SERVER/privacy-policy` after deploying the new server files. The page must be publicly reachable.
6. Set the account deletion URL to `https://YOUR_SERVER/delete-account` (or use the in-app deletion flow described on that page).
7. Fill in Data safety and Content rating using `store/listing.md`.
8. Declare app access: the game is playable as a guest. If a reviewer needs account features, create a test account and add the credentials in Play Console (do not commit them).
9. Declare user-generated content (chat). The app has `/report`, `/block` and moderation.
10. Roll out to internal testing, install from the Play link on a real phone, and check:
   - landscape lock and fullscreen
   - movement and aiming joysticks
   - chat/quick chat, menu, settings, ability button
   - back button (closes open menus and settings, backgrounds the match; use the on-screen menu button for Resume, Quick Chat, Settings and Leave Game)
   - account creation, login, account deletion
   - server switching
   - Discord/GitHub/privacy links open in the browser

## 7. Local test screenshots

The app was checked with Playwright at phone size:

```powershell
node tools/serve.js
node tools/shots.js        # design screenshots in store/screenshots/
node tools/store-shots.js  # 16:9 Play listing screenshots
node tools/icons.js        # regenerate icons and feature graphic
```

These scripts need `npx playwright install chromium` once.
