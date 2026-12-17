// ============================================================
//  ROBOT:CODE - which robot the student is coding
//  The choice is kept in flash and sent inside every program.
//  Tiles a robot does not have are hidden from the picker.
// ============================================================

namespace models {
    export const NAMES = ["ZOOM:BIT", "BEETLE:BIT", "STRIKER:BIT", "rero:micro", "MOTION:BIT"]
    export const BOARDS = ["no board?", "REKA:BIT", "MOTION:BIT", "rero:micro"]
    export const INFO = [
        "Robot car. Line sensor, distance sensor, headlights, RGB lights.",
        "Robot with a claw on servo S1. Line sensor and distance sensor.",
        "Football robot. Ball shooter on servo S1. Motors M1 right, M3 left.",
        "Round robot. 3 line sensors, distance sensor, 7 RGB lights.",
        "Your own MOTION:BIT robot. Left motor M1, right M2. Servos S1-S8. Line P1, distance P2/P12."
    ]

    export let current = robots.ZOOMBIT
    /** Advanced mode: the tile picker also offers "my number" tiles
     *  (motor power %, any time, any servo angle) */
    export let advanced = false

    export function setAdvanced(on: boolean) {
        advanced = on
        settings.writeNumber("adv", on ? 1 : 0)
    }

    export function init() {
        advanced = settings.exists("adv") && settings.readNumber("adv") == 1
        if (settings.exists("model")) {
            const m = settings.readNumber("model")
            if (m >= 0 && m < robots.COUNT) current = m
        }
    }

    export function set(m: number) {
        if (m < 0 || m >= robots.COUNT || m == current) return
        current = m
        settings.writeNumber("model", m)
    }

    export function name(): string {
        return NAMES[current]
    }

    export function boardName(b: number): string {
        return b >= 0 && b < BOARDS.length ? BOARDS[b] : "?"
    }

    /** a program for the current robot can go to a robot with board b (-1 = unknown) */
    export function fitsBoard(b: number): boolean {
        return b <= robots.BOARD_NONE || robots.boardOf(current) == b
    }

    /** the robot type to switch to after pairing with a robot that has board b */
    export function forBoard(b: number): number {
        if (fitsBoard(b)) return current
        if (b == robots.BOARD_REKABIT) return robots.ZOOMBIT
        if (b == robots.BOARD_MOTIONBIT) return robots.MOTIONBIT
        return robots.REROMICRO
    }

    /** Does the current robot have the part this tile needs? */
    export function tileOk(id: number): boolean {
        id = tid.base(id)
        const m = current
        if (id == tid.S_OBSTACLE || (id >= tid.F_CM_10 && id <= tid.F_CLEAR)) return robots.hasSonar(m)
        if (id == tid.S_LINE || (id >= tid.F_LINE_LEFT && id <= tid.F_LINE_ALL)) return robots.hasLine(m)
        if (id == tid.A_HEADLIGHT) return robots.hasHeadlights(m)
        if (id == tid.A_SERVO) return robots.hasServo(m)
        if (tid.servoNum(id)) return tid.servoNum(id) <= robots.servoCount(m)
        if (id == tid.A_GRIP || id == tid.M_OPEN || id == tid.M_CLOSE) return robots.hasGrip(m)
        return true
    }

    export function gripName(): string {
        return current == robots.STRIKERBIT ? "shooter" : "claw"
    }

    export function lightsName(): string {
        return robots.hasHeadlights(current) ? "headlights" : "lights"
    }
}
