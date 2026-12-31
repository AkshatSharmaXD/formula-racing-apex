# Player and technical guide

## Profiles and teams

Guest progress is saved on the server and tied to a cookie in this browser. It is deleted after three days without playing. A guest who creates an account keeps all progress, and accounts are never deleted for inactivity. Logging in to an existing account does not merge guest progress into it. Account profiles live in the local server’s .apex-data/accounts.sqlite database. On this device, a registered account stays signed in after refresh, Quit and server restarts. Log out from the profile icon or the title screen. The game uses an HttpOnly session cookie renewed for one year on restore. Clearing cookies ends automatic sign-in. The server stores a salted password hash and a session token digest. The server saves setup, records, statistics, XP and completed championship rounds. Reloading ends an active drive. Earlier browser-only saves remain on the device and are separate from account profiles.

Use the arrows next to **My team** to switch immediately. Factory teams use their own paint when switching. With a custom team the arrows switch chassis and keep your team name and colors. Open **My team** to preview all ten cars. Use the four camera icons for the full car, front wing, open engine bay or helmet. Selecting another team keeps the inspection angle so you can compare parts. The halo is hidden during helmet inspection. The back arrow and Esc discard the preview and return to the previous screen. On first selection guests return to sign-in and account holders go to Modes. Open **Garage** at level 2 to tune the current car.

| Factory car        | Body design                                            |
| ------------------ | ------------------------------------------------------ |
| Red Bison RB-18    | Raised intake and undercut ramp                        |
| Ferrano F1-76      | Broad sidepods with raised outer lips                  |
| Mercedis W-14      | Narrow sidepods, vertical inlets and floor vanes       |
| McLeran MCL-37     | Teardrop sidepods and triple exhaust                   |
| Saubera SB-44      | High five-element wing and narrow airbox               |
| Alfa Tauris ATX-05 | Forward-swept five-element wing and twin cooling ducts |
| Alpino AP-524      | Curved four-element wing and single centre exhaust     |
| Willans FW-47      | Broad arched three-element wing and twin exhaust       |
| Aston Maren AM-24  | Wide sidepods, three air intakes and triple exhaust    |
| Haase HF-25        | Narrow swept three-element wing and low tail           |

These are fictional teams. Four families of bodywork share wheel positions and service mounts. Each car has its own wing geometry, engine cover profile, exhaust arrangement, helmet pattern and visor tint. The five tunable engine choices remain available across the grid. These body changes preserve the established team performance ratings.

You earn 50 XP per lap and 100 XP for finishing a race. The server keeps the XP total and ignores any total sent by the browser. It simulates multiplayer laps itself. Solo races run in the browser, so the server pays a solo lap only after the shortest time a car could need for it. Records and statistics are personal and unverified. At 600 XP, open **My team → Create custom team**, pick a chassis and enter a name. Preview the body color, accent and livery before saving. Custom teams retain the selected chassis performance.

Click your level beside your profile to see all 150 rewards. Each level costs 150 XP. The garage opens at level 2, custom teams at level 5 and the V12 at level 50. Levels 51–150 alternate cosmetic options with brake balance, cooling ducts, ride height and final drive. Find these under **Garage → 3D parts → Pro** and **Wheels**. Maximum level starts at 22,350 XP. Saved setups use factory defaults for locked components. Driver level scales single-player bot pace alongside the selected difficulty. Multiplayer uses standard performance parts.

### Braking and damage

Brake pressure builds and releases over time. The model estimates load transfer from mass, deceleration, centre-of-gravity height and wheelbase. Braking and turning share the available grip. Hard braking heats the discs, and sustained heat can reduce braking performance. Ease off the brakes as you turn in.

On a dry Apex International lap, expect around 7 laps on Soft, 11 on Medium or 18 on Hard before full wear. Skidding increases wear by 45%.

The game estimates lost impact energy from normal closing speed, effective mass and restitution. It uses that energy to dent the struck corner and check for a puncture. Worn tires are easier to puncture. A flat reduces grip, pulls to one side and can cause floor contact. It limits the car to about 107 km/h. Drive to the pits for a 5.2-second change, or press **R** for a 15-second change beside the track, also on the final lap and in multiplayer. Sparks can also appear on impacts or when the car bottoms out on kerbs. Use **B** to select tires and bodywork repairs separately. Enter the pits manually. These are simplified game models with tuned coefficients. Dents show on the wings, sidepods, engine cover and rims. A hit at 12 m/s costs about 10% of the bodywork, and only an impact of roughly 25 m/s bursts a fresh tire.

### Multiplayer

Open two browser windows on the same server with separate drivers. Choose **Multiplayer → Find unranked race** in each window for a two-lap race on a random circuit. For a private race, select a circuit, weather and lap count, then choose **Create party**. The other drivers enter the six-character party code and select **Join**. The host starts the race with 2–8 drivers.

The server runs the physics. Every multiplayer car has the same performance, whichever team you pick. The team changes only how the car looks. All cars use standard upgrades and automatic gears, and contact is on. The pause menu leaves the clock running. Drivers have 45 seconds to finish after the leader. A dropped client keeps retrying, and the server removes a driver after 30 seconds without contact. A driver who has not loaded the race 30 seconds after the start is also removed, so the others can begin. Rooms are temporary and local to the running server. One server holds up to 100 drivers. An account can run one race at a time. Keep the development and preview servers private and follow [Host it online](../README.md#host-it-online) for internet play. Ranked play is outside this build. After the flag your car rolls on, pulls over about 180 m past the line and switches off. The camera then follows a rival who is still racing, and later finishers see the parked cars. Results appear when every car has stopped.

### Display

The game fills the browser window or screen at any aspect ratio. Text and panels keep their 16:9 proportions. The pit strategy and circuit screens keep their content in a centred frame. High graphics is the default. High uses a 2048 × 2048 shadow map and supports up to 1.75× pixel density before the resolution slider. Adaptive resolution can temporarily reduce render resolution under load. Select Settings → Display → Fullscreen → Manual to disable automatic fullscreen requests on race or preview start. Press F or use the header button to toggle fullscreen. Browsers can block automatic requests. Esc can exit fullscreen before it reaches the game.

## Customize your car

Choose from ten cars. **Garage → Livery** lets you enter a driver name and race number, or choose two custom colors. Your name appears on the rear wing and in the results. **Garage → 3D parts** changes the vehicle mesh immediately. Switch between Full car, Wheels, Engine, Rear, Nitro, Gearbox and Cover views. The full car rotates automatically. Select a view icon to inspect a component. Nitro preview appears with a tank installed. The garage saves changes automatically. Enter a new session to drive the modified car.

| Part                  | Options and effects                                                                                                                                                                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rims and tire stripes | Choose from ten rims, nine stripe styles and five tread designs. These are cosmetic. The tire compound determines grip and wear.                                                                                                                                                                        |
| Body and fin          | Seven body kits and six fin profiles. Sprint reduces load and drag. High downforce increases both. The six engine covers are cosmetic.                                                                                                                                                                  |
| Transmission          | Four eight-speed sets. Standard balances acceleration and speed. Short favors exits, Close keeps upper gears nearer together and Long favors straights. Open Gearbox to compare redline speeds and choose Manual or Auto.                                                                               |
| Engine                | V6 hybrid, V8 stacks, twin turbo, V10 sprint and V12 GT. Tune intake, injectors, ECU, cooling, headers and ignition. The panel shows the selected component’s effects and the combined changes to torque, fuel consumption and engine wear relative to the factory V6. These are fictional game values. |
| Nitro                 | Blue adds 6 m/s² for 4 seconds per tank. Purple gives 7.5 for 3.2 seconds, Red gives 9 for 2.6 seconds, and Orange gives 4.8 for 5 seconds. Two tanks double the duration. Full service replenishes the tanks.                                                                                          |
| Diffuser              | Extended and deep-channel designs add 9% and 18% to the base aero load term and 1.6% and 3.2% to the drag term.                                                                                                                                                                                         |
| Paint                 | Team colors, Glacier, Carbon, Crimson, Racing green or Champagne. Select a custom race number from 1–99 or use 0 for the team default.                                                                                                                                                                  |

**Garage → Car setup** and the **Car setup** tab before a session let you choose a tire compound, starting fuel, engine mode, wing and brake pressure. Carrying less fuel in the 100-liter tank improves acceleration. A high wing increases drag and grip. Firm brakes trade more stopping power for less turning response under braking. Check estimated fuel range and tire life on the circuit card. Skidding shortens tire life. Wet tires grip better in rain and wear rapidly on dry asphalt.

## Controls

These are the default controls. To change them, open **Settings → Controls**, click a box, then press a key, a mouse button or turn the wheel. Each action takes up to three inputs. Esc cancels, Delete clears a box and **Reset to defaults** restores the table below. An input moves to its new action, except that nitro and the gears may share one. Left and right Shift, Ctrl or Alt count as the same key. Esc always pauses. Your profile saves the controls.

| Input                        | Action                                                                                                                                                                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W / up arrow                 | Throttle                                                                                                                                                                                                                            |
| S / down arrow               | Brake. Keep holding after the car stops to reverse at up to 29 km/h                                                                                                                                                                 |
| A / D or left / right arrows | Steer                                                                                                                                                                                                                               |
| Space                        | Handbrake. Hard cornering with the handbrake can cause a spin                                                                                                                                                                       |
| M                            | Toggle manual or automatic                                                                                                                                                                                                          |
| Shift or Ctrl                | In automatic, hold either while accelerating above 18 km/h to use nitro. Watch the color-coded charge bar. In manual, shift up or down                                                                                              |
| X or Z                       | In manual, shift up or down. A lower gear pulls harder and slows the car more when you lift off. The gearbox refuses a gear that would over-rev the engine                                                                          |
| E                            | Hold to reduce drag when DRS is available on dry straights above 108 km/h                                                                                                                                                           |
| F                            | Toggle fullscreen                                                                                                                                                                                                                   |
| N                            | Nitro in either gearbox mode                                                                                                                                                                                                        |
| G                            | Cycle Economy, Standard and Attack power modes for the current session                                                                                                                                                              |
| B                            | Pause to plan the next stop, change the target fuel level, choose tires and select maintenance                                                                                                                                      |
| T                            | Cycle the compound for the next stop                                                                                                                                                                                                |
| P                            | Toggle the service reminder. You steer and brake yourself                                                                                                                                                                           |
| C                            | Cycle Chase, Cockpit, Front, Broadcast, Trackside, T-cam, High chase and Helicopter views                                                                                                                                           |
| R                            | With a burst tire, stop beside the track for a 15-second tire change with the same compound. Otherwise recenter on the road, which invalidates the lap and adds three seconds in races. Recentering is not available in multiplayer |
| Esc                          | Pause or resume, including restart and exit options. In Chrome and Edge the game stays in fullscreen; hold Esc to leave it. Other browsers leave fullscreen, and **Resume** returns to it                                           |

**Statistics** opens a 3D view of the selected circuit. Rotate with the arrows or choose 2D for the pit lane diagram.

Use the arrow keys and Enter on the single-player menu, or click controls. Drag the vehicle in the showroom to rotate. Settings control graphics, resolution, audio, steering response, camera, field of view, transmission and default difficulty.

Standard Gamepad API mapping uses the left stick, triggers for acceleration and braking, A for handbrake, B for reset, X for nitro, Y for camera, shoulders for manual shifting and Start for pause. Use the mouse or keyboard for menus.

## Competition

- **Quick Race** puts you sixth on a ten-car grid for 3, 5, 10 or 20 laps. Early throttle incurs a three-second penalty. Extended excursions beyond the kerb add two seconds and invalidate that lap. Finishing time includes penalties. The simulation runs remaining drivers to the finish after you cross.
- **Championship** visits Apex International, Port Azure, Dune Grand Prix, Coastal Speedway, Summit Ridge, Glacier Pass, Maple Valley and Neon Marina. Each round awards 25, 18, 15, 12, 10, 8, 6, 4, 2 and 1 points. Each of the ten teams now fields one driver. Existing driver points are retained and team totals follow the new roster. Car hardware, initial setup, race length, weather and difficulty carry through the season. Continue from the standings after each race.
- **Time Trial** records three sectors and a sampled ghost for your best valid lap per circuit and weather. The timer begins at the line. Pause and restart for a fresh run.
- **Practice** allows unlimited laps. Use it to compare gearing and compounds. Soft tires have the most dry grip and wear out faster than medium and hard tires. Use B to configure a stop or P to toggle the reminder.

### Pit strategy

To watch the sequence without racing, open **Garage → Pit stop preview**. This runs a sample service with worn tires, a partial tank and damage. It uses your current car and fits your chosen compound. The preview ends back in the garage and does not advance your career. Click Exit preview to return early.

The pit entrance closes for the final lap of every race, including one-lap races. Practice and Time Trial keep it open.

Press **B** to inspect the car, compare tire sets and edit your plan. **Save pit plan** applies the choices. Resume or Escape discards edits. After you cross PIT IN, confirm the tire, fuel and repair choices or choose **Skip service** to drive through. In multiplayer the race clock continues while you choose. After confirming, stop in the yellow box yourself. Advice and saved plans never steer or brake for you. P toggles a reminder. The pit road splits from the track after the PIT IN sign and joins it again after the boxes. Each team has its own box with its name and color. Yours is the yellow YOUR BOX.

Follow the yellow branch on the minimap. Slow before the **PIT IN** sign, steer right of the divider, then brake to a stop inside the yellow **STOP 01** box. You can drive past without stopping. The limiter caps speed at 72 km/h in the lane. After service, accelerate and merge left at EXIT. Stay on the main straight to skip the stop.

Dynamic weather starts dry, builds rain from 45 to 90 seconds, stays wet until 140 seconds and dries by 200 seconds. The cycle repeats every 210 seconds. The red Soft, yellow Medium and white Hard tires are slicks. Green Inter tires have shallow channels for damp asphalt. Blue Wet tires have deeper grooves for heavy rain. The grip index uses 100 as the baseline. The tire life estimate assumes steady conditions and no sliding. Choose **Garage → 3D parts → Tire stripe → Compound** to use compound colors instead of a custom white stripe.

- Check Change tires to fit the selected compound or uncheck it to keep the current set.
- Set the fuel target to the minimum number of liters you want to leave with. A zero target skips refueling. Existing fuel is retained.
- Skip leaves wear and damage alone. Bodywork repairs collision damage with a front-wing swap. Full service also restores engine health and replenishes nitro.
- Tasks run in sequence for both player and AI. Allow 0.8 seconds for arrival and release, 4.4 seconds for the four-wheel change and 1.6 seconds of hose handling plus 15 liters per second for any fuel added. Body repairs and engine service add time according to damage and wear. A full service also replenishes spent nitro. Only requested work with an effect runs. The displayed estimate uses current wear, damage and fuel, so it may change before arrival.

Port Azure, Coastal Speedway, Glacier Pass and Neon Marina use revised layouts. They have new record and ghost slots.

## Scope

The handling model uses distance along a spline, lateral displacement, heading error and tire slip at a 120 Hz simulation rate. Steering assist damps yaw. Damage reduces torque. The simulation estimates demanded lateral acceleration from speed squared divided by turn radius, subtracts longitudinal grip use and progressively builds slip. Countersteer to recover. Suspension motion and spins are visual approximations, with bounded lateral movement and forward travel. AI drivers use a separate curve lookahead and traffic model. Pit control, proximity collisions, position gaps and DRS rules are simplified. The pit lane runs parallel to the start straight behind a divider. A speed limiter engages at the divider. Weather is selected per session. Cars share a base mesh with team-specific nose, sidepods, inlets, rear wing angle and vents. The hardware, pit crew, crowd and scenery are stylized procedural meshes. The pit camera follows the wheel guns, wheel exchange, fuel coupling, bodywork and engine work. The mechanic joints use procedural inverse kinematics. The animations follow the service clock and are not a mechanical disassembly simulator. Rival cars use simplified geometry and a separate performance model.

Use **Drivers** above **Garage** to design your driver, as a guest or signed in. Choose a male or female build, a suit style, a hair style and colors for the suit, trim, gloves, boots, helmet, helmet graphic, visor and hair. Other players see the design in multiplayer. New accounts open this screen first. Finish in the top three to see your driver on the corresponding podium step. Other finishers appear in parc fermé. The visual budget uses contact shadows, environment lighting, instancing, simplified rivals, distance culling and adaptive resolution. There is no screen-space ambient occlusion or motion blur. Engine audio blends a generated motor loop with RPM-driven firing harmonics, shift cuts and downshift blips. Track effects include brake friction, tire slip, kerbs, opponents, rain and the main grandstand. Settings → Audio controls the mix. Menu music defaults to 25%. The four user-supplied NEFFEX tracks loop in order, starting with Grateful, then Fight Back, Flirt and Cold. The playlist pauses in a race or hidden tab. Playback may need a click after opening the game. See [TESTING.md](../TESTING.md) for checks and unverified hardware.

### Design references

The [F1 technical overview](https://www.formula1.com/en/latest/article/drivers-teams-cars-circuits-and-more-everything-you-need-to-know-about.7iQfL3Rivf1comzdqV5jwc) informed the wing and drag tradeoff. [F1's W14 analysis](https://www.formula1.com/en/latest/article/tech-analysis-mercedes-stick-to-their-guns-on-unique-sidepod-design-with-new.3mk8c8ec2hThECsxtusEdm) informed sidepod cooling details. [OpenStax](https://openstax.org/books/physics/pages/6-key-equations) gives the centripetal acceleration relation. The handling coefficients, equipment choices, nitro, refueling and service procedures are fictional gameplay mechanics.
