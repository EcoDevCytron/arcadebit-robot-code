// ============================================================
//  ROBOT:CODE - shared definitions (tile ids, robot models,
//  radio protocol)
//  This file is copied into both editor/ and robot/ by their
//  build scripts. Edit it HERE only, then rebuild both hex files.
// ============================================================

namespace tid {
    export const NONE = 0

    // ---------- WHEN: sensors ----------
    export const S_ALWAYS = 1      // used when the WHEN side is empty
    export const S_START = 2       // page starts
    export const S_BTN_A = 3       // robot micro:bit button A
    export const S_BTN_B = 4       // robot micro:bit button B
    export const S_LOGO = 5        // touch logo
    export const S_SHAKE = 6
    export const S_LOUD = 7        // microphone hears a loud sound
    export const S_OBSTACLE = 8    // ultrasonic distance
    export const S_LINE = 9        // Maker Line sensor
    export const S_LIGHT = 10      // light level (LED matrix)
    export const S_TIMER = 11
    export const S_RADIO = 12      // number received from another robot
    export const S_REMOTE = 13     // button pressed on the ARCADE:BIT

    // ---------- WHEN: filters ----------
    export const F_CM_10 = 20      // closer than 10 cm
    export const F_CM_20 = 21
    export const F_CM_30 = 22
    export const F_CLEAR = 23      // nothing closer than 30 cm
    export const F_LINE_LEFT = 24
    export const F_LINE_CENTER = 25
    export const F_LINE_RIGHT = 26
    export const F_LINE_NONE = 27  // lost the line
    export const F_LINE_ALL = 28   // junction / all black
    export const F_DARK = 29
    export const F_BRIGHT = 30
    export const F_R_UP = 31       // remote buttons
    export const F_R_DOWN = 32
    export const F_R_LEFT = 33
    export const F_R_RIGHT = 34
    export const F_R_A = 35
    export const F_R_B = 36

    // ---------- DO: actuators ----------
    export const A_FORWARD = 40
    export const A_BACKWARD = 41
    export const A_SPIN_LEFT = 42
    export const A_SPIN_RIGHT = 43
    export const A_CURVE_LEFT = 44
    export const A_CURVE_RIGHT = 45
    export const A_STOP = 46
    export const A_HEADLIGHT = 47
    export const A_RGB = 48
    export const A_SHOW = 49       // 5x5 LED picture (followed by 4 data bytes)
    export const A_SOUND = 50
    export const A_SERVO = 51
    export const A_RADIO = 52
    export const A_PAGE = 53
    export const A_GRIP = 54       // claw (BEETLE:BIT) / shooter (STRIKER:BIT) on servo S1

    // ---------- DO: modifiers ----------
    export const M_SPEED_1 = 60    // .. M_SPEED_5 = 64
    export const M_SPEED_5 = 64
    export const M_T_QUARTER = 65  // 1/4 second (stacks)
    export const M_T_1S = 66       // 1 second (stacks)
    export const M_T_5S = 67       // 5 seconds (stacks)
    export const M_ON = 68
    export const M_OFF = 69
    export const M_TOGGLE = 70
    export const M_LEFT = 71
    export const M_RIGHT = 72
    export const M_RED = 73        // colours 73..80
    export const M_ORANGE = 74
    export const M_YELLOW = 75
    export const M_GREEN = 76
    export const M_BLUE = 77
    export const M_PURPLE = 78
    export const M_WHITE = 79
    export const M_BLACK = 80      // LED off
    export const M_SND_BEEP = 81   // sounds 81..92
    export const M_SND_HORN = 82
    export const M_SND_SIREN = 83
    export const M_SND_HAPPY = 84
    export const M_SND_SAD = 85
    export const M_SND_GIGGLE = 86
    export const M_SND_HELLO = 87
    export const M_SND_TWINKLE = 88
    export const M_SND_YAWN = 89
    export const M_SND_SPRING = 90
    export const M_SND_SOARING = 91
    export const M_SND_MYSTERY = 92
    export const M_S1 = 93         // servo channels 93..96
    export const M_S4 = 96
    export const M_ANG_0 = 97      // angles 0,45,90,135,180 -> 97..101
    export const M_ANG_180 = 101

    // numbers 1..5 (used by radio WHEN/DO and page switching)
    export const N_1 = 110
    export const N_5 = 114

    // claw / shooter
    export const M_OPEN = 102
    export const M_CLOSE = 103     // close the claw / shoot

    // servo channels S5..S8 (MOTION:BIT only)
    export const M_S5 = 104
    export const M_S8 = 107

    // ---------- "my number" tiles (Advanced mode) ----------
    // In a program image each is followed by one value byte. In memory
    // (editor lists, robot rules) the value is kept above the id:
    // id | value << 8, so `x & 0xff` is the tile and `x >> 8` its number.
    export const M_POWER = 115     // motor power 0..100 %
    export const M_TIME = 116      // time in tenths of a second, 1..250 (0.1 s .. 25 s)
    export const M_ANGLE = 117     // servo angle 0..180 degrees

    export function hasValue(id: number): boolean {
        id = id & 0xff
        return id >= M_POWER && id <= M_ANGLE
    }
    export function base(x: number): number { return x & 0xff }
    export function valueOf(x: number): number { return x >> 8 }
    export function withValue(id: number, v: number): number { return (id & 0xff) | (v << 8) }
    export function minValue(id: number): number { return (id & 0xff) == M_TIME ? 1 : 0 }
    export function maxValue(id: number): number {
        id = id & 0xff
        return id == M_POWER ? 100 : id == M_TIME ? 250 : 180
    }
    export function defaultValue(id: number): number {
        id = id & 0xff
        return id == M_POWER ? 60 : id == M_TIME ? 15 : 90
    }

    /** servo tile -> channel 1..8, or 0 if it is not a servo channel tile */
    export function servoNum(id: number): number {
        if (id >= M_S1 && id <= M_S4) return id - M_S1 + 1
        if (id >= M_S5 && id <= M_S8) return id - M_S5 + 5
        return 0
    }

    // ---------- program image ----------
    export const PROG_MAGIC = 0x5a  // 'Z'
    export const PROG_VERSION = 2   // v2: byte 2 = robot model (v1 had none = ZOOM:BIT)
    export const PROG_VERSION_NUM = 3 // v3 = v2 + "my number" tiles, each followed by a value byte
                                      // (the editor writes v3 only when a program uses them)
    export const NUM_PAGES = 5
    export const MAX_RULES = 12     // per page
    export const MAX_WHEN = 3       // sensor + 2 filters
    export const MAX_DO = 5         // actuator + 4 modifiers
}

// ------------------------------------------------------------
//  Robot models (chosen in the editor, sent inside the program)
//  and driver boards (detected by the robot at power-on).
// ------------------------------------------------------------
namespace robots {
    export const ZOOMBIT = 0       // REKA:BIT, Maker Line, ultrasonic, headlights
    export const BEETLEBIT = 1     // REKA:BIT, Maker Line, ultrasonic, claw on S1
    export const STRIKERBIT = 2    // MOTION:BIT, M1 right + M3 left, shooter on S1
    export const REROMICRO = 3     // rero:micro, 3 IR line sensors, ultrasonic, 7 RGB
    export const MOTIONBIT = 4     // any MOTION:BIT robot (M1/M3 left, M2/M4 right)
    export const COUNT = 5

    export const BOARD_NONE = 0    // nothing found on I2C
    export const BOARD_REKABIT = 1 // I2C 0x08
    export const BOARD_MOTIONBIT = 2 // PCA9685 at I2C 0x40
    export const BOARD_REROMICRO = 3 // AT24 EEPROM at I2C 0x50, no motor driver chip

    export function boardOf(model: number): number {
        if (model == ZOOMBIT || model == BEETLEBIT) return BOARD_REKABIT
        if (model == STRIKERBIT || model == MOTIONBIT) return BOARD_MOTIONBIT
        return BOARD_REROMICRO
    }

    // what each model has
    export function hasSonar(m: number) { return m != STRIKERBIT }
    export function hasLine(m: number) { return m != STRIKERBIT }
    export function hasHeadlights(m: number) { return m == ZOOMBIT }
    export function hasServo(m: number) { return m != REROMICRO }
    export function hasGrip(m: number) { return m == BEETLEBIT || m == STRIKERBIT }
    /** servo ports: REKA:BIT S1..S4, MOTION:BIT S1..S8, rero:micro none */
    export function servoCount(m: number) {
        const b = boardOf(m)
        return b == BOARD_MOTIONBIT ? 8 : b == BOARD_REKABIT ? 4 : 0
    }

    /** servo S1 angles for the claw / shooter: [open, closed] */
    export function gripOpen(m: number) { return m == STRIKERBIT ? 150 : 180 }
    export function gripClosed(m: number) { return m == STRIKERBIT ? 60 : 0 }
}

// ------------------------------------------------------------
//  Radio protocol. Every packet: radio.sendBuffer(payload),
//  serial numbers ON, so each side knows who sent it.
//  payload[0] = message type, payload[1..4] = target serial
//  (Int32LE, 0 = everyone).
// ------------------------------------------------------------
namespace zproto {
    export const GROUP = 147

    export const DISCOVER = 1   // arcade -> all     [t, 0000]
    export const HELLO = 2      // robot -> arcade   [t, target, rssi, state, name(5), board, model]
    export const IDENTIFY = 3   // arcade -> robot   [t, target]

    // pairing with a passcode: the robot shows 4 digits on its LEDs,
    // the student types them on the ARCADE:BIT. A robot only obeys
    // ARCADE:BITs that typed its code (it remembers the last 4).
    export const PAIR_REQ = 4    // arcade -> robot   [t, target]
    export const PAIR_SHOW = 5   // robot -> arcade   [t, target]            code is on the LEDs
    export const PAIR_CODE = 6   // arcade -> robot   [t, target, d0, d1, d2, d3]
    export const PAIR_RES = 7    // robot -> arcade   [t, target, result]    PR_* below
    export const NEED_PAIR = 8   // robot -> arcade   [t, target]            "type my passcode first"
    export const PR_WRONG = 0
    export const PR_OK = 1
    export const PR_EXPIRED = 2  // no code showing (timed out): ask again
    export const PR_LOCKED = 3   // too many wrong tries: ask again for a new code
    export const PAIR_TRIES = 5
    export const PAIR_MS = 60000 // a code is shown for 1 minute

    export const PROG_BEGIN = 16 // arcade -> robot  [t, target, xfer, lenLo, lenHi, sumLo, sumHi]
    export const PROG_CHUNK = 17 // arcade -> robot  [t, target, xfer, idx, data(<=12)]
    export const PROG_END = 18   // arcade -> robot  [t, target, xfer]
    export const ACK = 19        // robot -> arcade  [t, target, xfer, idx, ok]  ok: 0 bad, 1 ok, 2 wrong robot

    export const RUN = 32        // arcade -> robot  [t, target]
    export const STOP = 33       // arcade -> robot  [t, target]
    export const DRIVE = 34      // arcade -> robot  [t, target, left(int8), right(int8), flags]
    export const REMOTE = 35     // arcade -> robot  [t, target, button(F_R_*)]

    export const STATUS = 48     // robot -> arcade  [t, target, dist, line, page, state, light]

    export const CHUNK_DATA = 12
    export const ACK_END = 255   // idx used to acknowledge PROG_END
    export const ACK_WRONG_ROBOT = 2

    // robot states (HELLO / STATUS)
    export const ST_IDLE = 0     // no program yet
    export const ST_RUNNING = 1
    export const ST_STOPPED = 2
    export const ST_DRIVING = 3

    // DRIVE flags
    export const DF_LIGHTS = 1
    export const DF_HORN = 2
    export const DF_GRIP = 4     // claw / shooter closed

    // line byte in STATUS: 0 none,1 L2,2 L1,3 C,4 R1,5 R2,6 all
}
