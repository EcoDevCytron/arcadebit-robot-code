// ============================================================
//  ROBOT:CODE - programs: data model, flash storage, samples
// ============================================================

class ERule {
    when: number[]
    doo: number[]
    leds: number      // picture for "show": bit (row*5+col)
    constructor(when: number[], doo: number[], leds: number) {
        this.when = when
        this.doo = doo
        this.leds = leds
    }
    isEmpty() {
        return this.when.length == 0 && this.doo.length == 0
    }
}

class Program {
    pages: ERule[][]
    constructor() {
        this.pages = []
        for (let i = 0; i < tid.NUM_PAGES; i++) this.pages.push([])
    }

    ruleCount() {
        let n = 0
        for (let i = 0; i < this.pages.length; i++) n += this.pages[i].length
        return n
    }

    /** forRobot: leave out rules that do nothing, or that the chosen robot cannot do */
    serialize(forRobot: boolean): Buffer {
        // worst case size: header + per rule (1 + 3 + 1 + 5 + 4)
        // ("my number" tiles take 2 bytes: at most 13 per rule in practice, 16 to be safe)
        const tmp = control.createBuffer(4 + tid.NUM_PAGES * (1 + tid.MAX_RULES * 16))
        let p = 0
        tmp[p++] = tid.PROG_MAGIC
        tmp[p++] = this.usesNumbers() ? tid.PROG_VERSION_NUM : tid.PROG_VERSION
        tmp[p++] = models.current
        tmp[p++] = tid.NUM_PAGES
        for (let i = 0; i < tid.NUM_PAGES; i++) {
            const rules = this.pages[i]
            const countAt = p++
            let n = 0
            for (let j = 0; j < rules.length; j++) {
                const r = rules[j]
                if (r.isEmpty()) continue
                if (forRobot && (r.doo.length == 0 || !Program.fits(r))) continue
                n++
                tmp[p++] = r.when.length
                for (let k = 0; k < r.when.length; k++) {
                    tmp[p++] = tid.base(r.when[k])
                    if (tid.hasValue(r.when[k])) tmp[p++] = tid.valueOf(r.when[k])
                }
                const show = r.doo.length > 0 && r.doo[0] == tid.A_SHOW
                let nd = r.doo.length + (show ? 4 : 0)
                for (let k = 1; k < r.doo.length; k++) if (tid.hasValue(r.doo[k])) nd++
                tmp[p++] = nd
                for (let k = 0; k < r.doo.length; k++) {
                    tmp[p++] = tid.base(r.doo[k])
                    if (k > 0 && tid.hasValue(r.doo[k])) tmp[p++] = tid.valueOf(r.doo[k])
                    if (k == 0 && show) {
                        tmp.setNumber(NumberFormat.UInt32LE, p, r.leds)
                        p += 4
                    }
                }
            }
            tmp[countAt] = n
        }
        return tmp.slice(0, p)
    }

    /** does any rule use a "my number" tile? (then the image is version 3) */
    usesNumbers(): boolean {
        for (let i = 0; i < this.pages.length; i++)
            for (let j = 0; j < this.pages[i].length; j++) {
                const r = this.pages[i][j]
                for (let k = 1; k < r.when.length; k++) if (tid.hasValue(r.when[k])) return true
                for (let k = 1; k < r.doo.length; k++) if (tid.hasValue(r.doo[k])) return true
            }
        return false
    }

    /** can the chosen robot do this rule? */
    static fits(r: ERule): boolean {
        for (let k = 0; k < r.when.length; k++) if (!models.tileOk(r.when[k])) return false
        for (let k = 0; k < r.doo.length; k++) if (!models.tileOk(r.doo[k])) return false
        return true
    }

    static parse(buf: Buffer): Program {
        const prog = new Program()
        if (!buf || buf.length < 4 || buf[0] != tid.PROG_MAGIC) return prog
        if (buf[1] != 1 && buf[1] != tid.PROG_VERSION && buf[1] != tid.PROG_VERSION_NUM) return prog
        let p = buf[1] == 1 ? 2 : 3       // version 2 has the robot model at byte 2
        const np = Math.min(buf[p++], tid.NUM_PAGES)
        for (let i = 0; i < np && p < buf.length; i++) {
            const nr = buf[p++]
            for (let j = 0; j < nr && p < buf.length; j++) {
                const when: number[] = []
                const doo: number[] = []
                let leds = 0
                const nw = buf[p++]
                for (let k = 0; k < nw && p < buf.length; k++) {
                    let t = buf[p++]
                    if (k > 0 && tid.hasValue(t) && p < buf.length) t = tid.withValue(t, buf[p++])
                    when.push(t)
                }
                const nd = buf[p++]
                const end = Math.min(buf.length, p + nd)
                while (p < end) {
                    let t = buf[p++]
                    if (doo.length > 0 && tid.hasValue(t) && p < end) t = tid.withValue(t, buf[p++])
                    doo.push(t)
                    if (doo.length == 1 && t == tid.A_SHOW && p + 4 <= end) {
                        leds = buf.getNumber(NumberFormat.UInt32LE, p)
                        p += 4
                    }
                }
                if (prog.pages[i].length < tid.MAX_RULES) prog.pages[i].push(new ERule(when, doo, leds))
            }
        }
        return prog
    }
}

namespace store {
    export const SLOTS = 3

    export function load(slot: number): Program {
        const k = "zc" + slot
        if (!settings.exists(k)) return new Program()
        return Program.parse(settings.readBuffer(k))
    }

    export function save(slot: number, prog: Program) {
        settings.writeBuffer("zc" + slot, prog.serialize(false))
    }

    export const NAME_LEN = 18

    /** the program's own name, or "Program 1".."Program 3" */
    export function name(slot: number): string {
        const k = "zn" + slot
        if (settings.exists(k)) {
            const n = settings.readString(k)
            if (n && n.length > 0) return n
        }
        return "Program " + (slot + 1)
    }

    export function setName(slot: number, n: string) {
        n = clean(n)
        if (n.length == 0) settings.remove("zn" + slot)
        else settings.writeString("zn" + slot, n)
    }

    /** letters, digits, space, - and _ only (the name also goes into a file name) */
    export function clean(n: string): string {
        if (!n) return ""
        let out = ""
        for (let i = 0; i < n.length && out.length < NAME_LEN; i++) {
            const c = n.charAt(i)
            if (c == " " && out.length == 0) continue          // no spaces at the start
            if ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c == " " || c == "-" || c == "_") out += c
        }
        // no spaces at the end
        while (out.length > 0 && out.charAt(out.length - 1) == " ") out = out.substr(0, out.length - 1)
        return out
    }

    export function lastSlot(): number {
        return settings.exists("slot") ? settings.readNumber("slot") : 0
    }

    export function setLastSlot(s: number) {
        settings.writeNumber("slot", s)
    }
}

namespace samples {
    /** 25-char picture, "#" = LED on */
    export function pic(p: string): number {
        let bits = 0
        for (let i = 0; i < 25; i++) if (p.charAt(i) == "#") bits |= (1 << i)
        return bits
    }

    const HEART = pic(".#.#." + "#####" + "#####" + ".###." + "..#..")
    const SMALL_HEART = pic("....." + ".#.#." + ".###." + "..#.." + ".....")
    const SMILE = pic("....." + ".#.#." + "....." + "#...#" + ".###.")
    const SAD = pic("....." + ".#.#." + "....." + ".###." + "#...#")
    const UP = pic("..#.." + ".###." + "#.#.#" + "..#.." + "..#..")

    function r(when: number[], doo: number[]): ERule {
        return new ERule(when, doo, 0)
    }
    function show(when: number[], leds: number): ERule {
        return new ERule(when, [tid.A_SHOW], leds)
    }

    export const NAMES = ["Obstacle dodger", "Line follower", "Remote control car", "Dance party", "Night patrol",
        "Claw grabber", "Striker remote"]
    export const INFO = [
        "Drives forward and spins away from walls.",
        "Follows a black line with the line sensor.",
        "Run screen: drive it with the ARCADE:BIT buttons.",
        "Spins, flashes and switches between 2 pages.",
        "Lights turn on in the dark. Clap for the siren!",
        "Grabs what it finds. Robot button A lets go.",
        "Run screen: D-pad drives, A shoots, B opens."
    ]

    /** can sample i be used with the chosen robot? */
    export function fits(i: number): boolean {
        const m = models.current
        if (i == 0 || i == 1) return robots.hasSonar(m) && robots.hasLine(m)
        if (i == 5) return m == robots.BEETLEBIT
        if (i == 6) return m == robots.STRIKERBIT
        return true
    }

    /** sample numbers for the chosen robot */
    export function list(): number[] {
        const out: number[] = []
        for (let i = 0; i < NAMES.length; i++) if (fits(i)) out.push(i)
        return out
    }

    /** headlights -> RGB lights on robots without headlights */
    function adapt(p: Program) {
        if (robots.hasHeadlights(models.current)) return
        for (let i = 0; i < p.pages.length; i++) {
            const rules = p.pages[i]
            for (let j = 0; j < rules.length; j++) {
                const d = rules[j].doo
                if (d.length == 0 || d[0] != tid.A_HEADLIGHT) continue
                if (d.indexOf(tid.M_TOGGLE) >= 0) {
                    if (robots.hasGrip(models.current)) rules[j].doo = [tid.A_GRIP]
                    else rules[j].doo = [tid.A_SOUND, tid.M_SND_HAPPY]
                } else rules[j].doo = [tid.A_RGB, d.indexOf(tid.M_OFF) >= 0 ? tid.M_BLACK : tid.M_WHITE]
            }
        }
    }

    export function make(i: number): Program {
        const p = build(i)
        adapt(p)
        return p
    }

    function build(i: number): Program {
        const p = new Program()
        const p1 = p.pages[0]
        const p2 = p.pages[1]
        if (i == 0) {
            p1.push(show([tid.S_START], SMILE))
            p1.push(r([], [tid.A_FORWARD, tid.M_SPEED_1 + 2]))
            p1.push(r([tid.S_OBSTACLE, tid.F_CM_20], [tid.A_SPIN_RIGHT, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_OBSTACLE, tid.F_CM_20], [tid.A_RGB, tid.M_RED]))
            p1.push(r([tid.S_OBSTACLE, tid.F_CLEAR], [tid.A_RGB, tid.M_GREEN]))
        } else if (i == 1) {
            p1.push(r([tid.S_START], [tid.A_HEADLIGHT, tid.M_ON]))
            p1.push(r([tid.S_LINE, tid.F_LINE_CENTER], [tid.A_FORWARD, tid.M_SPEED_1 + 1]))
            p1.push(r([tid.S_LINE, tid.F_LINE_LEFT], [tid.A_CURVE_LEFT, tid.M_SPEED_1 + 1]))
            p1.push(r([tid.S_LINE, tid.F_LINE_RIGHT], [tid.A_CURVE_RIGHT, tid.M_SPEED_1 + 1]))
            p1.push(r([tid.S_LINE, tid.F_LINE_NONE], [tid.A_STOP]))
            p1.push(show([tid.S_LINE, tid.F_LINE_NONE], SAD))
            p1.push(show([tid.S_LINE, tid.F_LINE_CENTER], UP))
        } else if (i == 2) {
            p1.push(show([tid.S_START], UP))
            p1.push(r([tid.S_REMOTE, tid.F_R_UP], [tid.A_FORWARD, tid.M_T_1S]))
            p1.push(r([tid.S_REMOTE, tid.F_R_DOWN], [tid.A_BACKWARD, tid.M_T_1S]))
            p1.push(r([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_SPIN_LEFT, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_RIGHT], [tid.A_SPIN_RIGHT, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_A], [tid.A_SOUND, tid.M_SND_HORN]))
            p1.push(r([tid.S_REMOTE, tid.F_R_B], [tid.A_HEADLIGHT, tid.M_TOGGLE]))
        } else if (i == 3) {
            p1.push(show([tid.S_START], HEART))
            p1.push(r([tid.S_START], [tid.A_RGB, tid.M_RED, tid.M_BLUE]))
            p1.push(r([tid.S_START], [tid.A_SPIN_LEFT, tid.M_T_1S]))
            p1.push(r([tid.S_SHAKE], [tid.A_SOUND, tid.M_SND_GIGGLE]))
            p1.push(r([tid.S_TIMER, tid.M_T_1S], [tid.A_PAGE, tid.N_1 + 1]))
            p2.push(show([tid.S_START], SMALL_HEART))
            p2.push(r([tid.S_START], [tid.A_RGB, tid.M_BLUE, tid.M_RED]))
            p2.push(r([tid.S_START], [tid.A_SPIN_RIGHT, tid.M_T_1S]))
            p2.push(r([tid.S_START], [tid.A_SOUND, tid.M_SND_TWINKLE]))
            p2.push(r([tid.S_TIMER, tid.M_T_1S], [tid.A_PAGE, tid.N_1]))
        } else if (i == 5) {
            // BEETLE:BIT claw: drive up to something, grab it, turn round
            const p3 = p.pages[2]
            p1.push(r([tid.S_START], [tid.A_GRIP, tid.M_OPEN]))
            p1.push(show([tid.S_START], UP))
            p1.push(r([], [tid.A_FORWARD, tid.M_SPEED_1 + 1]))
            p1.push(r([tid.S_OBSTACLE, tid.F_CM_10], [tid.A_PAGE, tid.N_1 + 1]))
            p2.push(r([tid.S_START], [tid.A_STOP]))
            p2.push(r([tid.S_START], [tid.A_GRIP, tid.M_CLOSE]))
            p2.push(r([tid.S_START], [tid.A_SOUND, tid.M_SND_HAPPY]))
            p2.push(r([tid.S_TIMER, tid.M_T_1S], [tid.A_PAGE, tid.N_1 + 2]))
            p3.push(show([tid.S_START], HEART))
            p3.push(r([tid.S_START], [tid.A_SPIN_RIGHT, tid.M_T_1S]))
            p3.push(r([tid.S_BTN_A], [tid.A_GRIP, tid.M_OPEN]))
            p3.push(r([tid.S_BTN_A], [tid.A_PAGE, tid.N_1 + 3]))
            // let go, back away and turn, then look for the next object
            const p4 = p.pages[3]
            const p5 = p.pages[4]
            p4.push(r([tid.S_START], [tid.A_BACKWARD, tid.M_T_1S]))
            p4.push(r([tid.S_TIMER, tid.M_T_1S, tid.M_T_QUARTER], [tid.A_PAGE, tid.N_1 + 4]))
            p5.push(r([tid.S_START], [tid.A_SPIN_LEFT, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p5.push(r([tid.S_TIMER, tid.M_T_1S], [tid.A_PAGE, tid.N_1]))
        } else if (i == 6) {
            // STRIKER:BIT football: remote control with a shooter
            p1.push(r([tid.S_START], [tid.A_GRIP, tid.M_OPEN]))
            p1.push(r([tid.S_START], [tid.A_RGB, tid.M_BLUE]))
            p1.push(show([tid.S_START], UP))
            p1.push(r([tid.S_REMOTE, tid.F_R_UP], [tid.A_FORWARD, tid.M_SPEED_5, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_DOWN], [tid.A_BACKWARD, tid.M_SPEED_5, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_SPIN_LEFT, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_RIGHT], [tid.A_SPIN_RIGHT, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_A], [tid.A_GRIP, tid.M_CLOSE]))
            p1.push(r([tid.S_REMOTE, tid.F_R_B], [tid.A_GRIP, tid.M_OPEN]))
        } else {
            p1.push(r([tid.S_LIGHT, tid.F_DARK], [tid.A_HEADLIGHT, tid.M_ON]))
            p1.push(r([tid.S_LIGHT, tid.F_BRIGHT], [tid.A_HEADLIGHT, tid.M_OFF]))
            p1.push(r([tid.S_LOUD], [tid.A_SOUND, tid.M_SND_SIREN]))
            p1.push(r([tid.S_LOUD], [tid.A_RGB, tid.M_RED, tid.M_BLUE]))
            p1.push(r([tid.S_BTN_A], [tid.A_RGB, tid.M_BLACK]))
        }
        return p
    }
}
