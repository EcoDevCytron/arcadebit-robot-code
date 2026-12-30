// ============================================================
//  ROBOT:CODE ROBOT - rule engine
//
//  A program has up to 5 pages. Each page is a list of rules:
//      WHEN <sensor> [filters]   DO <actuator> [modifiers]
//  Every 20 ms the engine looks at every rule on the current
//  page, in order:
//   * "state" sensors (always, obstacle, line, light) fire for
//     as long as they are true,
//   * "event" sensors (buttons, shake, loud, logo, radio, remote,
//     timer, page start) fire once per event.
//  If two rules drive the motors at the same time, the later
//  rule wins. A move with a time ("forward 1 s") owns the motors
//  until its time is up, so a short manoeuvre is not interrupted.
// ============================================================

class Rule {
    sensor: number
    filters: number[]
    act: number
    mods: number[]
    leds: number      // 25 bits, bit (row*5+col)
    busy: boolean
    last: number
    constructor() {
        this.sensor = tid.S_ALWAYS
        this.filters = []
        this.act = tid.NONE
        this.mods = []
        this.leds = 0
        this.busy = false
        this.last = 0
    }
}

namespace engine {
    export let pages: Rule[][] = []
    export let page = 0
    export let running = false
    export let lightLvl = 255

    // events, latched by the handlers in main.ts and consumed by tick()
    export let evA = false
    export let evB = false
    export let evLogo = false
    export let evShake = false
    export let evLoud = false
    export let evRadio = 0
    export let evRemote = 0

    let gen = 0             // changes on every page switch / stop
    let locked = false      // a timed move owns the motors
    let lockId = 0
    let startPending = false
    let usesLight = false
    let lastLightRead = 0
    let ledShown = -1

    const SPEEDS = [0, 70, 110, 150, 200, 255]
    // rero:micro: small, light and quick on its feet, so speed tiles 1-5 drive it at
    // about half the power of the bigger robots (speed 3: 31 % instead of 59 %).
    // Speed 1 stays at 20 % so the motors still start. "my power" is not changed.
    const SPEEDS_RERO = [0, 50, 65, 80, 100, 125]
    const COLORS = [0xff0000, 0xff6000, 0xffd000, 0x00ff00, 0x0000ff, 0xa000ff, 0xffffff, 0x000000]

    // ---------------- loading ----------------
    /** Parse a program image; returns false if it is damaged. */
    export let model = robots.ZOOMBIT

    /** Robot model a program image was made for, or -1 if it is not a program. */
    export function modelOf(buf: Buffer): number {
        if (!buf || buf.length < 4 || buf[0] != tid.PROG_MAGIC) return -1
        if (buf[1] == 1) return robots.ZOOMBIT          // first version: ZOOM:BIT only
        if ((buf[1] == tid.PROG_VERSION || buf[1] == tid.PROG_VERSION_NUM) && buf[2] < robots.COUNT) return buf[2]
        return -1
    }

    export function load(buf: Buffer): boolean {
        const m = modelOf(buf)
        if (m < 0) return false
        let p = buf[1] == 1 ? 2 : 3
        const np = buf[p++]
        if (np < 1 || np > tid.NUM_PAGES) return false
        const out: Rule[][] = []
        let light = false
        for (let i = 0; i < np; i++) {
            if (p >= buf.length) return false
            const nr = buf[p++]
            if (nr > tid.MAX_RULES) return false
            const rules: Rule[] = []
            for (let j = 0; j < nr; j++) {
                const r = new Rule()
                if (p >= buf.length) return false
                const nw = buf[p++]
                if (nw > tid.MAX_WHEN || p + nw > buf.length) return false
                for (let k = 0; k < nw; k++) {
                    if (p >= buf.length) return false
                    let t = buf[p++]
                    if (tid.hasValue(t)) {          // "my number" tile: value byte follows
                        if (p >= buf.length) return false
                        t = tid.withValue(t, buf[p++])
                    }
                    if (k == 0) r.sensor = t
                    else r.filters.push(t)
                }
                if (p >= buf.length) return false
                const nd = buf[p++]
                if (p + nd > buf.length) return false
                const end = p + nd
                let k = 0
                while (p < end) {
                    let t = buf[p++]
                    if (k > 0 && tid.hasValue(t)) {
                        if (p >= end) return false
                        t = tid.withValue(t, buf[p++])
                    }
                    if (k == 0) {
                        r.act = t
                        if (t == tid.A_SHOW) {
                            if (p + 4 > end) return false
                            r.leds = buf.getNumber(NumberFormat.UInt32LE, p)
                            p += 4
                        }
                    } else r.mods.push(t)
                    k++
                }
                if (r.sensor == tid.S_LIGHT) light = true
                rules.push(r)
            }
            out.push(rules)
        }
        pages = out
        model = m
        usesLight = light
        return true
    }

    /** Does the loaded program use this sensor anywhere? */
    export function usesSensor(s: number): boolean {
        for (let i = 0; i < pages.length; i++)
            for (let j = 0; j < pages[i].length; j++)
                if (pages[i][j].sensor == s) return true
        return false
    }

    export function hasProgram() {
        return pages.length > 0
    }

    // ---------------- outputs ----------------
    /** true while the robot shows its pairing passcode: programs may not draw */
    export let ledsHeld = false

    export function showLeds(bits: number) {
        if (ledsHeld) { ledShown = -1; return }
        if (bits == ledShown) return
        ledShown = bits
        for (let r = 0; r < 5; r++)
            for (let c = 0; c < 5; c++) {
                if ((bits >> (r * 5 + c)) & 1) led.plot(c, r)
                else led.unplot(c, r)
            }
    }

    /** the display was changed behind our back: draw the next picture again */
    export function forgetLeds() {
        ledShown = -1
    }

    /** 25-char pattern, "#" = on */
    export function showPattern(p: string) {
        let bits = 0
        for (let i = 0; i < 25; i++) if (p.charAt(i) == "#") bits |= (1 << i)
        showLeds(bits)
    }

    function resetOutputs() {
        hw.brake()
        hw.headlights(0, 0)
        hw.rgb(0, 0)
        ledShown = -1
        showLeds(0)
    }

    // ---------------- running ----------------
    export function start() {
        if (!hasProgram()) return
        resetOutputs()
        running = true
        switchPage(0)
    }

    export function stop() {
        running = false
        gen++
        locked = false
        lockId++
        resetOutputs()
        hw.servosOff()
    }

    export function switchPage(n: number) {
        if (n < 0 || n >= pages.length) return
        gen++
        page = n
        locked = false
        lockId++
        const now = control.millis()
        const rules = pages[page]
        for (let i = 0; i < rules.length; i++) {
            rules[i].busy = false
            rules[i].last = now
        }
        startPending = true
    }

    function countOf(list: number[], id: number) {
        let n = 0
        for (let i = 0; i < list.length; i++) if (list[i] == id) n++
        return n
    }

    function firstInRange(list: number[], lo: number, hi: number): number {
        for (let i = 0; i < list.length; i++) if (list[i] >= lo && list[i] <= hi) return list[i]
        return 0
    }

    /** value of the first "my number" tile `id` in the list, or -1 */
    function numberOf(list: number[], id: number): number {
        for (let i = 0; i < list.length; i++) if (tid.base(list[i]) == id) return tid.valueOf(list[i])
        return -1
    }

    /** total time in ms: preset times add up, plus "my time" */
    export function durationOf(list: number[]): number {
        let ms = countOf(list, tid.M_T_QUARTER) * 250 + countOf(list, tid.M_T_1S) * 1000 + countOf(list, tid.M_T_5S) * 5000
        for (let i = 0; i < list.length; i++) if (tid.base(list[i]) == tid.M_TIME) ms += tid.valueOf(list[i]) * 100
        return ms
    }

    export function tick() {
        // take a snapshot of the events
        const a = evA, b = evB, logo = evLogo, shake = evShake, loud = evLoud
        const rad = evRadio, rem = evRemote
        evA = false
        evB = false
        evLogo = false
        evShake = false
        evLoud = false
        evRadio = 0
        evRemote = 0
        if (!running) return

        const now = control.millis()
        if (usesLight && now - lastLightRead > 250) {
            lastLightRead = now
            lightLvl = input.lightLevel()
        }
        const line = hw.linePos()
        const dist = hw.distance
        const started = startPending
        startPending = false
        const g = gen
        const rules = pages[page]

        for (let i = 0; i < rules.length; i++) {
            if (gen != g || !running) break      // a rule switched page or stopped
            const r = rules[i]
            if (r.busy) continue
            const f = r.filters.length > 0 ? r.filters[0] : 0
            let fire = false
            switch (r.sensor) {
                case tid.S_ALWAYS: fire = true; break
                case tid.S_START: fire = started; break
                case tid.S_BTN_A: fire = a; break
                case tid.S_BTN_B: fire = b; break
                case tid.S_LOGO: fire = logo; break
                case tid.S_SHAKE: fire = shake; break
                case tid.S_LOUD: fire = loud; break
                case tid.S_OBSTACLE:
                    if (f == tid.F_CLEAR) fire = dist > 30
                    else if (f == tid.F_CM_10) fire = dist < 10
                    else if (f == tid.F_CM_30) fire = dist < 30
                    else fire = dist < 20
                    break
                case tid.S_LINE:
                    if (f == tid.F_LINE_LEFT) fire = line == 1 || line == 2
                    else if (f == tid.F_LINE_CENTER) fire = line == 3
                    else if (f == tid.F_LINE_RIGHT) fire = line == 4 || line == 5
                    else if (f == tid.F_LINE_NONE) fire = line == 0
                    else if (f == tid.F_LINE_ALL) fire = line == 6
                    else fire = line != 0
                    break
                case tid.S_LIGHT:
                    fire = f == tid.F_BRIGHT ? lightLvl > 160 : lightLvl < 40
                    break
                case tid.S_TIMER: {
                    let period = durationOf(r.filters)
                    if (period == 0) period = 1000
                    if (now - r.last >= period) {
                        r.last = now
                        fire = true
                    }
                    break
                }
                case tid.S_RADIO:
                    fire = rad != 0 && (f == 0 || rad == f - tid.N_1 + 1)
                    break
                case tid.S_REMOTE:
                    fire = rem != 0 && (f == 0 || rem == f)
                    break
            }
            if (fire) execute(r)
        }
    }

    function execute(r: Rule) {
        const act = r.act
        const m = r.mods
        if (act >= tid.A_FORWARD && act <= tid.A_CURVE_RIGHT) {
            const sp = firstInRange(m, tid.M_SPEED_1, tid.M_SPEED_5)
            const pct = numberOf(m, tid.M_POWER)
            const p = pct >= 0 ? Math.idiv(Math.min(100, pct) * 255, 100) : (model == robots.REROMICRO ? SPEEDS_RERO : SPEEDS)[sp ? sp - tid.M_SPEED_1 + 1 : 3]
            const slow = Math.idiv(p * 35, 100)
            let l = p, rr = p
            if (act == tid.A_BACKWARD) { l = -p; rr = -p }
            else if (act == tid.A_SPIN_LEFT) { l = -p; rr = p }
            else if (act == tid.A_SPIN_RIGHT) { l = p; rr = -p }
            else if (act == tid.A_CURVE_LEFT) { l = slow; rr = p }
            else if (act == tid.A_CURVE_RIGHT) { l = p; rr = slow }
            const dur = durationOf(m)
            if (dur > 0) {
                lockId++
                const my = lockId
                locked = true
                hw.setMotors(l, rr)
                r.busy = true
                control.runInParallel(function () {
                    basic.pause(dur)
                    if (locked && lockId == my) {
                        locked = false
                        hw.brake()
                    }
                    r.busy = false
                })
            } else if (!locked) {
                hw.setMotors(l, rr)
            }
            return
        }
        switch (act) {
            case tid.A_STOP:
                if (!locked) hw.brake()
                break
            case tid.A_HEADLIGHT: {
                const mode = firstInRange(m, tid.M_ON, tid.M_TOGGLE)
                const side = firstInRange(m, tid.M_LEFT, tid.M_RIGHT)
                let l = hw.headL, rr = hw.headR
                const doL = side != tid.M_RIGHT, doR = side != tid.M_LEFT
                if (mode == tid.M_TOGGLE) {
                    if (doL) l = 1 - l
                    if (doR) rr = 1 - rr
                } else {
                    const v = mode == tid.M_OFF ? 0 : 1
                    if (doL) l = v
                    if (doR) rr = v
                }
                hw.headlights(l, rr)
                break
            }
            case tid.A_RGB: {
                const cols: number[] = []
                for (let i = 0; i < m.length; i++)
                    if (m[i] >= tid.M_RED && m[i] <= tid.M_BLACK) cols.push(COLORS[m[i] - tid.M_RED])
                if (cols.length == 0) hw.rgb(0xffffff, 0xffffff)
                else if (cols.length == 1) hw.rgb(cols[0], cols[0])
                else hw.rgb(cols[0], cols[1])
                break
            }
            case tid.A_SHOW:
                showLeds(r.leds)
                break
            case tid.A_GRIP: {
                const mode = firstInRange(m, tid.M_OPEN, tid.M_CLOSE)
                if (mode == tid.M_OPEN) hw.grip(false)
                else if (mode == tid.M_CLOSE) hw.grip(true)
                else hw.grip(hw.gripClosed != 1)       // no modifier: toggle
                break
            }
            case tid.A_SOUND: {
                const snds: number[] = []
                for (let i = 0; i < m.length; i++)
                    if (m[i] >= tid.M_SND_BEEP && m[i] <= tid.M_SND_MYSTERY) snds.push(m[i])
                if (snds.length == 0) snds.push(tid.M_SND_BEEP)
                r.busy = true
                const g = gen
                control.runInParallel(function () {
                    for (let i = 0; i < snds.length && gen == g; i++) playSound(snds[i])
                    r.busy = false
                })
                break
            }
            case tid.A_SERVO: {
                let ch = 1
                for (let i = 0; i < m.length; i++) if (tid.servoNum(m[i])) { ch = tid.servoNum(m[i]); break }
                const an = firstInRange(m, tid.M_ANG_0, tid.M_ANG_180)
                const my = numberOf(m, tid.M_ANGLE)
                hw.servo(ch, my >= 0 ? Math.min(180, my) : an ? (an - tid.M_ANG_0) * 45 : 90)
                break
            }
            case tid.A_RADIO: {
                const n = firstInRange(m, tid.N_1, tid.N_5)
                radio.sendNumber(n ? n - tid.N_1 + 1 : 1)
                break
            }
            case tid.A_PAGE: {
                const n = firstInRange(m, tid.N_1, tid.N_5)
                switchPage(n ? n - tid.N_1 : 0)
                break
            }
        }
    }

    export function playSound(s: number) {
        switch (s) {
            case tid.M_SND_BEEP: music.playTone(988, 150); break
            case tid.M_SND_HORN:
                music.playTone(415, 140)
                basic.pause(60)
                music.playTone(415, 300)
                break
            case tid.M_SND_SIREN:
                for (let i = 0; i < 3; i++) {
                    music.playTone(660, 250)
                    music.playTone(880, 250)
                }
                break
            case tid.M_SND_HAPPY: soundExpression.happy.playUntilDone(); break
            case tid.M_SND_SAD: soundExpression.sad.playUntilDone(); break
            case tid.M_SND_GIGGLE: soundExpression.giggle.playUntilDone(); break
            case tid.M_SND_HELLO: soundExpression.hello.playUntilDone(); break
            case tid.M_SND_TWINKLE: soundExpression.twinkle.playUntilDone(); break
            case tid.M_SND_YAWN: soundExpression.yawn.playUntilDone(); break
            case tid.M_SND_SPRING: soundExpression.spring.playUntilDone(); break
            case tid.M_SND_SOARING: soundExpression.soaring.playUntilDone(); break
            case tid.M_SND_MYSTERY: soundExpression.mysterious.playUntilDone(); break
        }
    }
}
