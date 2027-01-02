# ![Perfect Jewelers Orb](./renderer/public/images/jeweler.png) Waystone Overlay

Overlay for Path of Exile 2. No ads, no login, no Overwolf.

Based on [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) by Kvan7, which is a fork of [Awakened PoE Trade](https://github.com/SnosMe/awakened-poe-trade) by SnosMe. This is an independent project: please don't report its issues there.

## Features

- **Price check** with automatic search, item info, map check, stash search and everything else from Exiled Exchange 2
- **Playable while open** (Windows): the game keeps the keyboard, a small bar in the game opens every tool with a click
- **Build guides**: Path of Exile 2 guides from Maxroll.gg and Mobalytics.gg in the overlay, downloaded build files are saved to the folder of the in-game Build Planner
- **Trade panel**: trade requests from `Client.txt` (English and German) with buttons for invite, trade, kick, hideout and replies
- **Radial menu** (`F6`): chat commands and tools at the position of the cursor
- **Session tracker**: timer, profit per hour, CSV and JSON export. Completed trades are added automatically
- **Cheat sheets**: notes with images, regex builder for waystones and stash

## Getting started

1. Install the latest version from [releases](https://github.com/Namizol/waystone-overlay/releases). The installer isn't signed, so Windows may show a SmartScreen warning.
2. Start Waystone Overlay and Path of Exile 2 (windowed fullscreen).
3. Press `Shift + Space` to open the overlay. Settings are behind the cog icon.
4. The trade panel needs permission to read `Client.txt`, click the button in the panel to allow it. If the game isn't installed in the default folder, enter the path to the file in the settings.

Don't run it at the same time as Exiled Exchange 2, both would react to the same hotkeys. To keep your settings, copy the folder `apt-data` from `%APPDATA%\exiled-exchange-2` to `%APPDATA%\waystone-overlay`.

## Good to know

- Every button sends exactly one chat command, as required by the terms of GGG.
- Purchases from merchant tabs without a whisper don't appear in `Client.txt`, add them to the session manually.
- Prices are provided by poe.ninja through the server of Exiled Exchange 2.

## Development

See [DEVELOPING.md](./DEVELOPING.md)

## Acknowledgments

- [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2)
- [awakened-poe-trade](https://github.com/SnosMe/awakened-poe-trade)
- [libuiohook](https://github.com/kwhat/libuiohook)
- [RePoE](https://github.com/brather1ng/RePoE)
- [poeprices.info](https://www.poeprices.info/)
- [poe.ninja](https://poe.ninja/)

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
