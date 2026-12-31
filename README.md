<div align="center">

# Formula Racing: Apex

**A 3D formula racing game that runs in your browser, with live multiplayer, manual pit stops and a garage full of parts to tune.**

![Gameplay on Apex International](docs/images/gameplay.gif)

![Three.js](https://img.shields.io/badge/Three.js-WebGL2-black?logo=threedotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)

</div>

Every car, circuit and pit crew member is built from code. There are no downloaded 3D models.

## Features

- **Eight circuits** with day, night, rain and dynamic weather
- **Ten cars**, each with its own bodywork, engine cover and handling
- **Multiplayer** for 2–8 drivers through a party code or public matchmaking, with equal car performance, simulated on the server
- **Championship, Quick Race, Time Trial and Practice**, with AI rivals and ghost laps
- **Pit stops** you drive yourself, with tire, fuel and repair choices and an animated crew
- **Garage** with engines, body kits, gearboxes, nitro and liveries unlocked over 150 levels
- **Damage model** with dents, punctures, tire wear and brake fade
- **Eight cameras**, plus keyboard and gamepad support

## Screenshots

|                                                                               |                                                                              |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Racing wheel to wheel on Apex International](docs/images/race.jpg) **Race** | ![Neon Marina at night](docs/images/night.jpg) **Neon Marina at night**      |
| ![Garage with the V12 engine open](docs/images/garage.jpg) **Garage**         | ![Pit crew changing wheels](docs/images/pit.jpg) **Pit stop**                |
| ![Glacier Pass](docs/images/glacier.jpg) **Glacier Pass**                     | ![Cockpit view in the rain](docs/images/cockpit.jpg) **Cockpit in the rain** |
| ![Multiplayer party lobby](docs/images/multiplayer.jpg) **Multiplayer lobby** | ![Circuit viewer](docs/images/circuits.jpg) **Circuit viewer**               |

## Play locally

You need Node.js 24 and a desktop browser with hardware acceleration.

```sh
npm install
npm run dev
```

Open the URL printed by Vite, then create an account or choose **Play as guest**. For multiplayer on one computer, open a private window or a second browser and join with the party code.

### Main controls

Every control can be changed to another key, a mouse button or the wheel in **Settings → Controls**.

| Key               | Action                                       |
| ----------------- | -------------------------------------------- |
| W A S D or arrows | Drive. Hold S after stopping to reverse      |
| Space             | Handbrake                                    |
| E                 | DRS                                          |
| Shift or Ctrl     | Nitro in automatic, gear up / down in manual |
| X or Z            | Gear up / down in manual                     |
| B                 | Pit strategy                                 |
| C                 | Change camera                                |
| R                 | Reset to the road, or change a burst tire    |
| Esc               | Pause, also in fullscreen                    |

The [player and technical guide](docs/GUIDE.md) covers all controls, car parts, tires, pit strategy and the physics model.

### Menu music

Music files are not included in this repository. Add your own `.mp3`, `.ogg`, `.wav` or `.m4a` files to `src/music/` and they play in the menu in name order.

## Host it online

`deploy/deploy.sh` publishes the game to an Ubuntu or Debian VPS that already runs nginx and certbot. Point an A record at the VPS, then run this from the project folder:

```sh
deploy/deploy.sh root@SERVER_IP game.example.com
```

The script tests and builds the game, copies it to `/opt/formula-apex`, starts the race API as a sandboxed systemd service, and adds an nginx site with an HTTPS certificate. It does not edit other nginx sites. Run it again to update. An update ends races in progress.

Accounts are stored in `/var/lib/formula-apex/accounts.sqlite` on the VPS. Include that file in your backups. Use `journalctl -u formula-apex` for logs. One server holds up to 100 online drivers.

## How it works

| Part                                 | Location                |
| ------------------------------------ | ----------------------- |
| Physics, AI, circuits and car models | `src/game/`             |
| Menus and HUD                        | `src/*.tsx`             |
| Accounts, XP and multiplayer API     | `race-server.mjs`       |
| Production server and deployment     | `server.mjs`, `deploy/` |

The physics runs at 120 Hz. In multiplayer the server runs the same physics code and browsers only send their controls. XP is kept by the server too. Accounts use SQLite with scrypt password hashes.

## Tests

```sh
npm test                # physics, AI, sessions and security
npm run test:online     # multiplayer in real browsers
```

[TESTING.md](TESTING.md) lists every suite and what has not been verified.

## Disclaimer

This is a fan-made game. Teams, cars and circuits are fictional, and it is not affiliated with Formula 1 or any racing team.
