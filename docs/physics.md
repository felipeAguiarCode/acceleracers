# Driving model

Midnight Miami Drift's handling is original arcade handling in the spirit of OutRun 2: a planted car that answers the wheel instantly, and drifts that come from technique (brake tap, quick down-up shift) and are held with throttle and steering. It runs in Rapier (`@dimforge/rapier3d-compat` 0.21.0) under a thin rules layer, at a **fixed 1/120 s step**. Rendering interpolates between the last two steps, so motion stays smooth at any refresh rate.

Units: metres, km/h for gameplay speed, radians internally. Positive steering, slip, lateral offset and road curvature all point to the **driver's right** (`right = forward × up`). `?model=legacy` runs the older road-space model for comparison.

## Layers

| Layer | File | Role |
| --- | --- | --- |
| Rules | `src/game.ts` | Timers, drift-technique triggers, gearbox and torque, scoring, missions, checkpoints, clock, result rank. `beginStep` runs before motion, `endStep` after it. |
| Track | `src/track.ts` | The course centreline (analytic heading and elevation, 2 m samples, cubic Hermite positions), curvature, and world → course projection. No DOM. |
| Physics | `src/physics/vehicle.ts` | The Rapier world: player body, guard rails, traffic bodies, contacts, telemetry and respawn. |
| Drift director | `src/physics/director.ts` | The GRIP → ENTRY → DRIFT → RECOVERY state machine and its control laws (pure functions). |
| Tuning | `src/physics/handling.ts` | Every per-car constant and shared gain, adjustable in the browser with the `?debug` overlay. |
| Traffic | `src/traffic.ts` | Seeded traffic in both directions, stepped inside the same fixed step. |
| Two wheels | `src/twoWheel.ts` | The two-wheel driving state machine (pure functions): phases, balance, impacts, width and handling scales. |

Order inside one step: `beginStep` → traffic and kinematic bodies → vehicle control → `world.step()` → contacts and near misses → telemetry back into the game state → respawn check → `endStep`.

## The physics world

The world is **flat**: gravity is 0, the player is a dynamic body that only translates in x/z and only rotates about y (yaw), and every collider sits at the same height. Ride height and pitch come from the track at the projected distance when drawing. There is no ground collider and no suspension, so there are no trimesh seams or springs to jitter at 350 km/h.

- **Player:** a rounded cuboid sized from the car length, with CCD on and no sleeping. Low friction and slight restitution, so wall hits glance off instead of sticking.
- **Guard rails:** 10 m cuboids with their inner faces at ±9.55 m, kept in a sliding window around the player (60 m behind, 140 m ahead).
- **Traffic:** kinematic cuboids moved with `setNextKinematic*`, so the solver sees their real velocity. Oncoming cars are rotated 180°. Since R295 they are a pool bound to the logical cars inside a bubble around the driven cars (see below).
- **Collision groups:** player, rail and traffic. After a respawn the player ignores traffic for 1.5 s.

Control acts on **velocities, not forces**. Each step the director rotates the velocity vector and sets the angular velocity; Rapier then resolves the contacts. Persistent `addForce` calls are avoided.

## Grip

The wheel is smoothed (keyboard ramp in `input.ts`, then a per-model rate). In grip, a target yaw rate comes from the steering angle and speed, capped by each car's lateral grip (`gripAccel`). An understeer assist makes the car run wide instead of spinning when the wheel asks for more than the grip allows.

Arcade touches:

- **Side-step:** steering *changes* add a short sideways velocity, so lane changes and left↔right reversals are instant while a held wheel still corners on grip alone.
- **Straightening:** releasing the wheel relaxes the path back parallel to the road. The road's own rotation is not added, so a bend taken with a neutral wheel still runs wide. The car never steers itself through corners.

## Drift techniques (rules layer)

A drift needs at least **75 km/h** and steering, plus one trigger:

1. **Brake tap:** releasing the brake with throttle held opens a 0.65 s window. With throttle held throughout, the drift starts on the tap. A brake held longer than 0.2 s is braking, not a drift.
2. **Shift flick (MT):** down then up (Q → E) within **0.45 s** while steering. It kicks 15% harder, skips the early-shift and over-rev penalties, and returns to the original gear.
3. **Downshift + throttle (MT):** a downshift opens a 0.75 s window for throttle and steering.
4. **Tap key (Space):** optional shortcut.

A new trigger with the wheel toward the other side **transfers** the drift: the side flips, the combo is kept and a `drift-transfer` event fires.

## Drift director

With side `s` and steering into the slide `a = s · steer`:

- **Target angle:** `β_t = s · [β_min + (β_max − β_min) · ((a − 0.1) / 0.9)^0.8]`.
  - A neutral wheel holds `β_neutral` for `neutralTime`.
  - Counter-steer (a ≤ −0.2) goes to RECOVERY.
- **Yaw:** a PD law toward `β_t`, with gains `Kp = ω²` and `Kd = 2ζω` per phase. Yaw acceleration and yaw rate (2.6 rad/s) are limited.
- **Carve:** the course follows the road curvature ahead (60% of it when sliding against the bend), plus a correction that keeps the car off the edges, within a lateral acceleration budget (`driftAccel`). This is the OutRun feel: the car draws the bend sideways with almost no speed loss.
- **Blend:** grip ↔ drift mixes by λ, which rises on entry and follows the remaining angle in recovery, so grip comes back without a snap.
- **Guards:**
  - Above 55° the angle gain is multiplied by 2.5, and 62° forces recovery.
  - After a crash the car recovers without scoring.
  - It respawns in a free lane at 60 km/h or more after 2 s stuck, 1.2 s facing backwards, or leaving the road.

| | F40 | 458 Italia | Aventador SVJ |
| --- | --- | --- | --- |
| Mass / inertia / wheelbase | 1250 / 2300 / 2.45 | 1450 / 2700 / 2.65 | 1600 / 3300 / 2.70 |
| β min / max / neutral (°) | 26 / 44 / 18 | 24 / 40 / 18 | 22 / 38 / 17 |
| Entry kick (rad/s) / neutral hold (s) | 1.8 / 0.40 | 1.4 / 0.55 | 1.3 / 0.50 |
| ENTRY ω, ζ | 6.5, 0.55 | 7.0, 0.70 | 6.5, 0.65 |
| DRIFT ω, ζ | 6.0, 0.75 | 6.5, 0.95 | 6.0, 0.90 |
| RECOVERY ω neutral / counter | 4.5 / 6.5 | 5.0 / 7.5 | 4.5 / 7.0 |
| Carve gain / drift accel (m/s²) | 2.2 / 14 | 3.0 / 16 | 2.6 / 15 |

The F40 overshoots its target angle (twitchy), the 458 settles quickly into a big, stable angle, and the SVJ is heavy and fast.

These three are the reference characters (`TWITCHY`, `BALANCED`, `HEAVY` in `handling.ts`). The other forty-three cars start from the closest one and change only mass, inertia, wheelbase, grip, angle range and kick:

- From the F40: F430, F1 LM, Elva, 288 GTO, Dino 246 (1,080 kg, 2.34 m wheelbase) and Dino 246 GTS (1,100 kg), AE86, Silvia S13, 911 Carrera RS (1,075 kg, short 2.27 m wheelbase, strong kick: the rear-engined pendulum), 166 MM Barchetta (820 kg, 2.2 m wheelbase, the lightest car), 911 Turbo 930 (1,195 kg, 2.27 m), RX-7 FC3S and FD3S (1,220 and 1,260 kg), Fairlady Z S30 (1,050 kg), Silvia S14, 180SX and Sileighty (1,190 to 1,240 kg).
- From the 458: 488 Pista, SF90 XX, Roma, Testarossa, 512 TR, Huracán EVO, Temerario, 570S, Supra, 300ZX Z32 (1,510 kg), NSX (1,370 kg) and the modern police cars (Urban '10, Saba V12 '95).
- From the SVJ: 812 Superfast, 12Cilindri, Countach 25th Anniversary, Countach 5000 QV, Diablo SV (1,530 kg, 2.65 m wheelbase), Revuelto, Skyline GT-R R34, Skyline GT-R R32 (1,430 kg, 20–37°, four-wheel drive), the older police cars (Fairheaven, Negotiator, Phoenix, Crown Victoria, Thunderbolt: 1,620 to 1,800 kg, 2.84 to 2.95 m wheelbase, 44°–47° angles) and Cab 2001 (1,780 kg, 2.91 m wheelbase, wide 26°–48° angle range and a long neutral hold: soft, slides a lot, holds long drifts).

## Cars and transmission

| Car | Gears | Game speed cap | Indicated upshift speeds, km/h |
| --- | --- | --- | --- |
| Ferrari F40 | 5 | 324 | 78 / 126 / 179 / 239 |
| Ferrari 458 Italia | 7 | 325 | 74 / 108 / 145 / 189 / 236 / 286 |
| Lamborghini Aventador SVJ | 7 | 350 | 80 / 124 / 171 / 218 / 269 / 312 |
| Toyota Sprinter Trueno GT-APEX (AE86) | 5 | 292 | 72 / 116 / 165 / 222 |
| Nissan Skyline GT-R (R34) | 6 | 312 | 78 / 122 / 170 / 224 / 276 |
| Mazda RX-7 Type R (FD3S) | 5 | 306 | 78 / 124 / 174 / 232 |
| Honda NSX (NA1) | 5 | 310 | 80 / 128 / 180 / 238 |
| Porsche 911 Turbo (930) | 4 | 296 | 86 / 142 / 204 |
| Ferrari 166 MM Barchetta | 5 | 270 | 70 / 112 / 160 / 214 |
| Porsche 911 Carrera RS | 5 | 300 | 76 / 122 / 172 / 232 |
| Miami Cab 2001 | 4 | 290 | 92 / 158 / 224 |
| Police Fairheaven LT '80 | 4 | 290 | 90 / 156 / 222 |

The full table for all forty-seven cars is in the README. Each car also names an engine sound (`engineSound`): the recordings of the closest engine layout (flat-plane V8, twin-turbo V8, cross-plane American V8 for the cab and the V8 police cars, V10, V12, inline four, turbo inline four or turbo inline six) with the synth layer at its own cylinder count.

Handling presets for the Japanese cars (`src/physics/handling.ts`): the AE86 (950 kg) and Silvia S13 are light and twitchy, with a wide drift angle (up to 46° and 45°) and a strong kick, so they step out easily. The Supra is balanced. The four-wheel-drive Skyline is heavy and grippy, with a narrower angle (20–36°) and a softer kick, so it needs more provocation.

These numbers are gameplay calibrations, not a mechanical simulation. In MT, each gear caps speed, torque drops below the power band, and an early upshift reduces acceleration. A shift at the flashing light gives a short boost and points, and a downshift above the new gear's ceiling engine-brakes. AT follows the same map.

While drifting, engine force is scaled to 0.8 with a small angle-dependent loss, so a held drift keeps roughly the speed of the line. Off the road (|lateral| > 7.6 m) drag rises sharply. There is no reverse.

## Collisions

Severity comes from the approach speed along the contact normal, using the velocity from before the step.

- **Guard rail:** below 3.5 m/s (or under about 2.5°) a contact is a free **scrape**: sparks and sound, and the drift survives. A harder hit is one `wall` collision, counted only when contact begins: −1 s, and speed loss scaled by severity.
- **Traffic:** one `traffic` collision at the start of contact: −2 s, with speed loss scaled by the closing speed. A head-on hit with an oncoming car is the worst case.
- **Near miss:** passing a car with less than about 1.7 m of clearance, without contact.

## Two-wheel driving

An extension of the normal steering, not a separate vehicle model. `stepTwoWheel` runs inside `vehicle.step`, right after `beginStep`, and its scales feed the existing code paths:

- **Input:** a modifier (left Shift; the right stick or R3 on a gamepad) plus a direction. The lean starts on a fresh press of either one, at **60 km/h** or more, with no drift running and no recent crash or respawn ghost. The first side locks; the direction can then be released and steers normally. Releasing the modifier ends the move.
- **Phases:** NORMAL → ENTERING (250 ms) → ACTIVE ⇄ UNSTABLE → EXITING (200 ms) → NORMAL, plus FAILED (400 ms: a short lurch, then the drop). The body angle sits between 35° and 45° and never goes past 45°.
- **Handling while up** (eased in and out with the lean):

  | | Scale | Applied in |
  | --- | --- | --- |
  | Collider width | 0.70 | `collider.setHalfExtents` on the player's rounded cuboid (0.98 m → 0.686 m half width) |
  | Acceleration | 0.95, fading to 1 between 85% and 97% of top speed | `integrateSpeed` (`accelScale`), so the top speed is unchanged |
  | Braking | 0.90 | `integrateSpeed` (`brakeScale`) |
  | Steering | 0.85 | the steering input before `smoothSteering` |
  | Lateral grip | 0.85 | the director's `gripScale` (grip cap and limit only; the drift law is untouched) |

- **Balance:** there is no bar and no time limit. Fast steering changes at very high speed, hard braking and rail contact drain it; corners alone wobble the car but never knock it down. Below 0.55 the phase is UNSTABLE and the wobble grows; above 0.72 calm driving recovers it. Nothing is random.
- **Exits:** releasing the modifier lands normally. A drift trigger wins: the car comes down in 120 ms and the drift starts as before. Below **40 km/h** it drops by itself. After a forced exit or a fall the modifier must be released before the next lean.
- **Impacts:** each collision event goes to `twoWheelImpact(severity)`: light (below 0.5) wobbles, moderate (0.5 to 0.95) makes it unstable, severe knocks it down. The usual collision rules still apply.
- **Events:** `two-wheel-start` (message `TWO-WHEEL DRIVING`, value = side), `two-wheel-land` (severity = landing strength) and `two-wheel-fail`. `model.reset()` and respawns return to NORMAL at full width.

## Course, traffic and clock

There are three **circuits** (`src/circuits.ts`). `selectCircuit(id)` swaps the live bindings that the rest of the game reads (`STAGES`, `TOTAL_DISTANCE`, `ROSSO_TRACK`, the road profile and `LANES`) before a race:

| Circuit | Stages | Road | Clock / traffic scale |
| --- | --- | --- | --- |
| Costa Rossa | five 3.5 km stages, 17.5 km: Riviera Azzurra, Passo del Sole, Costa Dorata, Scogliera del Vento, Capo Rosso. Tightest radius about 243 m, steepest grade 6.7%. | 4 lanes, rails at ±9.6 m | 1 / 1 |
| Tsukimi Touge | four 2 km stages, 8 km downhill, about 324 m of descent, five hairpins in stage 2 | 2 lanes, rails at ±6.9 m | start 0.82, bonus 0.95 / traffic 0.4 |
| Midnight Miami | five 3 km stages, 15 km | 4 lanes, rails at ±9.6 m | start 0.95, bonus 0.9 / traffic 1 |

On the pass the road profile has `gradeShare: 1`, so the slope acts on speed: each step adds `−g · 3.6 · grade` km/h per second (`gradeAccel` in `integrateSpeed`). Downhill the car gains speed off the throttle, so the hairpins need braking. On the flat circuits the share is 0 and grades are visual only.

Every course runs the whole circuit; the **courses are difficulty levels** (`src/courses.ts`) that set:

- **Traffic:** car count (0 on the free run STRADA LIBERA, 12 to 36 otherwise, scaled by the circuit), speed ranges, and direction. On two-way roads, oncoming cars use the left lanes and the rest keep right.
- **Clock:** start time (96–100 s, 120 s on the free run) and checkpoint bonus (+70 to +75 s, +90 s on the free run), scaled by the circuit's `timeScale`.

On the free run (`noTraffic`), missions that need traffic (overtakes and near misses) are never drawn.

Traffic is seeded (xorshift) and recycled far ahead once it falls 75 m behind, always into a lane of its own direction.

**Traffic bodies: pool and bubble (R295).** The logical cars all advance every step, and everything the player sees, hears and scores reads them. Only the physics bodies are pooled (`src/physics/trafficPool.ts`, wired in `createCarWorld`):

- **The pool.** `min(20, course cars)` kinematic bodies, none on a course without traffic, made at the first reset after the driven cars. Free bodies are parked at y −40, far down the z axis, disabled, with no collision groups. A body goes available → reserved (bound and teleported onto its car, contacts off) → active (contacts with the player on, after one step following the car) → releasing → available. It grows by 4 when dry (counted, logged). A new circuit builds a new world and a new pool.
- **The bubble.** Measured along the course from each driven car. The active zone runs from −40 m to +40 m, the preparation zone to +80 m, and each edge is pushed out by the closing speed (plus 15 m/s) over 1.5 s. The retention zone adds 30 m before a release. A car keeps its body for 2.5 s after a contact and while it touches anything. The bubble is judged every 6 steps; active bodies follow every step.
- **Why the order of creation matters.** Rapier orients a contact pair by collider handle, and a body's handle depends on when it was made. Pool colliders made before the player's collider flip the pair's normal and change the outcome of contacts, so the pool is created lazily, after the driven cars. With that, `development/perf/traffic.ts` gives bit-identical races with the pool on and off in every single-car run. The duel run parts at one step where two rail contacts begin together: the broad phase's discovery order follows its tree of every collider, and the game without the pool parts from itself at the same step when one far static box is added. The duel's own logic (AI, overtakes, SP) never reads the bodies.
 Only cars going the player's way count as overtakes; dodging an oncoming car counts as a near miss.

Missions are drawn from a seeded generator, and their targets grow with the stage (level 0–3). Each completed mission adds points and 4 seconds, and each checkpoint adds 1,000 points plus the course bonus. The result rank (S/A/B/C, D on time-out) needs score, drift distance and missions together; the targets assume the full road and scale with the distance actually run.

## Integration

- `createGame(carId, transmission, seed?, startStage = 0, time = DEFAULT_COURSE.time, noTraffic = false)` creates a running race on the selected circuit. `startStage > 0` starts at that checkpoint (practice and tests).
- `createSimulation('rapier' | 'legacy')` resolves once the WASM is ready. `simulation.step(state, traffic, input, 1/120)` advances one fixed step and returns UI/audio events. `simulation.reset(state, traffic)` places the car and traffic.
- `createTraffic(seed, courseTraffic)`, `configureTraffic(traffic, config)` and `resetTraffic(traffic, seed, startDistance)` set up the course's traffic.
- `shiftGear(state, 1 | -1)` returns a shift event or `null`. `getRpm` and `getGearLimit` expose presentation values.
- `collide(state, 'traffic' | 'wall', severity)` and `registerNearMiss(state)` are the rule hooks the physics layer calls.
- `score` holds confirmed points; `comboScore` is the live, unbanked drift.

The tests cover the gearbox, drift techniques and transfers, two-wheel driving (phases, limits, impacts, a gap that only fits on two wheels, unchanged top speed in six cars), director convergence, rails and CCD at 97 m/s, traffic in both directions, near misses, the five-stage clock, the courses, skills, interpolation, deterministic replay and a 200-script fuzz run.
