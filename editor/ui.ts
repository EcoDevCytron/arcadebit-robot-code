// ============================================================
//  ROBOT:CODE - screen manager, input, sounds, drawing helpers
// ============================================================

const K_UP = 0
const K_DOWN = 1
const K_LEFT = 2
const K_RIGHT = 3
const K_A = 4
const K_B = 5

class Screen {
    constructor() { }
    enter() { }
    leave() { }
    update() { }
    key(k: number) { }
    draw(t: Image) { }
}

namespace ui {
    export let current: Screen = null

    export function go(s: Screen) {
        if (current) current.leave()
        current = s
        s.enter()
    }

    // ---------- sounds (short, in the background) ----------
    function fx(f0: number, f1: number, ms: number, vol: number) {
        music.play(music.createSoundEffect(WaveShape.Square, f0, f1, vol, 0, ms,
            SoundExpressionEffect.None, InterpolationCurve.Linear), music.PlaybackMode.InBackground)
    }
    export function click() { fx(1400, 1400, 18, 40) }
    export function select() { fx(700, 1400, 70, 70) }
    export function back() { fx(900, 450, 70, 60) }
    export function error() { fx(220, 160, 160, 90) }
    export function success() {
        control.runInParallel(function () {
            fx(784, 784, 90, 80); pause(100)
            fx(1047, 1047, 90, 80); pause(100)
            fx(1568, 1568, 160, 80)
        })
    }

    // ---------- drawing ----------
    export const BIG = image.scaledFont(image.font8, 2)

    export function center(t: Image, s: string, y: number, c: number) {
        t.print(s, 80 - s.length * 3, y, c, image.font8)
    }

    export function panel(t: Image, x: number, y: number, w: number, h: number, bg: number, border: number) {
        t.fillRect(x + 1, y, w - 2, h, bg)
        t.fillRect(x, y + 1, w, h - 2, bg)
        if (border >= 0) {
            t.drawLine(x + 1, y, x + w - 2, y, border)
            t.drawLine(x + 1, y + h - 1, x + w - 2, y + h - 1, border)
            t.drawLine(x, y + 1, x, y + h - 2, border)
            t.drawLine(x + w - 1, y + 1, x + w - 1, y + h - 2, border)
        }
    }

    // theme colours (see the palette in pxt.json): Cytron Education blue + orange on white
    export const C_BG = 9         // white
    export const C_BLUE = 8       // Cytron blue
    export const C_ORANGE = 4     // Cytron orange
    export const C_DARKBLUE = 14
    export const C_INK = 15
    export const C_SOFT = 13      // soft grey cards
    export const C_LINE = 11      // grey lines

    export function cursor(t: Image, x: number, y: number, w: number, h: number) {
        const c = (control.millis() >> 8) & 1 ? C_ORANGE : C_DARKBLUE
        t.drawRect(x - 2, y - 2, w + 4, h + 4, c)
        t.drawRect(x - 1, y - 1, w + 2, h + 2, c)
    }

    export function footer(t: Image, s: string) {
        const y = screen.height - 10
        t.fillRect(0, y, 160, 10, C_INK)
        t.print(s, 2, y + 1, 1, image.font8)
    }

    /** blue title bar */
    export function header(t: Image, s: string) {
        t.fillRect(0, 0, 160, 16, C_BLUE)
        t.fillRect(0, 16, 160, 1, C_ORANGE)
        t.print(s, 4, 4, 1, image.font8)
    }

    /** one line of a list; the bar is centred on the 8-pixel-high text */
    export function listItem(t: Image, s: string, x: number, y: number, w: number, selected: boolean) {
        if (selected) {
            panel(t, x, y - 2, w, 11, C_BLUE, -1)
            t.fillRect(x, y - 1, 2, 9, C_ORANGE)
            t.print(s, x + 6, y, 1, image.font8)
        } else t.print(s, x + 6, y, C_INK, image.font8)
    }

    /** a friendly robot (about 28 x 40) */
    export function robot(t: Image, x: number, y: number) {
        t.drawLine(x + 14, y + 2, x + 14, y + 6, C_INK)              // antenna
        t.fillCircle(x + 14, y + 2, 2, C_ORANGE)
        t.fillRect(x + 1, y + 10, 3, 6, C_ORANGE)                     // ears
        t.fillRect(x + 24, y + 10, 3, 6, C_ORANGE)
        panel(t, x + 3, y + 6, 22, 15, C_BLUE, C_INK)                 // head
        panel(t, x + 6, y + 9, 16, 9, 1, -1)                          // face
        t.fillRect(x + 9, y + 11, 3, 3, C_INK)                        // eyes
        t.fillRect(x + 16, y + 11, 3, 3, C_INK)
        t.drawLine(x + 11, y + 16, x + 16, y + 16, C_INK)             // smile
        t.setPixel(x + 10, y + 15, C_INK)
        t.setPixel(x + 17, y + 15, C_INK)
        t.fillRect(x + 12, y + 21, 4, 2, C_INK)                       // neck
        t.fillRect(x, y + 25, 3, 9, C_DARKBLUE)                       // arms
        t.fillRect(x + 25, y + 25, 3, 9, C_DARKBLUE)
        panel(t, x + 3, y + 23, 22, 13, C_BLUE, C_INK)                // body
        panel(t, x + 7, y + 26, 14, 6, 1, -1)                         // chest lights
        t.fillRect(x + 9, y + 28, 2, 2, 2)
        t.fillRect(x + 13, y + 28, 2, 2, 5)
        t.fillRect(x + 17, y + 28, 2, 2, 7)
        t.fillCircle(x + 8, y + 37, 3, C_INK)                         // wheels
        t.fillCircle(x + 20, y + 37, 3, C_INK)
        t.setPixel(x + 8, y + 37, C_LINE)
        t.setPixel(x + 20, y + 37, C_LINE)
    }

    export function wrap(text: string, maxChars: number): string[] {
        const out: string[] = []
        const words = text.split(" ")
        let line = ""
        for (let i = 0; i < words.length; i++) {
            const w = words[i]
            if (line.length == 0) line = w
            else if (line.length + 1 + w.length <= maxChars) line = line + " " + w
            else { out.push(line); line = w }
        }
        if (line.length > 0) out.push(line)
        return out
    }

    /** signal bars from robot RSSI (smaller = closer) */
    export function bars(t: Image, x: number, y: number, rssi: number) {
        const n = rssi < 50 ? 4 : rssi < 62 ? 3 : rssi < 74 ? 2 : 1
        for (let i = 0; i < 4; i++)
            t.fillRect(x + i * 3, y + 6 - i * 2, 2, 2 + i * 2, i < n ? 7 : C_LINE)
    }

    export function robotLabel(): string {
        return link.robot ? link.robotName : "no robot"
    }
}

// ------------------------------------------------------------
//  The ARCADE:BIT's own micro:bit 5x5 LEDs show what is going on
// ------------------------------------------------------------
namespace mleds {
    export const R = "###.." + "#..#." + "###.." + "#.#.." + "#..#."
    export const UP = "..#.." + ".###." + "#.#.#" + "..#.." + "..#.."
    export const CHECK = "....." + "....#" + "...#." + "#.#.." + ".#..."
    export const CROSS = "#...#" + ".#.#." + "..#.." + ".#.#." + "#...#"
    export const PLAY = ".#..." + ".##.." + ".###." + ".##.." + ".#..."
    export const CAR = "....." + ".###." + "#####" + ".#.#." + "....."
    let ok = false

    export function show(p: string) {
        if (!ok) {
            ok = true
            ledmatrix.start()
        }
        for (let r = 0; r < 5; r++) {
            let bits = 0
            for (let c = 0; c < 5; c++) {
                bits = bits << 1
                if (p.charAt(r * 5 + c) == "#") bits |= 1
            }
            ledmatrix.setRow(r, bits)
        }
    }
}
