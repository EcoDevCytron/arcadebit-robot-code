# ROBOT:CODE: program Cytron micro:bit robots without a laptop

ROBOT:CODE is a tile-based programming environment that runs on the **Cytron ARCADE:BIT** handheld. It is inspired by
Microsoft MicroCode. Students build **WHEN → DO** rules from picture tiles with the D-pad and press **GO**. The
program then goes to the robot over the micro:bit radio, and the robot runs it on its own.

It works with five robot types:

| Robot type | Driver board | What it has |
|---|---|---|
| **ZOOM:BIT** | REKA:BIT | Maker Line sensor, ultrasonic sensor, headlights, 2 RGB LEDs, servos S1–S4 |
| **BEETLE:BIT** | REKA:BIT | claw on servo S1, Maker Line sensor, ultrasonic sensor, 2 RGB LEDs, servos S1–S4 |
| **STRIKER:BIT** | MOTION:BIT | ball shooter on servo S1, motors M1 (right) and M3 (left), 2 RGB LEDs, servos S1–S8 |
| **rero:micro** | rero:micro | 3 IR line sensors, ultrasonic sensor, 7 RGB LEDs |
| **MOTION:BIT** | MOTION:BIT | any robot you build: left motor M1 (and M3), right motor M2 (and M4), servos S1–S8, optional Maker Line and ultrasonic sensor |

The project has these files:

| File | What it is |
|---|---|
| `RobotCode-ARCADEBIT.hex` | the editor: flash it onto the micro:bit **V2** inside the ARCADE:BIT |
| `RobotCode-ROBOT.hex` | the robot runtime: flash it once onto the micro:bit **V2** inside **any** of the robots above |
| `RobotCode-Save.html` | the laptop page for **Save to laptop** (open it in Chrome or Edge) |

The robot hex finds out at power-on which driver board it is plugged into (REKA:BIT, MOTION:BIT or rero:micro). The
editor tells it which robot is built on that board (for example ZOOM:BIT or BEETLE:BIT).

![start](docs/screenshots/1_start.png) ![home](docs/screenshots/2_home.png) ![editor](docs/screenshots/3_editor.png)

## Setting up (teacher, once)

1. Plug each robot's micro:bit into a computer and drag **`RobotCode-ROBOT.hex`** onto the `MICROBIT` drive. The same
   file works for every robot.
2. Plug the ARCADE:BIT's micro:bit in and drag **`RobotCode-ARCADEBIT.hex`** onto it.
3. That's it. After this, students only need a computer for *Save to laptop*.

When a robot is switched on, it scrolls its **name** on its LEDs (5 letters, for example `zuvov`). Then it shows an **R**
(no program yet) or a **▶** (a saved program is ready).

## How students use it

The ARCADE:BIT opens on a start page with the Cytron Education logo. Press **A** to reach the home screen.

1. **Type: …** on the home screen: choose your robot type (ZOOM:BIT, BEETLE:BIT, STRIKER:BIT, rero:micro or
   MOTION:BIT). The tile picker then shows only the tiles that robot can do.
2. **Pair: …**: pick your robot from the list.
   * The closest robot is at the top, and it flashes and beeps when you pick it.
   * The list shows each robot's driver board.
   * If the robot's board does not match the chosen type, ROBOT:CODE switches the type for you.
3. **Code my robot**: choose one of 3 program slots and build rules.
   * The D-pad moves the cursor, **A** picks or changes a tile, and **B** goes back up to the toolbar and then home.
   * **Purple tiles = WHEN**: a sensor, then up to 2 filters. An empty WHEN means *always*.
   * **Blue tiles = DO**: an action, then up to 4 modifiers.
   * The number on the left of a rule opens a menu: insert, delete, move or copy the rule.
   * A program has 5 pages. The *switch page* tile jumps between them, and page 1 runs first.
   * A tile with a **red cross** is one the chosen robot doesn't have. Rules with a red-cross tile are skipped when
     the program is sent.
4. **GO** sends the program and opens the **Run** screen.
   * It shows the robot's distance and line sensor readings live.
   * The ARCADE:BIT buttons are passed to the program (*ARCADE:BIT button* tiles).
   * Hold **A** to stop the robot, hold **B** to go back.
5. **Drive (remote)**: drive the robot live with the D-pad.
   * **B** switches the lights: headlights on ZOOM:BIT, white RGB LEDs on the others.
   * **A** is the horn. On BEETLE:BIT it grabs and lets go; on STRIKER:BIT it shoots and opens.
   * Hold **B** to go back.
6. **Samples** shows only the samples that suit the chosen robot (see the table below).
7. **Save to laptop** makes a robot `.hex` file of a program on the laptop (see below).
8. **Help** is a list of 13 topics. Students pick one with **A** and turn pages with **< >**. Topics include
   getting started, choosing the robot type, pairing, writing rules, every tile, Save to laptop and troubleshooting.

| Sample | Robots |
|---|---|
| Obstacle dodger, Line follower | all except STRIKER:BIT |
| Remote control car, Dance party, Night patrol | all (headlights become RGB lights where there are no headlights) |
| Claw grabber | BEETLE:BIT |
| Striker remote | STRIKER:BIT |

The robot keeps its last program in flash. Switch it on and press **A** on the robot to run it, **B** to show its
name, **A+B** to stop.

The ARCADE:BIT checks the robot type before sending. The robot checks it too: if a program for a different board
arrives, the robot refuses it, keeps its old program, and the ARCADE:BIT shows **Wrong robot type!**.

![robot type](docs/screenshots/5_robot_type.png) ![samples](docs/screenshots/6_samples.png) ![help](docs/screenshots/7_help.png)

## Save to laptop

A student can keep a program as a file, or a teacher can collect programs and put them on robots with a laptop.

1. Connect the ARCADE:BIT's micro:bit to the laptop with a USB data cable.
2. On the laptop, open **`RobotCode-Save.html`** in **Google Chrome** or **Microsoft Edge**.
3. On the ARCADE:BIT choose **Save to laptop**, pick a program and press **A**.
4. On the page, click **Connect** and choose the micro:bit.
5. The page saves a file such as `RobotCode-BEETLEBIT-P1-20261216-1335.hex` to the **Downloads** folder. The
   ARCADE:BIT then shows **Saved!**.

The file is the robot runtime with the program built in. Dragging it onto any robot's `MICROBIT` drive installs
ROBOT:CODE *and* that program. The robot shows ▶ and runs the program when you press A. It can still be
reprogrammed from the ARCADE:BIT afterwards.

How it works:
* **ARCADE:BIT → page:** the ARCADE:BIT repeats one line over the micro:bit's USB serial (115200 baud) until the page
  answers `ROBOTCODE-OK`. The line is `ROBOTCODE:1:<program no>:<robot type>:<program bytes in hex>:<checksum>`.
* **Program slot:** the robot runtime has a fixed 880-byte slot that starts with a marker. The page finds it in its
  built-in copy of `RobotCode-ROBOT.hex` and writes the program into it, fixing each record's checksum
  (`tools/hexpatch.js`).
* **Robot start-up:** at power-on, a new built-in program is copied to the robot's flash once.

![save](docs/screenshots/8_save.png)

## Tiles

**WHEN (sensors → filters)**

| Sensor | Filters | Notes |
|---|---|---|
| page starts | | once, when the page begins |
| robot button A / B, logo touched, shaken, loud sound | | micro:bit V2 sensors on the robot |
| obstacle | closer than 10 / 20 / 30 cm, path clear (>30 cm) | ultrasonic; default closer than 20 cm. Not on STRIKER:BIT |
| line sensor | line left / middle / right, no line, all black | Maker Line, or the rero:micro's 3 IR sensors; default "any line". Not on STRIKER:BIT |
| light level | dark / bright | |
| timer | ¼ s, 1 s, 5 s (they add up) | default 1 s |
| ARCADE:BIT button | up / down / left / right / A / B | sent from the Run screen |
| radio number | 1–5 | from another robot's *send radio number* |

**DO (actions → modifiers)**

| Action | Modifiers | Robots |
|---|---|---|
| forward, backward, spin left/right, curve left/right | speed 1–5 (default 3), time ¼ s / 1 s / 5 s (add up; no time = keep going) | all |
| stop motors | | all |
| headlights | on / off / toggle, left / right side (default both) | ZOOM:BIT |
| RGB lights | 1 colour = all LEDs, 2 colours = left + right | all |
| claw / shooter | open, close (no modifier = toggle) | BEETLE:BIT (claw), STRIKER:BIT (close = shoot) |
| show picture | 5×5 LED drawing grid | all |
| play sound | up to 3 of: beep, car horn, siren, happy, sad, giggle, hello, twinkle, yawn, spring, soaring, mysterious | all |
| servo | S1–S4 (REKA:BIT) or S1–S8 (MOTION:BIT), 0°/45°/90°/135°/180° | all except rero:micro |
| send radio number | 1–5 | all |
| switch page | 1–5 | all |

**How rules run:** every 20 ms the robot checks the rules from top to bottom.
* State sensors (always, obstacle, line, light) fire for as long as they are true.
* Event sensors (buttons, shake, loud, logo, timer, radio, remote, page start) fire once per event.
* When two rules drive the motors, the **lower rule wins**.
* A move with a time ("spin right ½ s") keeps the motors until it finishes, so short manoeuvres like obstacle
  avoidance aren't cut off.

## Wiring used

Taken from the guidebooks and from Cytron's MakeCode extensions:
[pxt-zoombit](https://github.com/CytronTechnologies/pxt-zoombit) (ZOOM:BIT, BEETLE:BIT),
[pxt-rekabit](https://github.com/CytronTechnologies/pxt-rekabit),
[pxt-motionbit](https://github.com/CytronTechnologies/pxt-motionbit) (STRIKER:BIT, MOTION:BIT) and
[pxt-reromicro](https://github.com/ReRoKit/pxt-reromicro) (rero:micro).

**How the robot finds its board** (at power-on, before any pin is driven):

| I2C answer | Board |
|---|---|
| 0x08 | REKA:BIT |
| 0x40 (PCA9685) | MOTION:BIT |
| 0x50 (EEPROM), nothing else | rero:micro |
| nothing | no board: nothing is driven, unless the program is for rero:micro |

**REKA:BIT robots**

| Part | ZOOM:BIT | BEETLE:BIT |
|---|---|---|
| Motors | I2C 0x08, M1 = left, M2 = right | same |
| Servos | S1–S4 (I2C registers 1–4) | claw on S1: open 180°, closed 0° |
| Maker Line | P1 (analog) | P1 (port P1:P9) |
| Ultrasonic | trig P2, echo P12 | same (port P2:P12) |
| Headlights | left P13, right P15 | none |
| RGB LEDs | 2 × WS2812 on P8 | same |

**MOTION:BIT robots** (PCA9685 PWM driver at I2C 0x40, 50 Hz)

| Part | STRIKER:BIT | MOTION:BIT (own robot) |
|---|---|---|
| Motors | M3 = left, M1 = right | M1 + M3 = left, M2 + M4 = right |
| Servos | shooter on S1: open 150°, closed (shoot) 60°; S1–S8 | S1–S8 (PCA9685 channels 0–3 and 15–12) |
| Line / ultrasonic | none | Maker Line on P1, ultrasonic trig P2 / echo P12 (Maker Ports), if fitted |
| RGB LEDs | 2 × WS2812 on P8 | same |

**rero:micro**

| Part | Connection |
|---|---|
| Motors | PWM 10 kHz on P8 (left) and P16 (right); 512 = stop; P12 = motor enable |
| Line sensors | left P15, centre P14, right P13 (timed IR reading; uses the calibration saved in the robot's EEPROM) |
| Ultrasonic | P2 (one pin for trigger and echo) |
| RGB LEDs | 7 × WS2812 on P1 |
| Buzzer | P0 (the micro:bit V2 speaker plays too) |

## How it works

```
 ARCADE:BIT (editor)                         robot (one runtime for all)
 ┌──────────────────┐   radio group 147     ┌──────────────────────┐
 │ tile editor      │ ── program (bytes) ─▶ │ checks + saves flash │
 │ robot type       │ ◀── ACK per packet ── │ board detection      │
 │ samples, 3 slots │ ── drive / buttons ─▶ │ rule engine (20 ms)  │
 │ run / drive      │ ◀── sensor status ─── │ motors, LEDs, sounds │
 └────────┬─────────┘                       └──────────────────────┘
          │ USB serial
 ┌────────▼─────────┐
 │ RobotCode-Save   │ ── robot .hex with the program ─▶ Downloads
 │ .html (laptop)   │
 └──────────────────┘
```

* **Addressing:** every radio message carries the serial number of the micro:bit it is for, so a classroom of robots
  does not get mixed up. Robots answer *discover* after a random delay, with the board they found.
* **Program image:** a compact byte image, about 600 bytes at most. Byte 2 is the robot type.
  * It is sent in 12-byte chunks. Each chunk is acknowledged and retried.
  * The robot checks a checksum and the robot type before it accepts the program.
  * Programs saved by the first version, which had no robot type, are read as ZOOM:BIT programs.
* **Shared definitions:** `shared/ids.ts` holds the tile IDs, the robot types and what each one has, and the radio
  protocol. The build scripts copy it into both projects.
* **Look:** the colour theme uses Cytron Education blue `#0FA6DD` and orange `#F49A19` on white (see `palette` in
  `editor/pxt.json`). The start page logo is made from `Assets/CYTRON EDUCATION LOGO`.

```
shared/ids.ts          tile ids, robot types, radio protocol (edit here only)
editor/                MakeCode Arcade project for the ARCADE:BIT
  models.ts            robot type choice, which tiles each robot has
  tiles.ts             tile catalogue + grammar (which tile may follow which)
  icons.ts             tile pictures, small robot icon
  logo.ts              Cytron Education logo for the start page
  program.ts           rules/pages model, flash storage, samples
  link.ts              radio: discover, send program, drive, remote, status
  editor.ts            the rule editor, tile picker, LED grid
  screens.ts           start, home, robot type, programs, samples, pair, send, run, drive, save, help
  ui.ts                theme colours, lists, robot picture, sounds
  hw/arcadebit/        ARCADE:BIT hardware config (+ USB serial pins) + 5x5 LED driver
robot/                 MakeCode micro:bit project for every robot
  hw.ts                board detection + drivers (REKA:BIT, MOTION:BIT, rero:micro)
  engine.ts            rule engine
  main.ts              radio, program upload, built-in program slot, buttons, start-up
tools/
  hexpatch.js          writes a program into a copy of RobotCode-ROBOT.hex
  make-save-page.js    builds RobotCode-Save.html (runs after the robot build)
tests/                 logic, radio, hardware driver and save-to-laptop tests (run in Node)
```

## Rebuilding

```bash
cd editor && npm run build     # -> RobotCode-ARCADEBIT.hex
cd robot  && npm run build     # -> RobotCode-ROBOT.hex, then RobotCode-Save.html
```

* `editor/node_modules` is a link to `../ArcadeBit_Retro_Arcade/node_modules`, the shared Arcade toolchain. Run
  `npx pxt install` in `editor/` once after adding a dependency (the editor now uses `serial`).
* The robot uses its own `pxt-microbit` toolchain. Run `PUPPETEER_SKIP_DOWNLOAD=1 npm install` if you reinstall it.
* C++ parts are compiled by the MakeCode cloud build service, so building needs internet.
* **Always rebuild the robot after changing it**, so `RobotCode-Save.html` carries the same robot hex.

The tests use the TypeScript compiler bundled with pxt-core:

```bash
TS=robot/node_modules/pxt-core/built/web/typescript.js
node tests/test_logic.js . $TS   # grammar, storage, samples for every robot type, rule engine
node tests/test_radio.js . $TS   # upload over a lossy radio, wrong-robot refusal, built-in program
node tests/test_hw.js    . $TS   # exact I2C bytes / pin values for each board
node tests/test_save.js  .       # writing a program into the real robot hex
```

## Limits and notes

* Both micro:bits must be **V2** (sounds, logo, microphone, flash storage). The built-in program slot is only in the
  V2 part of the robot hex.
* Save to laptop needs Chrome or Edge (Web Serial) and a USB **data** cable.
* Radio numbers between robots are heard by every ROBOT:CODE robot in range.
* What was checked, and how:
  * Editor screens: in the MakeCode Arcade simulator.
  * Protocol, board drivers and hex patching: tests against simulated hardware.
  * Save page: in headless Edge with a simulated serial port.
  * Test on each real robot, and Save to laptop on a real laptop, before a class.
* Motor direction follows each robot's guidebook wiring. If a robot drives backwards, swap that motor's two wires
  (MxA ↔ MxB).
* Claw and shooter angles are the guidebook values. If a gripper does not close fully, recalibrate the servo horn
  as the guidebook describes.
