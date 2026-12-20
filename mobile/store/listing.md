# Play Store listing

## App name

Scenexe

## Short description (80 characters)

Fast multiplayer tank arena. Shoot shapes, level up and upgrade your tank.

## Full description

Scenexe is a fast, free multiplayer tank arena. Shoot shapes and other players, level up, and build a tank that fits the way you play.

**Two upgrade paths**
Upgrade your weapon and your body separately. Choose barrels, turrets and special weapons on one path, and speed, health, regeneration and body damage on the other.

**Many tanks and gamemodes**
Play free-for-all, team modes, crossroads, the sanctuary, the abyss and the void. Pick from Scenexe tanks or the huge Arras tank roster.

**Abilities**
Choose a passive ability at level 20 and an active ability at level 40. Heal, blink, cloak, accelerate your bullets, grow your traps and more.

**Made for phones**
Landscape fullscreen play, two-thumb joysticks, quick chat, a touch-friendly upgrade screen and an on-screen ability button. No keyboard or mouse needed.

**Fair, open and ad-free**
No ads, no trackers, no in-app purchases. Accounts are optional: type a name and play as a guest. The game client is open source under the MIT licence.

**Play together**
Join the official server or switch to a community server from the Servers menu. Create an account to keep your stats, achievements and skins.

Chat is moderated. Use /report <player> <reason> to report someone and /block <player> to hide their chat. You can delete your account from the account screen at any time.

## Category

Games > Action (alternate: Arcade)

## Contact details

- Website: https://github.com/HamdanProfessional/opensource-scenexe
- Email: use the address you want reviewers and players to contact. Add it in Play Console.
- Privacy policy: https://YOUR_SERVER/privacy-policy (deploy `privacy-policy.html` first)
- Account deletion: https://YOUR_SERVER/delete-account (deploy `delete-account.html` first)

## Graphics

Upload from `mobile/store/`:

- App icon: `icon-512.png`
- Feature graphic: `feature-graphic.png`
- Phone screenshots: `screenshots/phone-1-menu.png`, `phone-2-game.png`, `phone-3-menu.png`, `phone-4-arena.png` (1920x1080)

## App access

The core game is playable as a guest:

1. Install the app.
2. Type any display name.
3. Press PLAY.

No account is required to join a match. If the reviewer needs to test account-only features, create a test account and enter its username and password in Play Console under **App access**.

## Data safety answers

Answer for the server you ship:

| Question | Answer |
| --- | --- |
| Does your app collect or share user data? | Yes |
| Personal info > Name | Collected (username / display name) |
| Personal info > User IDs | Collected (account name) |
| Messages > In-game messages | Collected and shared for moderation (chat, reports) |
| App activity > Gameplay | Collected (score, level, achievements, play time) |
| Device or other IDs | Collected (IP address for security and rate limits) |
| Is data encrypted in transit? | **No** for the default HTTP/WS server. Use **Yes** only after moving the server to HTTPS/WSS. |
| Can users request data deletion? | Yes, in-app (Your Account > Delete Account) and at `/delete-account` |
| Is data shared with third parties? | Only with the optional Discord moderation bot, if the server enables it |
| Ads or analytics SDKs | None |

Do not claim encryption unless the server actually uses TLS. The default community server does not.

## Content rating notes

- Cartoon tanks shooting geometric shapes and other tanks. No blood or gore.
- Online user interaction and public chat are present. Chat has a profanity filter and moderators.
- No purchases, ads, gambling, drugs, alcohol or sexual content.
- Not directed to children under 13.

## UGC / social features

- Public chat with a server-side profanity filter.
- `/report <player> <reason>` sends a report to moderators.
- `/block <player>` hides that player's chat on the device.
- The in-game menu has **Report or Block** on mobile.
- Moderators can mute and ban accounts.
- Terms of Service prohibit harassment, hate speech, spam and personal information.

## Release notes (version 1.0.0)

First Play Store release. Fullscreen landscape play, touch joysticks, quick chat, touch menu, account deletion, reports and blocking.
