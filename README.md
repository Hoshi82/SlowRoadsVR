# Slow Roads VR

Drive [Slow Roads](https://store.steampowered.com/app/3431300/Slow_Roads/) in stereoscopic VR with head tracking in cockpit and external views. The game starts in VR, including the main menu. The menu and dashboard stay in place when you turn your head. Recenter to bring both back in front of you.

**[Download the Windows x64 mod](https://github.com/Hoshi82/SlowRoadsVR/releases/latest/download/SlowRoadsVR-win-x64.zip)** · [All releases](https://github.com/Hoshi82/SlowRoadsVR/releases)

Choose **SlowRoadsVR-win-x64.zip** under Assets. GitHub's automatic source archives require a build.

## Requirements

- Windows x64, Steam and the installed Steam version of **Slow Roads 1.0.3**. The mod checks this version at startup.
- A PC VR headset and an active OpenXR runtime, or SteamVR for the optional OpenVR mode.
- A keyboard or gamepad. Keep using the game's driving controls. The mod adds no motion controller bindings.

The release includes both VR loaders. You do not need a separate launcher, installer or Node.js installation. The mod reads your installed game at startup and applies changes in memory. It contains no game files.

## Install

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

## Controls

| Action | Xbox gamepad | Keyboard |
| --- | --- | --- |
| Recenter your seat, forward direction and menus | Click both sticks together (L3 + R3) | F9 |
| Open VR settings | Hold the left stick button (L3) for 2 seconds | F7 |
| Lower / raise render scale | D-pad left / right | Left / right arrow |
| Reset scale to 100% | A | Home |
| Close VR settings | B | Esc |
| Open the game dashboard for weather, vehicles, traffic and route settings | View / Back | Tab |
| Toggle VR | — | F8 |

Recenter uses your horizontal heading and keeps the horizon level even if you are looking up or down. The game keeps running while you adjust VR settings.

## Resolution and performance

Adjust each eye's width and height live from **50% to 150%** in 5-point steps. At 100% the mod uses the runtime's recommended size for most headsets, with the longer side capped at 4096 pixels. Recognized Quest 3 headsets use 2064 × 2208 per eye. Quest 2 and 3S use 1832 × 1920.

For example, if SteamVR recommends 3560 × 3560 per eye for a Bigscreen Beyond 2e, 50% means 1780 × 1780 and 150% means 5340 × 5340. At 150% the GPU renders 2.25 times as many pixels as at 100%. If driving feels choppy, lower the scale first. Press Home or A in VR settings to return to 100%.

## Remove or update

Close the game. Remove only the mod's `resources/app` folder after confirming it contains `vr.cjs`. If `resources` is now empty, remove the empty folder and rename `resources.original` back to `resources`. Clear the optional `--openvr` flag. To update the mod, follow the installation steps again with the new release.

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
