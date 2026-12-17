// ============================================================
//  ROBOT:CODE - tile catalogue and grammar
//  Which tiles exist, what they are called, and which tiles
//  may follow which (the "rules" of the picture language).
// ============================================================

namespace tiles {
    export const K_SENSOR = 0
    export const K_FILTER = 1
    export const K_ACT = 2
    export const K_MOD = 3
    export const K_TRASH = 4

    // modifier / filter groups
    const G_DIST = 1
    const G_LINE = 2
    const G_LIGHT = 3
    const G_NUM = 5
    const G_RBTN = 6
    const G_SPEED = 7
    const G_TIME = 8
    const G_ONOFF = 9
    const G_SIDE = 10
    const G_COLOR = 11
    const G_SOUND = 12
    const G_SERVO = 13
    const G_ANGLE = 14
    const G_GRIP = 15
    const G_MYTIME = 16      // "my time": one per rule, adds to the preset times

    export const TRASH = 127

    export const SENSORS = [tid.S_START, tid.S_BTN_A, tid.S_BTN_B, tid.S_LOGO, tid.S_SHAKE, tid.S_LOUD,
        tid.S_OBSTACLE, tid.S_LINE, tid.S_LIGHT, tid.S_TIMER, tid.S_REMOTE, tid.S_RADIO]

    export const ACTUATORS = [tid.A_FORWARD, tid.A_BACKWARD, tid.A_SPIN_LEFT, tid.A_SPIN_RIGHT,
        tid.A_CURVE_LEFT, tid.A_CURVE_RIGHT, tid.A_STOP, tid.A_HEADLIGHT, tid.A_RGB, tid.A_SHOW,
        tid.A_GRIP, tid.A_SOUND, tid.A_SERVO, tid.A_RADIO, tid.A_PAGE]

    // every filter/modifier, in picker order
    const OPTIONS = [
        tid.F_CM_10, tid.F_CM_20, tid.F_CM_30, tid.F_CLEAR,
        tid.F_LINE_LEFT, tid.F_LINE_CENTER, tid.F_LINE_RIGHT, tid.F_LINE_NONE, tid.F_LINE_ALL,
        tid.F_DARK, tid.F_BRIGHT,
        tid.F_R_UP, tid.F_R_DOWN, tid.F_R_LEFT, tid.F_R_RIGHT, tid.F_R_A, tid.F_R_B,
        60, 61, 62, 63, 64, tid.M_POWER,
        tid.M_T_QUARTER, tid.M_T_1S, tid.M_T_5S, tid.M_TIME,
        tid.M_ON, tid.M_OFF, tid.M_TOGGLE, tid.M_LEFT, tid.M_RIGHT,
        73, 74, 75, 76, 77, 78, 79, 80,
        81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92,
        93, 94, 95, 96, tid.M_S5, tid.M_S5 + 1, tid.M_S5 + 2, tid.M_S8,
        97, 98, 99, 100, 101, tid.M_ANGLE,
        tid.M_OPEN, tid.M_CLOSE,
        110, 111, 112, 113, 114
    ]

    export function groupOf(id: number): number {
        id = tid.base(id)
        if (id == tid.M_POWER) return G_SPEED
        if (id == tid.M_TIME) return G_MYTIME
        if (id == tid.M_ANGLE) return G_ANGLE
        if (id >= tid.F_CM_10 && id <= tid.F_CLEAR) return G_DIST
        if (id >= tid.F_LINE_LEFT && id <= tid.F_LINE_ALL) return G_LINE
        if (id == tid.F_DARK || id == tid.F_BRIGHT) return G_LIGHT
        if (id >= tid.F_R_UP && id <= tid.F_R_B) return G_RBTN
        if (id >= tid.M_SPEED_1 && id <= tid.M_SPEED_5) return G_SPEED
        if (id >= tid.M_T_QUARTER && id <= tid.M_T_5S) return G_TIME
        if (id >= tid.M_ON && id <= tid.M_TOGGLE) return G_ONOFF
        if (id == tid.M_LEFT || id == tid.M_RIGHT) return G_SIDE
        if (id >= tid.M_RED && id <= tid.M_BLACK) return G_COLOR
        if (id >= tid.M_SND_BEEP && id <= tid.M_SND_MYSTERY) return G_SOUND
        if (tid.servoNum(id)) return G_SERVO
        if (id >= tid.M_ANG_0 && id <= tid.M_ANG_180) return G_ANGLE
        if (id >= tid.N_1 && id <= tid.N_5) return G_NUM
        if (id == tid.M_OPEN || id == tid.M_CLOSE) return G_GRIP
        return 0
    }

    export function isMotion(id: number) {
        return id >= tid.A_FORWARD && id <= tid.A_CURVE_RIGHT
    }

    // [group, max, group, max, ...] allowed after a sensor or actuator
    function limits(head: number): number[] {
        switch (head) {
            case tid.S_OBSTACLE: return [G_DIST, 1]
            case tid.S_LINE: return [G_LINE, 1]
            case tid.S_LIGHT: return [G_LIGHT, 1]
            case tid.S_TIMER: return [G_TIME, 2, G_MYTIME, 1]
            case tid.S_RADIO: return [G_NUM, 1]
            case tid.S_REMOTE: return [G_RBTN, 1]
            case tid.A_HEADLIGHT: return [G_ONOFF, 1, G_SIDE, 1]
            case tid.A_RGB: return [G_COLOR, 2]
            case tid.A_SOUND: return [G_SOUND, 3]
            case tid.A_SERVO: return [G_SERVO, 1, G_ANGLE, 1]
            case tid.A_RADIO: return [G_NUM, 1]
            case tid.A_PAGE: return [G_NUM, 1]
            case tid.A_GRIP: return [G_GRIP, 1]
        }
        if (isMotion(head)) return [G_SPEED, 1, G_TIME, 3, G_MYTIME, 1]
        return []
    }

    function maxFor(head: number, group: number): number {
        const l = limits(head)
        for (let i = 0; i < l.length; i += 2) if (l[i] == group) return l[i + 1]
        return 0
    }

    /** Options for slot `slot` of a tile list (slot 0 = sensor/actuator). */
    export function choices(list: number[], slot: number, isWhen: boolean): number[] {
        const out: number[] = []
        if (slot == 0) {
            const src = isWhen ? SENSORS : ACTUATORS
            for (let i = 0; i < src.length; i++) if (models.tileOk(src[i])) out.push(src[i])
        } else {
            const head = list[0]
            for (let i = 0; i < OPTIONS.length; i++) {
                const o = OPTIONS[i]
                const g = groupOf(o)
                const max = maxFor(head, g)
                if (max == 0 || !models.tileOk(o)) continue
                if (tid.hasValue(o) && !models.advanced) continue      // Basic mode: presets only
                let used = 0
                for (let j = 1; j < list.length; j++)
                    if (j != slot && groupOf(list[j]) == g) used++
                if (used < max) out.push(o)
            }
        }
        if (slot < list.length) out.push(TRASH)
        return out
    }

    /** Can another tile be added at the end of this list? */
    export function canAppend(list: number[], isWhen: boolean): boolean {
        if (list.length == 0) return true
        if (list.length >= (isWhen ? tid.MAX_WHEN : tid.MAX_DO)) return false
        return choices(list, list.length, isWhen).length > 0
    }

    /** After the head tile changed: drop following tiles that no longer fit. */
    export function cleanup(list: number[]) {
        const head = list[0]
        const keep: number[] = [head]
        for (let i = 1; i < list.length; i++) {
            const g = groupOf(list[i])
            const max = maxFor(head, g)
            let used = 0
            for (let j = 1; j < keep.length; j++) if (groupOf(keep[j]) == g) used++
            if (used < max) keep.push(list[i])
        }
        while (list.length > 0) list.pop()
        for (let i = 0; i < keep.length; i++) list.push(keep[i])
    }

    export function kindOf(id: number, slot: number, isWhen: boolean): number {
        if (id == TRASH) return K_TRASH
        if (slot == 0) return isWhen ? K_SENSOR : K_ACT
        return isWhen ? K_FILTER : K_MOD
    }

    /** "2.5" from tenths of a second (no ".0") */
    export function tenths(v: number): string {
        const s = "" + Math.idiv(v, 10)
        return v % 10 == 0 ? s : s + "." + (v % 10)
    }

    /** a placed "my number" tile, with its number */
    export function valueName(x: number): string {
        const v = tid.valueOf(x)
        switch (tid.base(x)) {
            case tid.M_POWER: return "power " + v + "%"
            case tid.M_TIME: return tenths(v) + (v == 10 ? " second" : " seconds")
            case tid.M_ANGLE: return v + " degrees"
        }
        return "?"
    }

    /** name in the tile picker ("my number" tiles have no number yet) */
    export function pickName(id: number): string {
        switch (id) {
            case tid.M_POWER: return "my power: 0-100%"
            case tid.M_TIME: return "my time: 0.1-25 s"
            case tid.M_ANGLE: return "my angle: 0-180 deg"
        }
        return name(id)
    }

    export function name(id: number): string {
        if (tid.hasValue(id)) return valueName(id)
        switch (id) {
            case TRASH: return "remove"
            case tid.S_ALWAYS: return "always"
            case tid.S_START: return "page starts"
            case tid.S_BTN_A: return "robot button A"
            case tid.S_BTN_B: return "robot button B"
            case tid.S_LOGO: return "logo touched"
            case tid.S_SHAKE: return "shaken"
            case tid.S_LOUD: return "loud sound"
            case tid.S_OBSTACLE: return "obstacle (<20cm)"
            case tid.S_LINE: return "line sensor"
            case tid.S_LIGHT: return "light level"
            case tid.S_TIMER: return "timer"
            case tid.S_RADIO: return "radio number"
            case tid.S_REMOTE: return "ARCADE:BIT button"
            case tid.F_CM_10: return "closer than 10cm"
            case tid.F_CM_20: return "closer than 20cm"
            case tid.F_CM_30: return "closer than 30cm"
            case tid.F_CLEAR: return "path clear (>30cm)"
            case tid.F_LINE_LEFT: return "line on the left"
            case tid.F_LINE_CENTER: return "line in the middle"
            case tid.F_LINE_RIGHT: return "line on the right"
            case tid.F_LINE_NONE: return "no line (lost)"
            case tid.F_LINE_ALL: return "all black (junction)"
            case tid.F_DARK: return "dark"
            case tid.F_BRIGHT: return "bright"
            case tid.F_R_UP: return "up"
            case tid.F_R_DOWN: return "down"
            case tid.F_R_LEFT: return "left"
            case tid.F_R_RIGHT: return "right"
            case tid.F_R_A: return "A"
            case tid.F_R_B: return "B"
            case tid.A_FORWARD: return "move forward"
            case tid.A_BACKWARD: return "move backward"
            case tid.A_SPIN_LEFT: return "spin left"
            case tid.A_SPIN_RIGHT: return "spin right"
            case tid.A_CURVE_LEFT: return "curve left"
            case tid.A_CURVE_RIGHT: return "curve right"
            case tid.A_STOP: return "stop motors"
            case tid.A_HEADLIGHT: return "headlights"
            case tid.A_GRIP: return models.gripName() + " (empty: toggle)"
            case tid.M_OPEN: return "open"
            case tid.M_CLOSE: return models.current == robots.STRIKERBIT ? "close = shoot!" : "close (grab)"
            case tid.A_RGB: return "RGB lights"
            case tid.A_SHOW: return "show picture"
            case tid.A_SOUND: return "play sound"
            case tid.A_SERVO: return "servo"
            case tid.A_RADIO: return "send radio number"
            case tid.A_PAGE: return "switch page"
            case tid.M_T_QUARTER: return "1/4 second"
            case tid.M_T_1S: return "1 second"
            case tid.M_T_5S: return "5 seconds"
            case tid.M_ON: return "on"
            case tid.M_OFF: return "off"
            case tid.M_TOGGLE: return "toggle"
            case tid.M_LEFT: return "left side"
            case tid.M_RIGHT: return "right side"
            case tid.M_RED: return "red"
            case tid.M_ORANGE: return "orange"
            case tid.M_YELLOW: return "yellow"
            case tid.M_GREEN: return "green"
            case tid.M_BLUE: return "blue"
            case tid.M_PURPLE: return "purple"
            case tid.M_WHITE: return "white"
            case tid.M_BLACK: return "off (black)"
            case tid.M_SND_BEEP: return "beep"
            case tid.M_SND_HORN: return "car horn"
            case tid.M_SND_SIREN: return "siren"
            case tid.M_SND_HAPPY: return "happy"
            case tid.M_SND_SAD: return "sad"
            case tid.M_SND_GIGGLE: return "giggle"
            case tid.M_SND_HELLO: return "hello"
            case tid.M_SND_TWINKLE: return "twinkle"
            case tid.M_SND_YAWN: return "yawn"
            case tid.M_SND_SPRING: return "spring"
            case tid.M_SND_SOARING: return "soaring"
            case tid.M_SND_MYSTERY: return "mysterious"
        }
        if (id >= tid.M_SPEED_1 && id <= tid.M_SPEED_5) return "speed " + (id - tid.M_SPEED_1 + 1)
        if (tid.servoNum(id)) return "servo S" + tid.servoNum(id)
        if (id >= tid.M_ANG_0 && id <= tid.M_ANG_180) return ((id - tid.M_ANG_0) * 45) + " degrees"
        if (id >= tid.N_1 && id <= tid.N_5) return "number " + (id - tid.N_1 + 1)
        return "?"
    }
}
