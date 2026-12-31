# Formula Racing: Apex verification

Tested on Linux with Node 24.19, Vite 8, Playwright and headless Chromium using SwiftShader. The browser checks used an isolated profile and 960 × 540 viewport with low graphics and reduced resolution. Repeat with Node 24 after npm install. Close any server using port 5173 before the browser suites. Install Chromium with `npx playwright install chromium` or provide the browser executable in CHROME.

| Command                | Results                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:multi`   | Uses an in-memory account database. Checks login, guest isolation, team creation and reset, custom party controls, unranked pairing and motion from a second client. The browser checks use one Chromium window and a scripted peer.                                                                                                                                                            |
| `npm run test:balance` | Compares simulated top speed after 45 seconds, time to 160 km/h, stopping distance from 200 km/h and estimated speed on an 80 m radius turn.                                                                                                                                                                                                                                                    |
| `npm test`             | Passed simulation checks. Nine AI drivers completed five laps on each circuit with pit activity. Verified all eight pit exits, fuel targets, maintenance options, wet and dry compounds, engine modes, single and twin boost capacity, refills, false starts, manual rev limiting, automatic shifts, wet grip, differences between cars, braking, spin, reset, fuel, wear and collision damage. |
| `npm run test:browser` | Passed. Exercised menu and garage selection, gearbox persistence, Quick Race, throttle, steering, AI movement, false start, pause, resume, restart and all eight camera indices. Rendered every track and launched all modes. Checked results and first-round points.                                                                                                                           |
| `npm run test:season`  | Passed. Completed eight rounds and allocated 808 points in total. Verified saved rounds, results and car after reload. Loaded a 2,003-sample time-trial ghost across restarts. The combined geometry and texture counts were 542, 541, 541 and 541 in four consecutive launches before the final wheel and crew detail pass.                                                                    |
| `npm run test:tuning`  | Passed. Used garage controls to switch wheels, body kit, fin, engine and tanks. Inspected wheel, motor, rear and nitro views. Checked that the hardware carried over into Practice, boost consumed charge, a hard-tire pit request restored fuel, bodywork, engine and nitro, and all three new circuits rendered.                                                                              |
| `npm run build`        | Passed type checking and production bundling. Nonfatal bundler warnings for bundle size and Lucide client directives.                                                                                                                                                                                                                                                                           |
| `npm run test:dist`    | Passed. Served dist through Vite preview, opened Quick Race, checked for the HUD and paused.                                                                                                                                                                                                                                                                                                    |

The browser and season checks cover the eight-round expansion. The later customization pass has a separate browser suite for the final 3D parts and service logic.

The driving checks use a scripted controller to send throttle, brake and steering inputs through the player physics. Two clean laps per circuit produced three sectors and recorded ghosts. A 20-lap Coastal Speedway test finished with five player stops and ten drivers ranked by adjusted finish time. Browser suites advance long races with accelerated simulation steps. They do not represent human playthroughs. Camera and menu screenshots were reviewed during development. Fixes included showroom framing, cockpit terrain clipping and low-speed runoff resistance.

No page exceptions or console errors were observed in the final automated passes. Chromium reported software GPU readback stalls. The resource count only checks tracked Three.js allocations, not long-session heap usage. Hardware frame rates, sustained 60 FPS, physical gamepads, perceived audio quality, browser-provided speech and other browser engines remain unverified.

## Pit animation and display checks

- `npm test` includes 12 combinations of requested services and checks timing and vehicle state.
- `npm run test:pit` passed in Chromium. The garage preview was sampled at six stages. Test renders are written to the untracked previews/ folder.
- `npm run test:display` passed on the production build in headless Chromium. A new profile started on High, race start entered fullscreen and F exited. Escape opened the menu without leaving fullscreen. The HUD and canvas filled the window at 800 × 450, 900 × 450, 800 × 600, 1720 × 720 and 1920 × 992. This checks display behavior, not rendering speed.

## Manual pits and weather update

- The current test controller in pit-drive.mjs uses steering, throttle and brakes to cross the fork, stop inside the box and merge back onto the main track. The simulation also tests driving straight past with a saved plan and low fuel.
- The latest simulation checks include grip crossover, a wet and dry weather cycle and bounded opponent yaw changes during the first 20 seconds of racing. The updated 20-lap run made four stops.
- The tuning suite used the full-screen strategy display to save a Hard tire plan, then drove into the lane and completed the work. The visual inspection script runs with node inspect.mjs on the development server and checks that leaving the strategy screen without saving discards changes.
- The images are software-rendered development captures. They do not establish real hardware FPS or audio comfort.

## Ten-car update

- The simulation suite checks all ten chassis IDs, boost power and duration ordering, corner slip at 18 and 60 m/s, and increasing AI pace. The leading AI finished the three-lap Apex International benchmark in 171.25, 142.20, 130.98 and 123.22 seconds on Rookie through Expert.
- The garage browser test selected car ten, typed a driver name and number, applied custom paint and changed the engine, diffuser and boost. Checked Statistics width against its parent and navigated the Driving settings.
- The production display test includes a 1920 × 992 viewport. Canvas and HUD both measured 1763.55 × 992 CSS pixels centered horizontally.

### Team models and menu audio

With the dev server running, use `node music-test.mjs` to check the actual playlist in Chromium, including wraparound, mute and pause. It seeks near the end of each track to exercise the normal transition. Run `node aero-test.mjs` to capture individual car details or `RACE_ONLY=1 node aero-test.mjs` to test the menu-to-race transition without the extended preview sequence. `node team-test.mjs` checks selection and Back. The tests use APEX_URL if the dev server is on another port.

Run `node flow-test.mjs` on an isolated temporary game server to check the guest menu and Garage locks at 0, 149 and 150 XP, part locks at level 2 and access at level 150, team numbers, 3D and 2D circuit views and a custom five-lap rainy party. This test awards XP to the temporary guest profile to reach the thresholds. Run `node transmission-test.mjs` for the chassis, gear ratios and aero checks.

Run `node progression-test.mjs` to compare opponent pace at all 150 levels and validate engine options and fuel use. Run `node session-test.mjs` to verify session renewal across a backend restart, logout revocation and stale XP saves with a temporary test account. The browser flow test also checks password visibility, the Quit action, reloading a signed-in profile and logging out.

Run `npm run test:security` for malformed and oversized requests, password guessing against one account, save floods, party code guessing, parallel guest upgrades, session token exposure, origin checks, sign-in limits, shared sessions across tabs, drivers who never load, matchmaking with a disconnected rival, forged XP, parallel races, locked liveries and proxy headers. It uses an in-memory database and shifts the clock instead of waiting. `npm run test:multi` also checks that a race survives failed requests.

Run `node damage-test.mjs` for impact energy, corner damage, geometry restoration, spark emission, brake response and tire replacement. Run `node multiplayer-drive.mjs` for two separate Chromium clients in a code party and public matchmaking. The clients send keyboard events, read live audio buffers, check both drivers moving and confirm remote braking. To keep software WebGL responsive, this test renders the first race frame and every 240th frame. The game simulation and network run in real time. Run `node multiplayer-lap.mjs` for two scripted HTTP drivers completing a full lap on the multiplayer server. Both tests use temporary in-memory databases.

## Internet hosting

The production bundle ran behind nginx 1.28 with the supplied site file and a local certificate. Two Chromium clients raced over HTTPS without content security policy errors. With a 90 ms round trip added, a client still received 28.5 race updates per second. With 64 simulated drivers in eight rooms, the server used 42% of one development machine core and the race clock kept real time. On a 4-core VPS, 64 drivers used 49% of one core and 112 used 83%, with 28 updates per second each. At 160 the core was full and updates slowed. deploy/setup.sh has not run on a real VPS. A race between two physical machines remains unverified.
