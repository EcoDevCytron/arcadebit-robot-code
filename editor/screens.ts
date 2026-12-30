// ============================================================
//  ROBOT:CODE - start, home, robot type, programs, samples,
//  connect, send, run, drive, save-to-laptop and help screens
// ============================================================

// ---------------- simple list helpers ----------------
function drawList(t: Image, items: string[], sel: number, y0: number, step: number, w: number = 148) {
    for (let i = 0; i < items.length; i++) ui.listItem(t, items[i], 6, y0 + i * step, w, i == sel)
}

function listKey(k: number, sel: number, n: number): number {
    if (k == K_UP && sel > 0) { ui.click(); return sel - 1 }
    if (k == K_DOWN && sel < n - 1) { ui.click(); return sel + 1 }
    return sel
}

/** programs as a list: name, and the number of rules in small print below */
function drawPrograms(t: Image, sel: number, y0: number, step: number, counts: number[]) {
    for (let i = 0; i < store.SLOTS; i++) {
        const y = y0 + i * step
        // the rule count sits on the same line, at the right end of the row;
        // a long name is shortened so it stops before the count
        const n = counts[i]
        const s = n == 0 ? "empty" : n + (n == 1 ? " rule" : " rules")
        const cx = 6 + 148 - 5 - s.length * 6
        let nm = store.name(i)
        const maxc = Math.idiv(cx - 4 - 12, 6)
        if (nm.length > maxc) nm = nm.substr(0, maxc - 1) + "."
        ui.listItem(t, nm, 6, y, 148, i == sel)
        t.print(s, cx, y, i == sel ? 1 : ui.C_DARKBLUE, image.font8)
    }
}

function printLines(t: Image, lines: string[], x: number, y: number, step: number, max: number, c: number) {
    for (let i = 0; i < lines.length && i < max; i++) t.print(lines[i], x, y + i * step, c, image.font8)
}

// =====================================================================
// Start page: Cytron Education logo + copyright
class StartScreen extends Screen {
    t0: number
    stay: boolean
    /** stay: reached with B, so it waits for A instead of moving on by itself */
    constructor(stay?: boolean) {
        super()
        this.t0 = 0
        this.stay = !!stay
    }
    homeOk(): boolean { return false }
    enter() {
        this.t0 = control.millis()
        mleds.show(mleds.R)
    }
    update() {
        if (!this.stay && control.millis() - this.t0 > 6000) ui.go(new HomeScreen())
    }
    key(k: number) {
        if (k == K_A) { ui.select(); ui.go(new HomeScreen()) }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        t.drawTransparentImage(logo.CYTRON_EDU, 80 - (logo.CYTRON_EDU.width >> 1), 6)
        t.print("ROBOT:CODE", 21, 49, ui.C_DARKBLUE, ui.BIG)
        t.print("ROBOT:CODE", 20, 48, ui.C_BLUE, ui.BIG)
        t.fillRect(20, 66, 120, 1, ui.C_ORANGE)
        ui.center(t, "code robots, no laptop", 69, ui.C_INK)
        const c = ["Copyright (C) 2026", "Cytron Technologies", "Sdn. Bhd.", "All rights reserved."]
        for (let i = 0; i < c.length; i++) t.print(c[i], 80 - c[i].length * 3, 81 + i * 7, ui.C_DARKBLUE, image.font5)
        ui.footer(t, (control.millis() >> 9) & 1 ? "A: start" : "")
    }
}

// =====================================================================
// home-screen doodles: [doodle, x, y, ...] (doodles in ui.ts: chip, pad, sonar, zoom, micro:bit, wifi, ram, led, face)
const HOME_DOODLES = [6, 62, 40, 5, 92, 38, 8, 143, 24, 7, 153, 62, 1, 60, 99, 3, 88, 96, 2, 122, 100]

class HomeScreen extends Screen {
    sel: number
    constructor() {
        super()
        this.sel = 0
    }
    enter() { mleds.show(mleds.R) }
    items(): string[] {
        return ["Code my robot", "Samples", "Type: " + models.name(), "Pair: " + ui.robotLabel(),
            "Drive (remote)", "Mode: " + (models.advanced ? "Advanced" : "Basic"), "Save to laptop", "Help"]
    }
    key(k: number) {
        this.sel = listKey(k, this.sel, 8)
        if (this.sel == 5 && (k == K_LEFT || k == K_RIGHT)) {
            models.setAdvanced(!models.advanced)
            ui.click()
            return
        }
        if (k == K_B) { ui.toStart(); return }
        if (k != K_A) return
        ui.select()
        if (this.sel == 5) models.setAdvanced(!models.advanced)
        else if (this.sel == 0) ui.go(new SlotScreen())
        else if (this.sel == 1) ui.go(new SamplesScreen())
        else if (this.sel == 2) ui.go(new ModelScreen(this))
        else if (this.sel == 3) ui.go(new ConnectScreen(this, this))
        else if (this.sel == 4) ui.go(new DriveScreen(this))
        else if (this.sel == 6) ui.go(new SaveScreen(this))
        else ui.go(new HelpScreen(this))
    }
    draw(t: Image) {
        ui.homeBackground(t, HOME_DOODLES)
        t.fillRect(0, 0, 160, 21, ui.C_BLUE)
        t.fillRect(0, 21, 160, 2, ui.C_ORANGE)
        t.print("ROBOT:CODE", 21, 3, ui.C_DARKBLUE, ui.BIG)
        t.print("ROBOT:CODE", 20, 2, 1, ui.BIG)
        ui.robot(t, 109, ((screen.height + 13) >> 1) - 30)
        const items = this.items()
        const step = Math.min(12, Math.idiv(screen.height - 10 - 1 - 9 - 28, items.length - 1))
        for (let i = 0; i < items.length; i++) ui.menuItem(t, items[i], 3, 28 + i * step, i == this.sel)
        if (this.sel == 5) ui.footer(t, models.advanced ? "A: back to Basic" : "A: Advanced (own numbers)")
        else ui.footer(t, "A: select   B: title")
    }
}

// =====================================================================
// Which robot am I coding?
class ModelScreen extends Screen {
    back: Screen
    sel: number
    constructor(back: Screen) {
        super()
        this.back = back
        this.sel = models.current
    }
    key(k: number) {
        this.sel = listKey(k, this.sel, robots.COUNT)
        if (k == K_B) ui.toStart()
        else if (k == K_A) {
            models.set(this.sel)
            ui.success()
            ui.go(this.back)
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Which robot?")
        drawList(t, models.NAMES, this.sel, 22, 12, 100)
        for (let i = 0; i < robots.COUNT; i++)
            if (i == models.current) t.print("*", 110, 22 + i * 12, ui.C_ORANGE, image.font8)
        printLines(t, ui.wrap(models.INFO[this.sel], 25), 4, 83, 9, 3, ui.C_DARKBLUE)
        ui.footer(t, "A: choose     B: back")
    }
}

/** type a new name with the on-screen keyboard (empty = back to "Program N") */
function renameProgram(slot: number) {
    const n = game.askForString("Program name?", store.NAME_LEN)
    if (n === undefined || n === null) return
    store.setName(slot, n)
    ui.success()
}

// =====================================================================
class SlotScreen extends Screen {
    sel: number
    counts: number[]
    constructor() {
        super()
        this.sel = store.lastSlot()
        this.counts = []
        for (let i = 0; i < store.SLOTS; i++) this.counts.push(store.load(i).ruleCount())
    }
    key(k: number) {
        this.sel = listKey(k, this.sel, store.SLOTS)
        if (k == K_B) ui.toStart()
        else if (k == K_A) {
            ui.select()
            store.setLastSlot(this.sel)
            ui.go(new EditorScreen(this.sel))
        } else if (k == K_RIGHT) {
            ui.select()
            renameProgram(this.sel)
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "My programs (" + models.name() + ")")
        drawPrograms(t, this.sel, 28, 16, this.counts)
        t.print("RIGHT: rename", 6, 94, ui.C_DARKBLUE, image.font8)
        ui.footer(t, "A: edit      B: back")
    }
}

// =====================================================================
class SamplesScreen extends Screen {
    sel: number
    choosing: boolean
    slot: number
    constructor() {
        super()
        this.sel = 0
        this.choosing = false
        this.slot = store.lastSlot()
    }
    key(k: number) {
        if (this.choosing) {
            if (k == K_LEFT && this.slot > 0) { this.slot--; ui.click() }
            else if (k == K_RIGHT && this.slot < store.SLOTS - 1) { this.slot++; ui.click() }
            else if (k == K_B) { this.choosing = false; ui.back() }
            else if (k == K_A) {
                const id = samples.list()[this.sel]
                store.save(this.slot, samples.make(id))
                store.setName(this.slot, samples.NAMES[id])
                store.setLastSlot(this.slot)
                ui.success()
                ui.go(new EditorScreen(this.slot))
            }
            return
        }
        this.sel = listKey(k, this.sel, samples.list().length)
        if (k == K_B) ui.toStart()
        else if (k == K_A) { ui.select(); this.choosing = true }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Samples for " + models.name())
        const ids = samples.list()
        const names: string[] = []
        for (let i = 0; i < ids.length; i++) names.push(samples.NAMES[ids[i]])
        drawList(t, names, this.sel, 22, 11)
        printLines(t, ui.wrap(samples.INFO[ids[this.sel]], 25), 6, 91, 9, 2, ui.C_DARKBLUE)
        if (this.choosing) {
            ui.panel(t, 4, 36, 152, 50, 1, ui.C_BLUE)
            ui.center(t, "Load into which program?", 41, ui.C_INK)
            for (let i = 0; i < store.SLOTS; i++) {
                const x = 30 + i * 36
                const on = i == this.slot
                ui.panel(t, x, 56, 28, 18, on ? ui.C_ORANGE : ui.C_SOFT, on ? -1 : ui.C_LINE)
                t.print("" + (i + 1), x + 11, 61, on ? 1 : ui.C_INK, image.font8)
            }
            ui.center(t, store.name(this.slot), 76, ui.C_DARKBLUE)
            ui.footer(t, "A: load (replace) B: back")
        } else ui.footer(t, "A: use sample   B: back")
    }
}

// =====================================================================
class ConnectScreen extends Screen {
    back: Screen
    then: Screen
    sel: number
    lastScan: number
    switchedAt: number     // robot type was changed to match the robot
    // passcode step
    phase: number          // P_LIST, P_ASK, P_CODE, P_CHECK
    target: FoundRobot
    digits: number[]
    pos: number
    msg: string            // red line under the list / code boxes
    msgUntil: number
    constructor(back: Screen, then: Screen) {
        super()
        this.back = back
        this.then = then
        this.sel = 0
        this.lastScan = -10000
        this.switchedAt = 0
        this.phase = 0
        this.target = null
        this.digits = [0, 0, 0, 0]
        this.pos = 0
        this.msg = ""
        this.msgUntil = 0
    }
    enter() {
        link.found = []
        mleds.show(mleds.CAR)
    }
    homeOk(): boolean { return !this.switchedAt && this.phase != 1 && this.phase != 3 }
    sorted(): FoundRobot[] {
        const a = link.found.slice(0)
        a.sort(function (x: FoundRobot, y: FoundRobot) { return x.rssi - y.rssi })
        return a
    }
    say(s: string) {
        this.msg = s
        this.msgUntil = control.millis() + 3000
    }
    update() {
        if (this.switchedAt) {
            if (control.millis() - this.switchedAt > 2200) ui.go(this.then)
            return
        }
        if (this.phase == 0 && control.millis() - this.lastScan > 900) {
            this.lastScan = control.millis()
            link.discover()
        }
    }
    /** robot chosen: ask it to show its passcode */
    ask(fr: FoundRobot) {
        this.target = fr
        this.phase = 1
        control.runInParallel(() => {
            if (link.askPasscode(fr.serial)) {
                this.phase = 2
                this.digits = [0, 0, 0, 0]
                this.pos = 0
                this.msg = ""
                mleds.show(mleds.KEY)
                ui.select()
            } else {
                this.phase = 0
                ui.error()
                this.say("No answer. Robot software old?")
            }
        })
    }
    check() {
        this.phase = 3
        const fr = this.target
        const d = this.digits.slice(0)
        control.runInParallel(() => {
            const res = link.sendPasscode(fr.serial, d)
            if (res == zproto.PR_OK) {
                link.pair(fr)
                ui.success()
                const m = models.forBoard(fr.board)
                if (m != models.current) {
                    models.set(m)
                    this.switchedAt = control.millis()   // show the message, then go on
                } else ui.go(this.then)
                return
            }
            ui.error()
            if (res == zproto.PR_WRONG) {
                this.phase = 2
                this.pos = 0
                this.say("Wrong passcode. Try again.")
            } else {
                this.phase = 0
                mleds.show(mleds.CAR)
                this.say(res == zproto.PR_LOCKED ? "Too many tries. Pick again." :
                    res == zproto.PR_EXPIRED ? "Code timed out. Pick again." : "Robot is not answering.")
            }
        })
    }
    codeKey(k: number) {
        if (k == K_UP) { this.digits[this.pos] = (this.digits[this.pos] + 1) % 10; ui.click() }
        else if (k == K_DOWN) { this.digits[this.pos] = (this.digits[this.pos] + 9) % 10; ui.click() }
        else if (k == K_LEFT && this.pos > 0) { this.pos--; ui.click() }
        else if (k == K_RIGHT && this.pos < 3) { this.pos++; ui.click() }
        else if (k == K_A) {
            if (this.pos < 3) { this.pos++; ui.click() }
            else { ui.select(); this.check() }
        } else if (k == K_B) {
            ui.back()
            if (this.pos > 0) this.pos--
            else { this.phase = 0; mleds.show(mleds.CAR) }
        }
    }
    key(k: number) {
        if (this.switchedAt || this.phase == 1 || this.phase == 3) return
        if (this.phase == 2) { this.codeKey(k); return }
        const list = this.sorted()
        this.sel = listKey(k, this.sel, list.length)
        if (k == K_B) ui.toStart()
        else if (k == K_A && list.length > 0) {
            ui.select()
            this.ask(list[Math.min(this.sel, list.length - 1)])
        }
    }
    drawCode(t: Image) {
        const fr = this.target
        ui.header(t, "Passcode for " + fr.name)
        if (this.phase == 1) {
            const dots = "...".substr(0, (control.millis() >> 9) % 4)
            ui.center(t, "Asking " + fr.name + dots, 50, ui.C_BLUE)
            ui.footer(t, "")
            return
        }
        ui.center(t, "Look at the robot's lights", 22, ui.C_INK)
        ui.center(t, "and type its 4 numbers:", 32, ui.C_INK)
        for (let i = 0; i < 4; i++) {
            const x = 32 + i * 26
            const on = i == this.pos && this.phase == 2
            ui.panel(t, x, 46, 20, 26, on ? ui.C_ORANGE : ui.C_SOFT, on ? -1 : ui.C_LINE)
            t.print("" + this.digits[i], x + 4, 51, on ? 1 : ui.C_INK, ui.BIG)
            if (on) {
                // little arrows: up/down changes the number
                for (let j = 0; j < 3; j++) {
                    t.drawLine(x + 10 - j, 42 + j, x + 10 + j, 42 + j, ui.C_ORANGE)
                    t.drawLine(x + 10 - j, 76 - j, x + 10 + j, 76 - j, ui.C_ORANGE)
                }
            }
        }
        if (this.phase == 3) ui.center(t, "Checking...", 84, ui.C_BLUE)
        else if (this.msg && control.millis() < this.msgUntil) ui.center(t, this.msg, 84, 2)
        else ui.center(t, "Up/down: number", 84, ui.C_DARKBLUE)
        ui.footer(t, this.pos < 3 ? "A: next     B: back" : "A: pair     B: back")
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        if (this.phase != 0 && this.target && !this.switchedAt) { this.drawCode(t); return }
        ui.header(t, "Pair your robot")
        const list = this.sorted()
        if (list.length == 0) {
            const dots = "...".substr(0, (control.millis() >> 9) % 4)
            ui.center(t, "Searching" + dots, 36, ui.C_BLUE)
            ui.center(t, "Switch your robot on.", 56, ui.C_INK)
            ui.center(t, "It scrolls its name", 68, ui.C_INK)
            ui.center(t, "when it starts.", 80, ui.C_INK)
            if (this.msg && control.millis() < this.msgUntil) ui.center(t, this.msg, 96, 2)
        } else {
            for (let i = 0; i < list.length && i < 6; i++) {
                const y = 23 + i * 13
                const fr = list[i]
                const on = i == this.sel
                if (on) {
                    ui.panel(t, 4, y - 2, 152, 11, ui.C_BLUE, -1)
                    t.fillRect(4, y - 1, 2, 9, ui.C_ORANGE)
                }
                const c = on ? 1 : ui.C_INK
                t.print(fr.name, 12, y, c, image.font8)
                if (fr.serial == link.robot) t.print("*", 4, y, ui.C_ORANGE, image.font8)
                const bd = fr.board < 0 ? "" : models.boardName(fr.board)
                t.print(bd, 50, y, models.fitsBoard(fr.board) ? c : 2, image.font8)
                ui.bars(t, 138, y, fr.rssi)
            }
            if (this.msg && control.millis() < this.msgUntil) ui.center(t, this.msg, 100, 2)
            else t.print("closest robot is on top", 4, 102, ui.C_DARKBLUE, image.font5)
        }
        if (this.switchedAt) {
            ui.panel(t, 8, 34, 144, 46, 1, ui.C_ORANGE)
            ui.center(t, link.robotName + " has a", 39, ui.C_INK)
            ui.center(t, models.boardName(link.robotBoard) + " board.", 50, ui.C_INK)
            ui.center(t, "Robot type is now", 61, ui.C_INK)
            ui.center(t, models.name(), 70, ui.C_BLUE)
        }
        ui.footer(t, "A: pick robot   B: back")
    }
}

// =====================================================================
class SendScreen extends Screen {
    ed: EditorScreen
    phase: number      // 0 sending, 1 done, 2 failed
    t0: number
    constructor(ed: EditorScreen) {
        super()
        this.ed = ed
        this.phase = 0
        this.t0 = 0
    }
    enter() {
        if (!link.robot) {
            ui.go(new ConnectScreen(this.ed, new SendScreen(this.ed)))
            return
        }
        this.start()
    }
    start() {
        if (!models.fitsBoard(link.robotBoard)) {
            link.lastError = "Wrong robot type!"
            this.phase = 2
            mleds.show(mleds.CROSS)
            ui.error()
            return
        }
        this.phase = 0
        link.progress = 0
        mleds.show(mleds.UP)
        const img = this.ed.prog.serialize(true)
        control.runInParallel(() => {
            const ok = link.sendProgram(img)
            this.t0 = control.millis()
            if (ok) {
                this.phase = 1
                mleds.show(mleds.CHECK)
                ui.success()
            } else {
                this.phase = 2
                mleds.show(mleds.CROSS)
                ui.error()
            }
        })
    }
    homeOk(): boolean { return this.phase != 0 }
    update() {
        if (this.phase == 1 && control.millis() - this.t0 > 900) ui.go(new RunScreen(this.ed))
    }
    key(k: number) {
        if (this.phase != 2) return
        if (k == K_A) { ui.select(); this.start() }
        else if (k == K_B) ui.toStart()
        else if (k == K_DOWN) { ui.select(); ui.go(new ConnectScreen(this.ed, new SendScreen(this.ed))) }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Sending to " + link.robotName)
        const x = 10 + Math.idiv(link.progress * 120, 100)
        t.drawTransparentImage(icons.CAR, x, 40)
        ui.panel(t, 10, 58, 140, 10, ui.C_SOFT, ui.C_LINE)
        t.fillRect(12, 60, Math.idiv(link.progress * 136, 100), 6, ui.C_ORANGE)
        if (this.phase == 1) ui.center(t, "Done! The robot is running.", 80, 7)
        if (this.phase == 2) {
            ui.center(t, link.lastError, 76, 2)
            if (link.lastError == "Wrong robot type!") {
                ui.center(t, link.robotName + ": " + models.boardName(link.robotBoard) + " board", 88, ui.C_INK)
                ui.center(t, "Program: " + models.name(), 98, ui.C_INK)
            } else if (link.lastError == link.PAIR_AGAIN) {
                ui.center(t, "Robot wants its passcode.", 88, ui.C_INK)
                ui.center(t, "Press DOWN to pair.", 98, ui.C_INK)
            } else {
                ui.center(t, "Is the robot switched on", 88, ui.C_INK)
                ui.center(t, "and close by?", 98, ui.C_INK)
            }
            ui.footer(t, "A:retry B:back DOWN:robot")
        } else ui.footer(t, "Keep the robot close...")
    }
}

// =====================================================================
// Run screen: live sensor view + ARCADE:BIT buttons go to the program
class RunScreen extends Screen {
    back: Screen
    lastPing: number
    holdA: number
    holdB: number
    stopSent: boolean
    constructor(back: Screen) {
        super()
        this.back = back
        this.lastPing = -10000
        this.holdA = 0
        this.holdB = 0
        this.stopSent = false
    }
    enter() { mleds.show(mleds.PLAY) }
    update() {
        const now = control.millis()
        if (now - this.lastPing > 1500) {
            this.lastPing = now
            link.ping()
        }
        if (controller.A.isPressed()) {
            if (!this.holdA) this.holdA = now
            if (now - this.holdA > 1000 && !this.stopSent) {
                this.stopSent = true
                link.stop()
                ui.back()
            }
        } else { this.holdA = 0; this.stopSent = false }
        if (controller.B.isPressed()) {
            if (!this.holdB) this.holdB = now
            if (now - this.holdB > ui.HOLD_MS) {
                this.holdB = 0
                ui.toStart()
            }
        } else this.holdB = 0
    }
    key(k: number) {
        const map = [tid.F_R_UP, tid.F_R_DOWN, tid.F_R_LEFT, tid.F_R_RIGHT, tid.F_R_A, tid.F_R_B]
        if (k == K_A && link.stState != zproto.ST_RUNNING && link.connected()) {
            link.run()
            ui.select()
            return
        }
        link.remote(map[k])
        ui.click()
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        const on = link.connected()
        let st = link.needPair ? "pair again!" : "not connected"
        if (on) st = link.stState == zproto.ST_RUNNING ? "running page " + (link.stPage + 1)
            : link.stState == zproto.ST_DRIVING ? "driving" : "stopped (A: run)"
        ui.header(t, link.robotName + ": " + st)
        if (!on) t.fillRect(0, 16, 160, 1, 2)

        // sensors
        ui.panel(t, 4, 21, 94, 60, ui.C_SOFT, ui.C_LINE)
        t.print("distance", 8, 24, ui.C_DARKBLUE, image.font5)
        const d = link.stDist
        t.print(on ? (d >= 255 ? "far" : d + " cm") : "--", 8, 32, ui.C_INK, image.font8)
        const bw = on ? Math.max(0, 84 - Math.min(84, d)) : 0
        t.fillRect(8, 42, 84, 4, ui.C_LINE)
        t.fillRect(8, 42, bw, 4, d < 20 ? 2 : 7)
        t.print("line", 8, 51, ui.C_DARKBLUE, image.font5)
        for (let i = 0; i < 5; i++) {
            const l = link.stLine
            const hit = on && (l == 6 || l == i + 1)
            t.fillRect(8 + i * 12, 59, 10, 6, hit ? ui.C_INK : ui.C_LINE)
        }
        if (on && link.stLight != 255) t.print("light " + link.stLight, 8, 69, ui.C_DARKBLUE, image.font5)

        // controller
        const cx = 128, cy = 48
        const pad = [controller.up.isPressed(), controller.down.isPressed(), controller.left.isPressed(), controller.right.isPressed()]
        t.fillRect(cx - 24, cy - 4, 8, 8, pad[2] ? ui.C_ORANGE : ui.C_INK)
        t.fillRect(cx - 8, cy - 4, 8, 8, pad[3] ? ui.C_ORANGE : ui.C_INK)
        t.fillRect(cx - 16, cy - 12, 8, 8, pad[0] ? ui.C_ORANGE : ui.C_INK)
        t.fillRect(cx - 16, cy + 4, 8, 8, pad[1] ? ui.C_ORANGE : ui.C_INK)
        t.fillCircle(cx + 8, cy + 6, 5, controller.A.isPressed() ? ui.C_ORANGE : 2)
        t.fillCircle(cx + 20, cy - 4, 5, controller.B.isPressed() ? ui.C_ORANGE : 7)
        t.print("A", cx + 6, cy + 2, 1, image.font5)
        t.print("B", cx + 18, cy - 8, 1, image.font5)

        if (link.needPair && !on) {
            t.print("Robot wants its passcode:", 4, 86, 2, image.font8)
            t.print("Home > Pair, pick it again", 4, 96, ui.C_DARKBLUE, image.font8)
        } else {
            t.print("Buttons go to your program", 4, 86, ui.C_INK, image.font8)
            t.print("(ARCADE:BIT button tiles)", 4, 96, ui.C_DARKBLUE, image.font8)
        }
        if (this.holdA) t.fillRect(0, screen.height - 13, Math.min(160, Math.idiv((control.millis() - this.holdA) * 160, 1000)), 2, 2)
        ui.footer(t, "hold A: stop  hold B: exit")
    }
}

// =====================================================================
class DriveScreen extends Screen {
    back: Screen
    lights: boolean
    lastSend: number
    bDown: number
    l: number
    r: number
    grip: boolean
    constructor(back: Screen) {
        super()
        this.back = back
        this.grip = false
        this.lights = false
        this.lastSend = 0
        this.bDown = 0
        this.l = 0
        this.r = 0
    }
    enter() {
        if (!link.robot) {
            ui.go(new ConnectScreen(this.back, new DriveScreen(this.back)))
            return
        }
        mleds.show(mleds.CAR)
    }
    leave() {
        link.drive(0, 0, 0)
        link.drive(0, 0, 0)
    }
    key(k: number) {
        // claw / shooter robots: A opens and closes
        if (k == K_A && robots.hasGrip(models.current)) {
            this.grip = !this.grip
            ui.click()
        }
    }
    update() {
        const now = control.millis()
        const up = controller.up.isPressed(), dn = controller.down.isPressed()
        const lf = controller.left.isPressed(), rt = controller.right.isPressed()
        const S = 110, T = 75
        let l = 0, r = 0
        if (up || dn) {
            const s = up ? S : -S
            l = s; r = s
            if (lf) l = Math.idiv(s, 3)
            if (rt) r = Math.idiv(s, 3)
        } else if (lf) { l = -T; r = T }
        else if (rt) { l = T; r = -T }
        this.l = l
        this.r = r
        // B: short press = lights, hold = leave
        if (controller.B.isPressed()) {
            if (!this.bDown) this.bDown = now
            if (now - this.bDown > ui.HOLD_MS) {
                this.bDown = 0
                ui.toStart()
                return
            }
        } else if (this.bDown) {
            this.bDown = 0
            this.lights = !this.lights
            ui.click()
        }
        if (now - this.lastSend > 100) {
            this.lastSend = now
            let f = 0
            if (this.lights) f |= zproto.DF_LIGHTS
            if (robots.hasGrip(models.current)) { if (this.grip) f |= zproto.DF_GRIP }
            else if (controller.A.isPressed()) f |= zproto.DF_HORN
            link.drive(l, r, f)
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        const on = link.connected()
        ui.header(t, "Driving " + link.robotName + (on ? "" : link.needPair ? " (pair again)" : " (no signal)"))
        if (!on && link.needPair) t.print("Home > Pair: passcode", 4, 98, 2, image.font8)
        if (!on) t.fillRect(0, 16, 160, 1, 2)
        const cx = 56, cy = 64
        // arrows light up while pressed
        const hl = [controller.up.isPressed(), controller.down.isPressed(), controller.left.isPressed(), controller.right.isPressed()]
        const pos = [[cx - 8, cy - 30], [cx - 8, cy + 14], [cx - 30, cy - 8], [cx + 14, cy - 8]]
        const ids = [tid.F_R_UP, tid.F_R_DOWN, tid.F_R_LEFT, tid.F_R_RIGHT]
        for (let i = 0; i < 4; i++) {
            t.drawTransparentImage(icons.tile(ids[i], hl[i] ? tiles.K_TRASH : tiles.K_ACT), pos[i][0], pos[i][1])
        }
        t.drawTransparentImage(icons.CAR, cx - 8, cy - 7)
        t.print("lights " + (this.lights ? "ON" : "off"), 96, 34, this.lights ? ui.C_ORANGE : ui.C_INK, image.font8)
        let aLabel = "A: horn"
        if (models.current == robots.STRIKERBIT) aLabel = this.grip ? "A: open" : "A: shoot"
        else if (robots.hasGrip(models.current)) aLabel = this.grip ? "A: open" : "A: grab"
        t.print(aLabel, 96, 50, ui.C_INK, image.font8)
        if (on) t.print(link.stDist >= 255 ? "dist: far" : "dist: " + link.stDist + "cm", 96, 66, ui.C_DARKBLUE, image.font8)
        ui.footer(t, "B: lights   hold B: exit")
    }
}

// =====================================================================
// Save to laptop: the program goes over the USB cable to the
// RobotCode-Save page, which turns it into a robot .hex file.
//   ROBOTCODE:1:<program no>:<robot type>:<image hex>:<checksum>:<program name>
class SaveScreen extends Screen {
    back: Screen
    sel: number
    sending: boolean
    saved: boolean
    lastSend: number
    line: string
    heard: string
    counts: number[]
    constructor(back: Screen) {
        super()
        this.back = back
        this.sel = store.lastSlot()
        this.sending = false
        this.saved = false
        this.lastSend = 0
        this.line = ""
        this.heard = ""
        this.counts = []
        for (let i = 0; i < store.SLOTS; i++) this.counts.push(store.load(i).ruleCount())
    }
    enter() {
        mleds.show(mleds.UP)
        serial.setTxBufferSize(250)
        serial.setRxBufferSize(64)
    }
    start() {
        const prog = store.load(this.sel)
        const img = prog.serialize(true)
        let sum = 0
        for (let i = 0; i < img.length; i++) sum = (sum + img[i]) & 0xffff
        this.line = "ROBOTCODE:1:" + (this.sel + 1) + ":" + models.current + ":" + img.toHex() + ":" + sum + ":" + store.clean(store.name(this.sel)) + "\n"
        this.sending = true
        this.saved = false
        this.heard = ""
        this.lastSend = 0
    }
    update() {
        if (!this.sending) return
        // the laptop page answers ROBOTCODE-OK when the file is saved
        const got = serial.readString()
        if (got && got.length) {
            this.heard = (this.heard + got).substr(-40)
            if (this.heard.indexOf("ROBOTCODE-OK") >= 0) {
                this.sending = false
                this.saved = true
                mleds.show(mleds.CHECK)
                ui.success()
                return
            }
        }
        const now = control.millis()
        if (now - this.lastSend > 1000) {
            this.lastSend = now
            const s = this.line
            control.runInParallel(function () {
                // small pieces so the serial buffer never overflows
                for (let i = 0; i < s.length; i += 200) {
                    serial.writeString(s.substr(i, 200))
                    pause(25)
                }
            })
        }
    }
    key(k: number) {
        if (this.sending || this.saved) {
            if (k == K_B) {
                ui.back()
                this.sending = false
                this.saved = false
                mleds.show(mleds.UP)
            }
            return
        }
        this.sel = listKey(k, this.sel, store.SLOTS)
        if (k == K_B) ui.toStart()
        else if (k == K_A) {
            if (this.counts[this.sel] == 0) { ui.error(); return }
            ui.select()
            this.start()
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Save to laptop")
        if (this.saved) {
            ui.center(t, "Saved!", 34, 7)
            printLines(t, ["The robot file is in the", "laptop's Downloads folder.", "Drag it onto a robot's", "MICROBIT drive to give the", "robot this program."], 4, 50, 10, 5, ui.C_INK)
            ui.footer(t, "B: back")
            return
        }
        if (this.sending) {
            const dots = "...".substr(0, (control.millis() >> 9) % 4)
            ui.center(t, "Sending " + store.name(this.sel) + dots, 23, ui.C_BLUE)
            printLines(t, ["1. Connect the ARCADE:BIT", "   micro:bit to the laptop", "   with a USB cable.", "2. Open RobotCode-Save.html", "   in Chrome or Edge.", "3. Click Connect, pick the", "   micro:bit."], 4, 36, 10, 7, ui.C_INK)
            ui.footer(t, "B: stop")
            return
        }
        drawPrograms(t, this.sel, 24, 16, this.counts)
        printLines(t, ui.wrap("Makes a robot .hex file of this program on the laptop, for " + models.name() + ".", 25), 6, 74, 9, 3, ui.C_DARKBLUE)
        ui.footer(t, "A: save      B: back")
    }
}

// =====================================================================
// Help: a list of topics, each one a few pages long
const HELP_TOPICS = [
    "Getting started",
    "Choose robot type",
    "Pair your robot",
    "Write rules",
    "WHEN tiles",
    "DO tiles",
    "Pages and timing",
    "Basic and Advanced",
    "Send and run",
    "Drive mode",
    "Samples and programs",
    "Save to laptop",
    "Robot buttons",
    "Trouble?"
]
// "|" starts a new paragraph
const HELP_TEXT = [
    "ROBOT:CODE lets you program Cytron micro:bit robots with picture tiles, no laptop needed.|Your teacher flashes RobotCode-ROBOT.hex onto the robot's micro:bit once. It works in ZOOM:BIT, BEETLE:BIT, STRIKER:BIT, rero:micro and MOTION:BIT robots.|Then: 1. choose your robot type, 2. pair your robot, 3. write rules, 4. press GO.|Press B on any screen to go back to the title screen.",
    "Home > Type. Pick the robot you have: ZOOM:BIT, BEETLE:BIT, STRIKER:BIT, rero:micro or MOTION:BIT (any robot you build on a MOTION:BIT).|The tile picker then only shows tiles your robot can do. Tiles with a red cross are skipped.|When you pair a robot, the type changes by itself if it does not fit the robot's board.",
    "Home > Pair. Switch your robot on. It scrolls its name, for example zuvov.|Wait for the list, then pick your robot's name with A. The closest robot is on top.|The robot beeps and shows a passcode on its lights, one number at a time. Type the 4 numbers: up/down changes a number, A goes to the next. Your robot flashes and beeps.|The ARCADE:BIT remembers it. Press B on the robot to see its name again.",
    "Home > Code my robot > a program. RIGHT on a program gives it a name.|Each row is a rule: WHEN something happens (purple tiles), DO something (blue tiles).|D-pad moves. A on an empty square adds a tile. A on a tile changes it, or removes it with the bin. The number at the left opens: insert, delete, move, copy.|B saves your work and goes back to the title screen. In a tile list or menu, B closes it first.",
    "page starts: once when the page begins.|robot button A/B, logo, shake, loud sound: the robot's micro:bit.|obstacle: distance sensor, add 10/20/30cm or clear.|line: line sensor, add left/middle/right/lost/all.|light: dark or bright. timer: every 1/4s, 1s, 5s.|ARCADE:BIT button: from the Run screen. radio number: from another robot.|Empty WHEN = always.",
    "move: forward, backward, spin, curve. Add speed 1-5 and time (times add up).|stop motors. headlights (ZOOM:BIT). RGB lights: 1 or 2 colours.|claw (BEETLE:BIT) or shooter (STRIKER:BIT): open or close.|show picture: draw on the 5x5 LEDs. play sound: up to 3.|servo: S1-S4 (S1-S8 on MOTION:BIT) and an angle.|send radio number, switch page.",
    "A program has 5 pages. Page 1 runs first. The switch page tile jumps to another page.|The robot checks every rule 50 times a second, top to bottom.|Sensors like obstacle and line fire while true. Buttons, timers and page starts fire once.|If two rules move the motors, the lower rule wins. A move with a time finishes first.",
    "Home > Mode. Basic: tiles with set numbers, like speed 1-5, 1 second, 90 degrees. rero:micro runs speeds 1-5 slower, as it is small and quick.|Advanced adds 3 tiles where you type your own number: motor power 0-100%, a time from 0.1 to 25 seconds, and a servo angle 0-180.|Pick the 123 tile, then up/down changes the number by 1, left/right by 10. A: OK.",
    "Press GO in the top bar. The program goes to your paired robot by radio and starts.|The Run screen shows the robot's sensors. The ARCADE:BIT buttons go to your ARCADE:BIT button rules.|Hold A to stop the robot. Hold B to go back to the title screen. The stop button in the top bar stops it too.",
    "Home > Drive. Steer with the D-pad.|B: lights on/off (headlights or white RGB).|A: horn. BEETLE:BIT: grab / let go. STRIKER:BIT: shoot / open.|Hold B to go back to the title screen.",
    "You have 3 programs. Home > Code my robot picks one. Press RIGHT there to rename it.|Home > Samples shows ready-made programs for your robot type. Pick one, then choose which program to replace.|Programs are saved in the ARCADE:BIT, even when it is off.",
    "Home > Save to laptop. Pick a program.|Connect the ARCADE:BIT's micro:bit to the laptop with a USB cable. On the laptop open RobotCode-Save.html in Chrome or Edge and click Connect.|A .hex file goes to the laptop's Downloads folder. Drag it onto any robot's MICROBIT drive: the robot gets the runtime and your program.",
    "R on the robot: no program yet. Arrow: a program is ready.|A: run the program. A+B: stop. B: show the robot's name.|The robot keeps its last program when switched off.",
    "Robot not found: switch it on, stand close, check its battery.|Robot wants its passcode, or pairing gets no answer: pair again. Old robot software has no passcode: flash the new RobotCode-ROBOT.hex.|Wrong robot type: change Home > Type.|Robot drives backwards: swap that motor's wires.|Claw does not close: recalibrate the servo horn (guidebook).|Save to laptop does nothing: use Chrome or Edge and a data USB cable."
]

class HelpScreen extends Screen {
    back: Screen
    sel: number
    top: number
    topic: number      // -1 = topic list
    page: number
    lines: string[]
    constructor(back: Screen) {
        super()
        this.back = back
        this.sel = 0
        this.top = 0
        this.topic = -1
        this.page = 0
        this.lines = []
    }
    static PER_PAGE() { return Math.idiv(screen.height - 10 - 22, 10) }
    open(i: number) {
        this.topic = i
        this.page = 0
        this.lines = []
        const paras = HELP_TEXT[i].split("|")
        for (let p = 0; p < paras.length; p++) {
            const w = ui.wrap(paras[p], 26)
            for (let j = 0; j < w.length; j++) this.lines.push(w[j])
            if (p < paras.length - 1) this.lines.push("")
        }
    }
    pages(): number {
        return Math.max(1, Math.idiv(this.lines.length + HelpScreen.PER_PAGE() - 1, HelpScreen.PER_PAGE()))
    }
    key(k: number) {
        if (this.topic < 0) {
            this.sel = listKey(k, this.sel, HELP_TOPICS.length)
            const vis = 7
            if (this.sel < this.top) this.top = this.sel
            if (this.sel >= this.top + vis) this.top = this.sel - vis + 1
            if (k == K_A) { ui.select(); this.open(this.sel) }
            else if (k == K_B) ui.toStart()
            return
        }
        if (k == K_LEFT || k == K_UP) { if (this.page > 0) { this.page--; ui.click() } }
        else if (k == K_RIGHT || k == K_DOWN || k == K_A) {
            if (this.page < this.pages() - 1) { this.page++; ui.click() }
            else if (k == K_A) { ui.back(); this.topic = -1 }
        } else if (k == K_B) { ui.back(); this.topic = -1 }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        if (this.topic < 0) {
            ui.header(t, "Help: topics")
            const vis = 7
            for (let i = 0; i < vis && this.top + i < HELP_TOPICS.length; i++) {
                const n = this.top + i
                ui.listItem(t, (n + 1) + ". " + HELP_TOPICS[n], 4, 22 + i * 12, 152, n == this.sel)
            }
            if (this.top > 0) t.fillRect(154, 20, 3, 2, ui.C_ORANGE)
            if (this.top + vis < HELP_TOPICS.length) t.fillRect(154, 22 + vis * 12 - 4, 3, 2, ui.C_ORANGE)
            ui.footer(t, "A: read      B: back")
            return
        }
        const np = this.pages()
        ui.header(t, HELP_TOPICS[this.topic] + (np > 1 ? " " + (this.page + 1) + "/" + np : ""))
        const per = HelpScreen.PER_PAGE()
        for (let i = 0; i < per; i++) {
            const n = this.page * per + i
            if (n >= this.lines.length) break
            t.print(this.lines[n], 2, 22 + i * 10, ui.C_INK, image.font8)
        }
        ui.footer(t, np > 1 ? "< > pages   B: topics" : "B: topics")
    }
}
