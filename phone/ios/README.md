# Touch Bass for iPhone

The web game in a native shell. It reads steps, active calories and exercise minutes from Apple Health, and adds widgets for the Home Screen (small and medium, with a button that starts and stops fishing) and the Lock Screen. It needs iOS 17 or later.

GitHub builds it: every push that touches `phone/` runs [`ios.yml`](../../.github/workflows/ios.yml). On `main` the app is attached to the `touch-bass-latest` release as `TouchBass.ipa`. That file is unsigned, and an iPhone will not open it until something signs it with an Apple Account. There are two ways.

## 1. TestFlight, with a paid Apple Developer account

This is the good one: real Apple Health, no computer, and a build lasts 90 days. The job is written but **has never run**, because there was no paid account to try it with.

1. Join the [Apple Developer Program](https://developer.apple.com/programs/).
2. In the developer portal, register the app id `com.cook1ech1pz.touchbass` and the app group `group.com.cook1ech1pz.touchbass`. Then make an app with that id in App Store Connect.
3. In App Store Connect, under Users and Access, Integrations, make a team API key with the Admin role.
4. In this repository, under Settings, Secrets and variables, Actions, add:

| Secret | What it holds |
|---|---|
| `ASC_KEY_ID` | The key's id |
| `ASC_ISSUER_ID` | The issuer id shown above the list of keys |
| `ASC_KEY_P8` | The whole text of the `.p8` file |
| `APPLE_TEAM_ID` | The ten-character team id from your membership page |

5. Run the "iPhone app" workflow on `main`, then install the build from the TestFlight app.

## 2. SideStore, with a free Apple Account

**Not tested on an iPhone.** What to expect:

- **SideStore's own instructions need a computer once**, to put SideStore on the phone: follow its [prerequisites](https://docs.sidestore.io/docs/installation/prerequisites) and [install](https://docs.sidestore.io/docs/installation/install) pages. After that everything happens on the phone.
- On iOS 27 a separate project, [SideInstaller](https://github.com/FrizzleM/SideInstaller), says it can do that first step on the phone alone. It is not part of SideStore, it asks for your Apple Account password, and we have not checked it. If you try it, use a spare Apple Account and only the links on that page.
- Then: turn on LocalDevVPN, download `TouchBass.ipa` from the release in Safari, open SideStore, My Apps, +, and pick the file. Keep the app extension if it asks, because that is the widget.
- A free account's signature lasts seven days. Open SideStore with LocalDevVPN on and tap the day counter to renew it. A free account can hold three apps, SideStore included.
- **Apple Health will probably not work this way.** SideStore's signing code only knows a few permissions, and Health is not one of them. The app notices and counts steps with the phone's motion chip instead, asking for Motion & Fitness. Calories and minutes are then worked out from steps, so a gym session or a bike ride will not count.

## What is tested

Each run, on an iPhone simulator: sample activity goes into Apple Health, through the real permission sheet, into the game, and is paid once. The widget is added to the Home Screen from the gallery, FISH is pressed, and the app carries on from there. The app also starts with every permission stripped, as after sideloading.

Not tested: a real iPhone, a real Watch, the motion chip (the simulator has none), the Lock Screen widgets on an actual Lock Screen, and both install routes above.

## Working on it

On a Mac, with `brew install xcodegen`: `scripts/prepare.sh && xcodegen generate && open TouchBass.xcodeproj`. The rules live in the web game's `core.js`; the app and the widget run that same file.
