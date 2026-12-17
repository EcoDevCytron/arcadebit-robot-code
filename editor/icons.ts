// ============================================================
//  ROBOT:CODE - tile pictures
//  Every tile is a 16x16 picture: a coloured rounded square
//  (colour = kind of tile) with a white glyph on top.
//  Pictures are built once and cached.
// ============================================================

namespace icons {
    // background colour by kind: sensor, filter, actuator, modifier, trash
    export const KIND_BG = [10, 12, 8, 6, 2]

    // ---------- tiny 3x5 font for labels inside tiles ----------
    const MINI_CHARS = "0123456789<>/?SCMOFNLRBEHI%.o"
    const MINI = [
        "###" + "#.#" + "#.#" + "#.#" + "###",
        ".#." + "##." + ".#." + ".#." + "###",
        "##." + "..#" + ".#." + "#.." + "###",
        "##." + "..#" + ".#." + "..#" + "##.",
        "#.#" + "#.#" + "###" + "..#" + "..#",
        "###" + "#.." + "##." + "..#" + "##.",
        ".##" + "#.." + "###" + "#.#" + "###",
        "###" + "..#" + ".#." + ".#." + ".#.",
        "###" + "#.#" + "###" + "#.#" + "###",
        "###" + "#.#" + "###" + "..#" + "##.",
        "..#" + ".#." + "#.." + ".#." + "..#",
        "#.." + ".#." + "..#" + ".#." + "#..",
        "..#" + "..#" + ".#." + "#.." + "#..",
        "##." + "..#" + ".#." + "..." + ".#.",
        ".##" + "#.." + ".#." + "..#" + "##.",
        ".##" + "#.." + "#.." + "#.." + ".##",
        "#.#" + "###" + "###" + "#.#" + "#.#",
        "###" + "#.#" + "#.#" + "#.#" + "###",
        "###" + "#.." + "##." + "#.." + "#..",
        "#.#" + "###" + "###" + "###" + "#.#",
        "#.." + "#.." + "#.." + "#.." + "###",
        "##." + "#.#" + "##." + "#.#" + "#.#",
        "##." + "#.#" + "##." + "#.#" + "##.",
        "###" + "#.." + "##." + "#.." + "###",
        "#.#" + "#.#" + "###" + "#.#" + "#.#",
        "###" + ".#." + ".#." + ".#." + "###",
        "#.#" + "..#" + ".#." + "#.." + "#.#",     // %
        "..." + "..." + "..." + "..." + ".#.",     // .
        ".#." + "#.#" + ".#." + "..." + "..."      // o = degree sign
    ]

    export function miniWidth(s: string) {
        let w = s.length * 4 - 1
        for (let i = 0; i < s.length; i++) if (s.charAt(i) == ".") w -= 2   // narrow dot
        return w
    }

    export function mini(t: Image, s: string, x: number, y: number, c: number) {
        let cx = x
        for (let i = 0; i < s.length; i++) {
            const ch = s.charAt(i)
            if (ch == ".") {                    // a dot only takes 2 pixels
                t.setPixel(cx, y + 4, c)
                cx += 2
                continue
            }
            const k = MINI_CHARS.indexOf(ch)
            if (k >= 0) {
                const g = MINI[k]
                for (let p = 0; p < 15; p++)
                    if (g.charAt(p) == "#") t.setPixel(cx + (p % 3), y + Math.idiv(p, 3), c)
            }
            cx += 4
        }
    }

    function miniC(t: Image, s: string, y: number, c: number) {
        mini(t, s, 8 - (miniWidth(s) >> 1), y, c)
    }

    function bigC(t: Image, s: string, y: number, c: number) {
        t.print(s, 8 - s.length * 3, y, c, image.font8)
    }

    // ---------- glyph art (12x12 or smaller, centred) ----------
    const ARROW = img`
        . . . . . 1 1 . . . . .
        . . . . 1 1 1 1 . . . .
        . . . 1 1 1 1 1 1 . . .
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 1 1 1 1 1 1 1 1 .
        1 1 1 1 1 1 1 1 1 1 1 1
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
    `
    const SPIN = img`
        . . . 1 1 1 1 1 1 . . .
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 1 . . . . 1 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        1 1 1 1 1 . . . 1 1 1 .
        . 1 1 1 . . . 1 1 1 . .
        . . 1 . . . . 1 1 . . .
    `
    const CURVE = img`
        . . 1 . . . . . . . . .
        . 1 1 . . . . . . . . .
        1 1 1 1 1 1 1 1 . . . .
        1 1 1 1 1 1 1 1 1 . . .
        . 1 1 . . . . 1 1 1 . .
        . . 1 . . . . . 1 1 . .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 1 . .
    `
    const STOP = img`
        . . . 2 2 2 2 2 2 . . .
        . . 2 2 2 2 2 2 2 2 . .
        . 2 2 2 2 2 2 2 2 2 2 .
        2 2 2 2 2 2 2 2 2 2 2 2
        2 2 2 2 2 2 2 2 2 2 2 2
        2 1 1 1 1 1 1 1 1 1 1 2
        2 1 1 1 1 1 1 1 1 1 1 2
        2 2 2 2 2 2 2 2 2 2 2 2
        2 2 2 2 2 2 2 2 2 2 2 2
        . 2 2 2 2 2 2 2 2 2 2 .
        . . 2 2 2 2 2 2 2 2 . .
        . . . 2 2 2 2 2 2 . . .
    `
    const FLAG = img`
        1 1 . . . . . . . . . .
        1 1 7 7 7 7 7 7 . . . .
        1 1 7 7 7 7 7 7 7 7 . .
        1 1 7 7 7 7 7 7 7 7 7 .
        1 1 7 7 7 7 7 7 7 7 . .
        1 1 7 7 7 7 7 7 . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
    `
    const LOGO = img`
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 . . . . . . 1 1 .
        1 1 . . . . . . . . 1 1
        1 . . 1 1 . . 1 1 . . 1
        1 . . 1 1 . . 1 1 . . 1
        1 1 . . . . . . . . 1 1
        . 1 1 . . . . . . 1 1 .
        . . 1 1 1 1 1 1 1 1 . .
    `
    const SHAKE = img`
        1 . . 1 1 1 1 1 1 . . 1
        1 . . 1 . . . . 1 . . 1
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . . . . 1 . 1 .
        1 . . 1 . 1 1 . 1 . . 1
        1 . . 1 . . . . 1 . . 1
        . 1 . 1 1 1 1 1 1 . 1 .
    `
    const LOUD = img`
        . . . . 1 . . . . 1 . .
        . . . 1 1 . . 1 . . 1 .
        1 1 1 1 1 . . . 1 . 1 .
        1 1 1 1 1 . 1 . 1 . . 1
        1 1 1 1 1 . 1 . 1 . . 1
        1 1 1 1 1 . . . 1 . 1 .
        . . . 1 1 . . 1 . . 1 .
        . . . . 1 . . . . 1 . .
    `
    const SONAR = img`
        . 1 1 1 1 . . 1 1 1 1 .
        1 1 f f 1 1 1 1 f f 1 1
        1 f f f f 1 1 f f f f 1
        1 f f f f 1 1 f f f f 1
        1 1 f f 1 1 1 1 f f 1 1
        . 1 1 1 1 . . 1 1 1 1 .
    `
    const SUN = img`
        . . . . . 5 5 . . . . .
        . 5 . . . 5 5 . . . 5 .
        . . 5 . . . . . . 5 . .
        . . . . 5 5 5 5 . . . .
        . . . 5 5 5 5 5 5 . . .
        5 5 . 5 5 5 5 5 5 . 5 5
        5 5 . 5 5 5 5 5 5 . 5 5
        . . . 5 5 5 5 5 5 . . .
        . . . . 5 5 5 5 . . . .
        . . 5 . . . . . . 5 . .
        . 5 . . . 5 5 . . . 5 .
        . . . . . 5 5 . . . . .
    `
    const MOON = img`
        . . . . 5 5 5 5 . . . .
        . . . 5 5 5 . . . . . .
        . . 5 5 5 . . . . . . .
        . 5 5 5 . . . . . . . .
        . 5 5 5 . . . . . . . .
        . 5 5 5 . . . . . . . .
        . 5 5 5 5 . . . . . 5 .
        . . 5 5 5 5 . . . 5 5 .
        . . . 5 5 5 5 5 5 5 . .
        . . . . 5 5 5 5 5 . . .
    `
    const ANTENNA = img`
        . 1 . . . . . . . . 1 .
        1 . . 1 . . . . 1 . . 1
        1 . 1 . . 1 1 . . 1 . 1
        1 . 1 . 1 1 1 1 . 1 . 1
        1 . . 1 . 1 1 . 1 . . 1
        . 1 . . . 1 1 . . . 1 .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
        . . . . 1 1 1 1 . . . .
        . . . 1 1 1 1 1 1 . . .
    `
    const PAD = img`
        . 1 1 1 1 1 1 1 1 1 1 .
        1 1 1 1 1 1 1 1 1 1 1 1
        1 1 f 1 1 1 1 1 1 1 2 1
        1 f f f 1 1 1 1 1 2 1 1
        1 1 f 1 1 1 1 1 1 1 1 1
        1 1 1 1 1 1 1 1 1 1 1 1
        . 1 1 1 . . . . 1 1 1 .
    `
    const LAMP = img`
        . . . . . . . . 5 . . .
        . . 1 1 1 . . . . 5 . .
        . 1 1 1 1 1 . 5 . . . .
        1 1 1 1 1 1 . . 5 5 5 5
        1 1 1 1 1 1 . . . . . .
        1 1 1 1 1 1 . . 5 5 5 5
        . 1 1 1 1 1 . 5 . . . .
        . . 1 1 1 . . . . 5 . .
        . . . . . . . . 5 . . .
    `
    const NOTE = img`
        . . . . 1 1 1 1 1 1 1 .
        . . . . 1 1 1 1 1 1 1 .
        . . . . 1 . . . . . 1 .
        . . . . 1 . . . . . 1 .
        . . . . 1 . . . . . 1 .
        . . . . 1 . . . . . 1 .
        . . 1 1 1 . . . 1 1 1 .
        . 1 1 1 1 . . 1 1 1 1 .
        . 1 1 1 1 . . 1 1 1 1 .
        . . 1 1 . . . . 1 1 . .
    `
    const SERVO = img`
        . . . . . . . . . . 1 .
        . . . . . . . . . 1 1 1
        . . . . . . . . 1 1 1 .
        . . . . . . . 1 1 1 . .
        . . . . . . 1 1 1 . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 2 2 1 . . . .
        1 1 1 1 1 1 1 1 1 1 1 1
        1 b b b b b b b b b b 1
        1 b b b b b b b b b b 1
        1 b b b b b b b b b b 1
        1 1 1 1 1 1 1 1 1 1 1 1
    `
    const PAGE = img`
        1 1 1 1 1 1 1 . . .
        1 . . . . . 1 1 . .
        1 . . . . . 1 . 1 .
        1 . . . . . 1 1 1 1
        1 . 1 1 1 1 . . . 1
        1 . . . . . . . . 1
        1 . 1 1 1 1 1 1 . 1
        1 . . . . . . . . 1
        1 . 1 1 1 1 1 1 . 1
        1 . . . . . . . . 1
        1 1 1 1 1 1 1 1 1 1
    `
    const TRASH = img`
        . . . . 1 1 1 1 . . . .
        1 1 1 1 1 1 1 1 1 1 1 1
        . 1 1 1 1 1 1 1 1 1 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 1 1 1 1 1 1 1 1 1 .
    `
    const TOGGLE = img`
        . . . . . . . . 1 . . .
        . . . . . . . . 1 1 . .
        1 1 1 1 1 1 1 1 1 1 1 .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 . . .
        . . . 1 . . . . . . . .
        . . 1 1 . . . . . . . .
        . 1 1 1 1 1 1 1 1 1 1 1
        . . 1 1 . . . . . . . .
        . . . 1 . . . . . . . .
    `
    const STAR = img`
        . . . . . 5 5 . . . . .
        . . . . . 5 5 . . . . .
        . . . . 5 5 5 5 . . . .
        5 5 5 5 5 5 5 5 5 5 5 5
        . 5 5 5 5 5 5 5 5 5 5 .
        . . 5 5 5 5 5 5 5 5 . .
        . . . 5 5 5 5 5 5 . . .
        . . . 5 5 5 5 5 5 . . .
        . . 5 5 5 . . 5 5 5 . .
        . . 5 5 . . . . 5 5 . .
        . 5 5 . . . . . . 5 5 .
    `
    const COIL = img`
        . 1 1 1 1 1 1 1 1 1 1 .
        . . . . . . . . . 1 . .
        . . 1 1 1 1 1 1 1 . . .
        . 1 . . . . . . . . . .
        . . 1 1 1 1 1 1 1 1 . .
        . . . . . . . . . . 1 .
        . . . 1 1 1 1 1 1 1 . .
        . . 1 . . . . . . . . .
        . . . 1 1 1 1 1 1 1 . .
        . . . . . . . . . 1 . .
        . 1 1 1 1 1 1 1 1 1 1 .
    `
    const BIRD = img`
        1 1 . . . . . . . . 1 1
        . 1 1 . . . . . . 1 1 .
        . . 1 1 . . . . 1 1 . .
        . . . 1 1 . . 1 1 . . .
        . . . . 1 1 1 1 . . . .
        . . . . . 1 1 . . . . .
    `
    const HORN = img`
        . . . . . . . . . . . 1
        . . . . . . . . . . 1 1
        . . . . . . . . . 1 1 1
        1 1 . . . . . . 1 1 1 1
        1 1 1 1 1 1 1 1 1 1 1 1
        1 1 1 1 1 1 1 1 1 1 1 1
        1 1 . . . . . . 1 1 1 1
        . . . . . . . . . 1 1 1
        . . . . . . . . . . 1 1
        . . . . . . . . . . . 1
    `
    const SIREN = img`
        5 . . . . . . . . . . 5
        . 5 . . 2 2 2 2 . . 5 .
        . . . 2 2 1 2 2 2 . . .
        . . 2 2 1 2 2 2 2 2 . .
        5 . 2 2 2 2 2 2 2 2 . 5
        . . 2 2 2 2 2 2 2 2 . .
        . 1 1 1 1 1 1 1 1 1 1 .
        . 1 1 1 1 1 1 1 1 1 1 .
    `
    const CLAW_OPEN = img`
        1 1 . . . . . . . . 1 1
        1 1 . . . . . . . . 1 1
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . . 1 1 . . . . 1 1 . .
        . . 1 1 . . . . 1 1 . .
        . . . 1 1 . . 1 1 . . .
        . . . 1 1 1 1 1 1 . . .
        . . . . 1 1 1 1 . . . .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
    `
    const CLAW_SHUT = img`
        . . . 1 1 . . 1 1 . . .
        . . 1 1 . . . . 1 1 . .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . . 1 1 . . . . 1 1 . .
        . . . 1 1 . . 1 1 . . .
        . . . . 1 1 1 1 . . . .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
    `
    export const HOME = img`
        . . . . . 1 1 . . . . .
        . . . . 1 1 1 1 . . . .
        . . . 1 1 1 1 1 1 . . .
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 1 1 1 1 1 1 1 1 .
        1 1 1 1 1 1 1 1 1 1 1 1
        . . 1 1 1 1 1 1 1 1 . .
        . . 1 1 1 . . 1 1 1 . .
        . . 1 1 1 . . 1 1 1 . .
        . . 1 1 1 . . 1 1 1 . .
    `
    // small robot for the send / drive screens (the big one is ui.robot)
    export const CAR = img`
        . . . . . . . 4 4 . . . . . . .
        . . . . . . . f f . . . . . . .
        . . . f f f f f f f f f f . . .
        . . 4 f 8 8 8 8 8 8 8 8 f 4 . .
        . . 4 f 8 1 1 1 1 1 1 8 f 4 . .
        . . . f 8 1 f 1 1 f 1 8 f . . .
        . . . f 8 1 1 f f 1 1 8 f . . .
        . . . f 8 8 8 8 8 8 8 8 f . . .
        . . . . f f f f f f f f . . . .
        . e . f 8 8 8 8 8 8 8 8 f . e .
        . e . f 8 1 2 1 5 1 7 8 f . e .
        . e . f 8 8 8 8 8 8 8 8 f . e .
        . . . f f f f f f f f f f . . .
        . . . . f f . . . . f f . . . .
        . . . . f f . . . . f f . . . .
    `

    // ---------- procedural glyphs ----------
    function circleLetter(t: Image, s: string, bg: number, fg: number) {
        t.fillCircle(8, 8, 6, bg)
        t.print(s, 6, 4, fg, image.font8)
    }

    function lineBar(t: Image, mask: number) {
        // Maker Line: 5 sensor cells, filled = sees black line
        for (let i = 0; i < 5; i++) {
            const x = 1 + i * 3
            t.fillRect(x, 5, 2, 6, ((mask >> (4 - i)) & 1) ? 15 : 1)
        }
    }

    function speedBars(t: Image, level: number) {
        for (let i = 0; i < 5; i++) {
            const h = 3 + i * 2
            t.fillRect(2 + i * 3, 13 - h, 2, h, i < level ? 1 : 15)
        }
    }

    function face(t: Image, mouth: number) {
        t.fillCircle(8, 8, 6, 5)
        t.setPixel(6, 6, 15)
        t.setPixel(10, 6, 15)
        if (mouth == 0) {          // smile
            t.drawLine(5, 9, 6, 10, 15); t.drawLine(7, 11, 9, 11, 15); t.drawLine(10, 10, 11, 9, 15)
        } else if (mouth == 1) {   // sad
            t.drawLine(5, 11, 6, 10, 15); t.drawLine(7, 9, 9, 9, 15); t.drawLine(10, 10, 11, 11, 15)
        } else if (mouth == 2) {   // laugh
            t.fillRect(5, 9, 7, 2, 15); t.fillRect(6, 11, 5, 1, 15)
        } else {                   // yawn
            t.fillCircle(8, 10, 2, 15)
        }
    }

    /** "my number" tile in the picker: 123 over its unit, with a white edge */
    function numberGlyph(t: Image, unit: string) {
        t.drawRect(2, 1, 12, 14, 1)
        miniC(t, "123", 3, 1)
        miniC(t, unit, 9, 5)
    }

    function needle(t: Image, deg: number) {
        // servo dial: half circle, needle at deg (0 = right, 180 = left)
        t.drawLine(1, 11, 15, 11, 1)
        const a = deg * Math.PI / 180
        const x = 8 + Math.round(Math.cos(a) * 6)
        const y = 11 - Math.round(Math.sin(a) * 6)
        t.drawLine(8, 11, x, y, 5)
        t.fillRect(7, 10, 3, 2, 1)
        miniC(t, "" + deg, 12, 1)
    }

    function draw(t: Image, g: Image) {
        t.drawTransparentImage(g, 8 - (g.width >> 1), 8 - (g.height >> 1))
    }

    /** Draw the 5x5 LED picture of a "show" tile */
    export function ledGlyph(t: Image, x: number, y: number, bits: number) {
        for (let r = 0; r < 5; r++)
            for (let c = 0; c < 5; c++)
                t.fillRect(x + 1 + c * 3, y + 1 + r * 3, 2, 2, ((bits >> (r * 5 + c)) & 1) ? 2 : 15)
    }

    const COLOR_IDX = [2, 4, 5, 7, 8, 10, 1, 15]

    function glyph(t: Image, id: number) {
        switch (id) {
            case tiles.TRASH: draw(t, TRASH); return
            case tid.S_START: draw(t, FLAG); return
            case tid.S_BTN_A: circleLetter(t, "A", 1, 15); return
            case tid.S_BTN_B: circleLetter(t, "B", 1, 15); return
            case tid.S_LOGO: draw(t, LOGO); return
            case tid.S_SHAKE: draw(t, SHAKE); return
            case tid.S_LOUD: draw(t, LOUD); return
            case tid.S_OBSTACLE: draw(t, SONAR); return
            case tid.S_LINE: {
                t.fillRect(2, 2, 12, 12, 1)
                const xs = [7, 7, 6, 6, 5, 5, 6, 7, 8, 8, 7, 7]
                for (let i = 0; i < 12; i++) t.fillRect(xs[i], 2 + i, 3, 1, 15)
                return
            }
            case tid.S_LIGHT: draw(t, SUN); return
            case tid.S_TIMER:
                t.drawCircle(8, 8, 6, 1)
                t.drawLine(8, 8, 8, 4, 1)
                t.drawLine(8, 8, 11, 8, 1)
                return
            case tid.S_RADIO: draw(t, ANTENNA); return
            case tid.S_REMOTE: draw(t, PAD); return
            case tid.F_CM_10: bigC(t, "10", 1, 1); miniC(t, "CM", 10, 1); return
            case tid.F_CM_20: bigC(t, "20", 1, 1); miniC(t, "CM", 10, 1); return
            case tid.F_CM_30: bigC(t, "30", 1, 1); miniC(t, "CM", 10, 1); return
            case tid.F_CLEAR: miniC(t, ">30", 3, 7); miniC(t, "CM", 9, 7); return
            case tid.F_LINE_LEFT: lineBar(t, 0x18); return
            case tid.F_LINE_CENTER: lineBar(t, 0x04); return
            case tid.F_LINE_RIGHT: lineBar(t, 0x03); return
            case tid.F_LINE_NONE: lineBar(t, 0); return
            case tid.F_LINE_ALL: lineBar(t, 0x1f); return
            case tid.F_DARK: draw(t, MOON); return
            case tid.F_BRIGHT: draw(t, SUN); return
            case tid.F_R_UP: case tid.A_FORWARD: draw(t, ARROW); return
            case tid.F_R_DOWN: case tid.A_BACKWARD: draw(t, ARROW.rotated(180)); return
            case tid.F_R_LEFT: draw(t, ARROW.rotated(270)); return
            case tid.F_R_RIGHT: draw(t, ARROW.rotated(90)); return
            case tid.F_R_A: circleLetter(t, "A", 2, 1); return
            case tid.F_R_B: circleLetter(t, "B", 7, 15); return
            case tid.A_SPIN_LEFT: draw(t, SPIN); return
            case tid.A_SPIN_RIGHT: { const g = SPIN.clone(); g.flipX(); draw(t, g); return }
            case tid.A_CURVE_LEFT: draw(t, CURVE); return
            case tid.A_CURVE_RIGHT: { const g = CURVE.clone(); g.flipX(); draw(t, g); return }
            case tid.A_STOP: draw(t, STOP); return
            case tid.A_HEADLIGHT: draw(t, LAMP); return
            case tid.A_RGB:
                t.fillCircle(6, 6, 3, 2)
                t.fillCircle(10, 6, 3, 7)
                t.fillCircle(8, 10, 3, 14)
                return
            case tid.A_SHOW:
                // a micro:bit board with its LED grid
                t.fillRect(1, 3, 14, 11, 15)
                t.drawRect(1, 3, 14, 11, 1)
                for (let r = 0; r < 3; r++)
                    for (let c = 0; c < 3; c++) t.fillRect(4 + c * 3, 5 + r * 3, 2, 2, (r + c) % 2 == 0 ? 2 : 12)
                t.fillRect(5, 1, 6, 2, 5)
                return
            case tid.A_SOUND: draw(t, NOTE); return
            case tid.A_SERVO: draw(t, SERVO); return
            case tid.A_GRIP: draw(t, CLAW_SHUT); t.fillCircle(8, 6, 2, 4); return   // claw holding a ball
            case tid.M_OPEN: draw(t, CLAW_OPEN); return
            case tid.M_CLOSE: draw(t, CLAW_SHUT); return
            case tid.A_RADIO: draw(t, ANTENNA); return
            case tid.A_PAGE: draw(t, PAGE); return
            case tid.M_T_QUARTER: miniC(t, "1/4", 3, 1); miniC(t, "S", 9, 1); return
            case tid.M_T_1S: bigC(t, "1", 1, 1); miniC(t, "S", 10, 1); return
            case tid.M_T_5S: bigC(t, "5", 1, 1); miniC(t, "S", 10, 1); return
            case tid.M_ON: miniC(t, "ON", 6, 5); return
            case tid.M_OFF: miniC(t, "OFF", 6, 1); return
            case tid.M_TOGGLE: draw(t, TOGGLE); return
            case tid.M_LEFT: bigC(t, "L", 4, 1); return
            case tid.M_RIGHT: bigC(t, "R", 4, 1); return
            case tid.M_SND_BEEP: miniC(t, "BEEP", 6, 1); return
            case tid.M_SND_HORN: draw(t, HORN); return
            case tid.M_SND_SIREN: draw(t, SIREN); return
            case tid.M_SND_HAPPY: face(t, 0); return
            case tid.M_SND_SAD: face(t, 1); return
            case tid.M_SND_GIGGLE: face(t, 2); return
            case tid.M_SND_HELLO: miniC(t, "HI", 6, 1); return
            case tid.M_SND_TWINKLE: draw(t, STAR); return
            case tid.M_SND_YAWN: face(t, 3); return
            case tid.M_SND_SPRING: draw(t, COIL); return
            case tid.M_SND_SOARING: draw(t, BIRD); return
            case tid.M_SND_MYSTERY: bigC(t, "?", 4, 1); return
            case tid.M_POWER: numberGlyph(t, "%"); return
            case tid.M_TIME: numberGlyph(t, "S"); return
            case tid.M_ANGLE: numberGlyph(t, "o"); return
        }
        if (id >= tid.M_SPEED_1 && id <= tid.M_SPEED_5) { speedBars(t, id - tid.M_SPEED_1 + 1); return }
        if (id >= tid.M_RED && id <= tid.M_BLACK) {
            t.fillCircle(8, 8, 5, COLOR_IDX[id - tid.M_RED])
            if (id == tid.M_BLACK) t.drawCircle(8, 8, 5, 1)
            return
        }
        if (tid.servoNum(id)) { bigC(t, "S" + tid.servoNum(id), 4, 1); return }
        if (id >= tid.M_ANG_0 && id <= tid.M_ANG_180) { needle(t, (id - tid.M_ANG_0) * 45); return }
        if (id >= tid.N_1 && id <= tid.N_5) { bigC(t, "" + (id - tid.N_1 + 1), 4, 1); return }
        bigC(t, "?", 4, 2)
    }

    // ---------- cache ----------
    const cache: Image[] = []

    export function tile(id: number, kind: number): Image {
        const key = id * 5 + kind
        let im = cache[key]
        if (!im) {
            im = image.create(16, 16)
            const bg = KIND_BG[kind]
            im.fillRect(1, 0, 14, 16, bg)
            im.fillRect(0, 1, 16, 14, bg)
            glyph(im, id)
            cache[key] = im
        }
        return im
    }

    // "my number" tiles with their number: few, so a short list is enough
    let numKeys: number[] = []
    let numImgs: Image[] = []

    function numberTile(x: number, kind: number): Image {
        const key = x * 5 + kind
        const at = numKeys.indexOf(key)
        if (at >= 0) return numImgs[at]
        if (numKeys.length > 40) { numKeys = []; numImgs = [] }
        const im = image.create(16, 16)
        const bg = KIND_BG[kind]
        im.fillRect(1, 0, 14, 16, bg)
        im.fillRect(0, 1, 16, 14, bg)
        const v = tid.valueOf(x)
        switch (tid.base(x)) {
            case tid.M_POWER: {
                miniC(im, "" + v, 2, 1)
                miniC(im, "%", 8, 1)
                // power meter along the bottom
                im.fillRect(2, 13, 12, 2, 15)
                im.fillRect(2, 13, Math.idiv(v * 12 + 50, 100), 2, 5)
                break
            }
            case tid.M_TIME:
                miniC(im, tiles.tenths(v), 3, 1)
                miniC(im, "S", 9, 1)
                break
            case tid.M_ANGLE:
                needle(im, v)
                break
        }
        numKeys.push(key)
        numImgs.push(im)
        return im
    }

    /** any tile in a rule: a "my number" tile shows its number */
    export function any(x: number, kind: number): Image {
        return tid.hasValue(x) ? numberTile(x, kind) : tile(x, kind)
    }

    /** A "show picture" tile with its own LED pattern */
    export function showTile(t: Image, x: number, y: number, bits: number) {
        const bg = KIND_BG[tiles.K_ACT]
        t.fillRect(x + 1, y, 14, 16, bg)
        t.fillRect(x, y + 1, 16, 14, bg)
        ledGlyph(t, x, y, bits)
    }
}
