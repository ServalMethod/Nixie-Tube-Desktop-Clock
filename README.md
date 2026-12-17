# Nixie Clock

A desktop Nixie tube clock for Windows 11, built with Electron. Visuals first.

## Run it
```
npm install
npm start
```
If the window is blank or flickers (some GPU drivers dislike transparent windows), use `npm run start:safe`.

## Build the portable exe (on Windows)
```
npm install
npm run dist
```
The single-file exe lands in `dist/NixieClock-1.1.0-portable.exe`. No installer needed.
Don't have Node on Windows? Push this folder to GitHub and run the **Build portable exe** workflow
(Actions tab); download the exe from the run's artifacts.

Settings are saved as `nixie-clock-settings.json` next to the exe (or in AppData if that folder isn't writable).
Windows SmartScreen may warn about an unsigned exe: choose "More info", then "Run anyway".

## Using it
| Action | How |
|---|---|
| Move | Drag the clock |
| Resize | Scroll over the clock, or use the Size slider |
| Settings | Gear button (hover top-right), right-click menu, or Ctrl+Alt+S |
| Plasma mode | Double-click, Ctrl+Alt+G, or the settings toggle |
| Mini mode | Ctrl+Alt+M or the View setting |
| Pin on top | Ctrl+Alt+P (opacity adjustable in settings) |
| Hide / show | Ctrl+Alt+H, or click the tray icon |
| Click-through | Ctrl+Alt+C (press again to turn it off) |

## V2 features
- **Tray icon** with a quick menu; minimize can send the clock to the tray; optional **start with Windows**
  (for the portable exe this registers the exe's current location, so re-toggle it if you move the file).
- **Time zones:** pick any zone; the plate is engraved with the city name.
- **Date display:** off, flashed for 5 seconds each minute (at :30), or always. Order is M/D/Y, D/M/Y or Y/M/D.
  With seconds hidden the four tubes show day and month.
- **Sound** (all off by default, all synthesized): relay tick, tube hum with plasma sizzle, and an hourly chime.
- **Night dimming** on a schedule with a smooth fade, and an optional **plasma burst** at the top of each hour.
- **New themes:** hammered copper and black marble with gold veins.

## Project layout
- `main.js`: windows, settings storage, pin / click-through / drag, hotkeys
- `renderer/clock.js`: tube rendering (baked layers + additive glow), transitions, plasma shader
- `renderer/audio.js`: synthesized tick, hum, sizzle and chime
- `renderer/layout.js`: scene geometry shared by the main process and renderer
- `renderer/settings.*`: the settings panel
