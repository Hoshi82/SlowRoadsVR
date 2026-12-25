# Slow Roads VR

Drive [Slow Roads](https://store.steampowered.com/app/3431300/Slow_Roads/) with **6DoF motion controllers via OpenXR**. Steer all three cars and the Coach by turning the wheel, or grab the Bike handlebars with one or both hands. Release both grips to switch back to the thumbstick. Stereoscopic VR and head tracking work in cockpit and external views.

**Only Valve Index controllers have been tested on hardware.** Quest Touch, PICO and Steam Frame bindings are experimental and untested on those devices. If your controllers do not work, please [report the problem in Issues](https://github.com/Hoshi82/SlowRoadsVR/issues/new) and include your headset, controllers, PC OpenXR runtime and connection method.

The game starts in VR, including the main menu. The menu and dashboard stay in place when you turn your head. Recenter to bring both back in front of you.

**[Download the Windows x64 mod](https://github.com/Hoshi82/SlowRoadsVR/releases/latest/download/SlowRoadsVR-win-x64.zip)** · [All releases](https://github.com/Hoshi82/SlowRoadsVR/releases)

Choose **SlowRoadsVR-win-x64.zip** under Assets. GitHub's automatic source archives require a build.

## Requirements

- Windows x64, Steam and the installed Steam version of **Slow Roads 1.0.3**. The mod checks this version at startup.
- A PC VR headset and an active OpenXR runtime, or SteamVR for the optional OpenVR mode.
- For 6DoF steering, use motion controllers with OpenXR. Native controller profiles depend on your PC runtime. The optional OpenVR mode supports headset tracking and conventional controls only. You can also play with a keyboard or gamepad.

The release includes both VR loaders. You do not need a separate launcher, installer or Node.js installation. The mod reads your installed game at startup and applies changes in memory. It contains no game files.

## Install

**Updating from a previous release?** Close the game and confirm that `resources.original/app.asar` and the mod file `resources/app/vr.cjs` exist. Replace only the mod folder `resources/app` with the one from the new ZIP. Leave `resources.original` in place. If Steam has restored `resources/app.asar`, follow [Remove or update](#remove-or-update) first.

### First installation

1. Close the game. In your Steam library, right-click **Slow Roads** and select **Manage > Browse local files**.
2. **Before extracting the ZIP**, rename the original `resources` folder next to `slowroads.exe` to `resources.original`. If that name already exists, stop and check the removal instructions below. Never overwrite the original folder.
3. Extract the contents of the downloaded ZIP directly next to `slowroads.exe`. Check that the paths match this layout.

```text
slowroads.exe
resources.original/
    app.asar
    app.asar.unpacked/
resources/
    app/
        vr.cjs
        bridge-xr.exe
        bridge-ui.exe
        ...
```

4. Connect the headset, make your preferred OpenXR runtime active and launch Slow Roads through Steam. Sit in your driving position, look forward and press **F9**.

**Optional OpenVR mode** — Start SteamVR and enter `--openvr` in **Steam > Slow Roads > Properties > General > Launch Options**. Restart the game. Remove the flag to return to OpenXR. There is no automatic switch between runtimes.

## 6DoF motion steering

1. Use **OpenXR** (the default). Connect both controllers before starting the game. With a standalone headset, connect to your PC through a PC VR runtime. The mod runs in the Windows Steam game.
2. Keep the standard gamepad settings. Leave **Using a wheel** off for motion controllers. That option is for physical racing wheels. During first-time setup, move the left stick up or down to highlight an option, left or right to change it, and press A on the right controller to confirm.
3. Select a car, the Coach or the Bike, switch to cockpit view, show the steering wheel and turn off Autodrive. Sit in your driving position, face forward and click both sticks together.
4. **Cars and Coach** — Move your hands near the rim at 9 and 3 o'clock. The gloves brighten when you are close enough. Squeeze one or both grips to grab the wheel. A green tint indicates a grab.
   Turn your hands in a circle. To reach a larger angle, keep one hand gripping while repositioning the other.
5. **Bike** — Squeeze the grip near the corresponding end of the handlebar. To turn right, pull your right hand toward you and push your left hand away. Reverse the motion to turn left. Either hand can steer on its own.

Release both grips for thumbstick steering.

The gloves follow controller position and orientation. Finger curl is estimated from grip and trigger values. A physical racing wheel takes priority if selected and recognized as a wheel or configured as a non-standard device in direct steering mode.

## Motion controller bindings

The table shows the default game controls. **Valve Index is the only hardware-tested controller.** The active OpenXR profile determines the bindings. If your runtime reports a controller as **Touch**, use the Quest column even if you have a different headset.

| Action | Valve Index | Quest Touch / Touch Pro / Touch Plus | PICO Neo3 / 4 / Ultra | Steam Frame (native) |
| --- | --- | --- | --- | --- |
| Grab the wheel or handlebars | Squeeze grip | Grip | Grip | Grip |
| Accelerate / brake or reverse | Right / left trigger | Right / left trigger | Right / left trigger | Right / left trigger |
| Steer when released / navigate | Left stick | Left stick | Left stick | Left stick |
| Confirm / back in menus | Right A / B | A / B | A / B | Right A / B |
| Autodrive / boost | Right A / B | A / B | A / B | Right A / B |
| Autodrive mode / reset car | Left A / B | X / Y | X / Y | Right X / Y |
| Cycle camera / headlights | Left pad up / down | Right stick up / down | Right stick up / down | D-pad up / down |
| Previous / next scene | Left pad left / right | Unbound | Unbound | D-pad left / right |
| Handbrake | Right pad middle-left | Hold right stick right | Hold right stick right | Left shoulder |
| Right bumper | Right pad middle-right | Unbound | Unbound | Right shoulder |
| Dashboard | Right pad bottom | Right stick left | Right stick left | Left View |
| Game menu | Right pad top | Left Menu | Left Menu | Right Menu |
| Recenter | Click both sticks | Click both sticks | Click both sticks | Click both sticks |
| Open VR settings | Hold left stick click 2 s | Hold left stick click 2 s | Hold left stick click 2 s | Hold left stick click 2 s |

Press the Index trackpads to activate their controls. On motion controllers, use head tracking to look around. The right stick never moves the camera. Some streaming software reserves the menu button. Use Esc for the game menu or Tab for the dashboard if needed.

**Controller missing or a binding wrong?** Please [open an issue](https://github.com/Hoshi82/SlowRoadsVR/issues/new). Include the affected button, what you expected, what happened, and the left and right profile lines from `%LOCALAPPDATA%\SlowRoadsVR\OpenXR.log` if available. Remove personal information before posting.

## VR settings

Hold the left stick button for two seconds or press **F7**. Use the left stick, D-pad or arrow keys to select a row with up/down and adjust it with left/right. **A** or **Home** resets the selected row. **B** or **Esc** closes the panel. Park first, as the game keeps running.

| Setting | Range | Default |
| --- | --- | --- |
| Render resolution | 50–150% in 5-point steps | 100% |
| Hand angle | −90° to +90° in 5° steps | 60° for Index, provisional 45° for other profiles |
| Steering wheel (cars and Coach) | 90° to 270° **per side** in 15° steps | 180° per side |
| Handlebar angle (Bike) | 45° to 90° **per side** in 5° steps | 75° per side |

Select **Hand angle** in the cockpit to preview the gloves while adjusting their tilt. Positive values tilt them forward. **Steering wheel** and **Handlebar angle** independently set how far you move your hands from center to reach full steering. Increase either angle for gentler steering. These settings affect motion controllers only.

All three angles are saved per reported OpenXR controller profile in `%LOCALAPPDATA%\SlowRoadsVR\motion-angles.json`. Devices using the same emulated profile share these values.

## Gamepad and keyboard controls

| Action | Xbox gamepad | Keyboard |
| --- | --- | --- |
| Recenter your seat, forward direction and menus | Click both sticks together (L3 + R3) | F9 |
| Open VR settings | Hold the left stick button (L3) for 2 seconds | F7 |
| Select setting | D-pad up / down | Up / down arrow |
| Lower / raise selected value | D-pad left / right | Left / right arrow |
| Reset selected value | A | Home |
| Close VR settings | B | Esc |
| Open the game dashboard for weather, vehicles, traffic and route settings | View / Back | Tab |
| Toggle VR | — | F8 |

Recenter uses your horizontal heading and keeps the horizon level even if you are looking up or down.

## Resolution and performance

Adjust each eye's width and height live from **50% to 150%** in 5-point steps. At 100% the mod uses the runtime's recommended size for most headsets, with the longer side capped at 4096 pixels. Recognized Quest 3 headsets use 2064 × 2208 per eye. Quest 2 and 3S use 1832 × 1920.

For example, if SteamVR recommends 3560 × 3560 per eye for a Bigscreen Beyond 2e, 50% means 1780 × 1780 and 150% means 5340 × 5340. At 150% the GPU renders 2.25 times as many pixels as at 100%. If driving feels choppy, lower the scale first. Press Home or A in VR settings to return to 100%.

If a GPU frame takes longer than two seconds, the mod requests another frame. If that also times out, the mod temporarily transfers frames through the CPU and retries GPU transfer every ten seconds. Check the OpenXR or OpenVR log in `%LOCALAPPDATA%\SlowRoadsVR` for the cause and recovery status.

## Remove or update

Close the game. Remove only the mod's `resources/app` folder after confirming it contains `vr.cjs`. If `resources` is now empty, remove the empty folder and rename `resources.original` back to `resources`. Clear the optional `--openvr` flag. For a mod-only update, see [Install](#install).

Remove the mod before a game update. If Steam already restored `resources/app.asar`, do not overwrite it with an older copy. Use **Properties > Installed Files > Verify integrity of game files** in Steam and check the supported version before reinstalling.

## Troubleshooting

- **Startup error** — Check the game version and folder layout. A nested ZIP folder or a missing original archive prevents startup.
- **No headset image** — Check the active runtime and Steam launch options. Inspect `OpenXR.log` or `SteamVR.log` under `%LOCALAPPDATA%\SlowRoadsVR`. Review logs for personal information before sharing excerpts.
- **Reporting a problem** — [Open an issue](https://github.com/Hoshi82/SlowRoadsVR/issues) with your game version, headset, runtime, GPU and steps to reproduce it. Please leave game files out of reports and pull requests.

## Build from source

The Electron integration lives in `resources/app`. The two Direct3D 11 bridges share the C++ code in `native`. Fork the repository, clone your fork and install Visual Studio 2022 with Desktop development with C++ and the Windows SDK.

1. Extract the [OpenXR 1.1.65 Windows SDK](https://github.com/KhronosGroup/OpenXR-SDK-Source/releases/download/release-1.1.65/openxr_loader_windows-1.1.65.zip) into a directory containing `include` and `x64`.
2. Get the [Valve OpenVR SDK](https://github.com/ValveSoftware/openvr) with `headers/openvr.h` and `bin/win64/openvr_api.dll`. The reference build used SDK headers reporting 2.18.4.
3. In an x64 Developer PowerShell for Visual Studio, run this from the repository root with your SDK paths.

```powershell
.\build.ps1 -OpenXR C:\SDKs\OpenXR -OpenVR C:\SDKs\OpenVR
```

The script prints the ZIP path under `build`. Building requires no game files. Test both runtimes in your own Steam installation before submitting changes.

## License

You can fork, modify and redistribute the original mod under the [MIT License](LICENSE). Keep the copyright and permission notice with your copies. The bundled loaders retain their own licenses, [Khronos OpenXR](licenses/OpenXR-LICENSE.txt) and [Valve OpenVR](licenses/OpenVR-LICENSE.txt).

This is an unofficial community project. Slow Roads and its assets belong to their respective owners and are outside the mod license.

