// Logic test for ZoomCode: editor grammar + serializer  <->  robot parser + rule engine.
// Usage: node test_logic.js <ArcadeBit_RobotCode dir> <path to typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(require("path").resolve(process.argv[3]))

// ---------- MakeCode-ish shims ----------
const NumberFormat = { Int8LE: 1, UInt8LE: 2, Int16LE: 3, UInt16LE: 4, Int32LE: 5, UInt32LE: 6 }
const nodeSlice = Buffer.prototype.slice
function mkBuf(n) {
    const b = Buffer.alloc(n)
    b.getNumber = function (f, o) {
        switch (f) {
            case 1: return this.readInt8(o); case 2: return this.readUInt8(o)
            case 5: return this.readInt32LE(o); case 6: return this.readUInt32LE(o)
        } throw new Error("fmt " + f)
    }
    b.setNumber = function (f, o, v) {
        switch (f) {
            case 1: this.writeInt8(v, o); return; case 2: this.writeUInt8(v & 255, o); return
            case 5: this.writeInt32LE(v | 0, o); return; case 6: this.writeUInt32LE(v >>> 0, o); return
        } throw new Error("fmt " + f)
    }
    b.slice = function (start, len) {
        if (len === undefined) len = this.length - start
        const r = mkBuf(Math.max(0, Math.min(len, this.length - start)))
        nodeSlice.call(this, start, start + r.length).copy(r)
        return r
    }
    b.write = function (off, src) { src.copy(this, off) }
    return b
}
Array.prototype.removeAt = function (i) { return this.splice(i, 1)[0] }
Array.prototype.insertAt = function (i, v) { this.splice(i, 0, v) }
Array.prototype.removeElement = function (v) { const i = this.indexOf(v); if (i >= 0) this.splice(i, 1); return i >= 0 }
Math.idiv = (a, b) => (a / b) | 0

let now = 0
const parallel = []
const motorLog = []
const sandbox = {
    console, Math, Buffer, String, NumberFormat,
    control: {
        createBuffer: mkBuf, millis: () => now, runInParallel: f => parallel.push(f),
        deviceSerialNumber: () => 1234
    },
    pins: { createBuffer: mkBuf },
    settings: {
        _m: {}, exists(k) { return k in this._m }, readBuffer(k) { return this._m[k] }, writeBuffer(k, v) { this._m[k] = v },
        readNumber(k) { return this._m[k] }, writeNumber(k, v) { this._m[k] = v },
        readString(k) { return this._m[k] }, writeString(k, v) { this._m[k] = v }, remove(k) { delete this._m[k] }
    },
    basic: { pause() { } },
    input: { lightLevel: () => 100 },
    led: { plot() { }, unplot() { } },
    radio: { sendNumber() { } },
    music: { playTone() { } },
    soundExpression: new Proxy({}, { get: () => ({ playUntilDone() { } }) }),
    hw: {
        distance: 255, line: 3, headL: 0, headR: 0, l: 0, r: 0, rgbL: 0, rgbR: 0, servoLog: [],
        setMotors(l, r) { this.l = l; this.r = r; motorLog.push([l, r]) },
        brake() { this.setMotors(0, 0) }, linePos() { return this.line },
        headlights(l, r) { this.headL = l; this.headR = r }, rgb(l, r) { this.rgbL = l; this.rgbR = r },
        servo(c, a) { this.servoLog.push([c, a]) }, servosOff() { },
        gripClosed: -1, grip(c) { this.gripClosed = c ? 1 : 0 }
    }
}
vm.createContext(sandbox)
function load(rel, extra) {
    let src = fs.readFileSync(path.join(root, rel), "utf8")
    if (extra) src = extra(src)
    const js = ts.transpile(src, { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.None })
    vm.runInContext(js, sandbox, { filename: rel })
}
load("shared/ids.ts")
load("editor/models.ts")
load("editor/tiles.ts")
load("editor/program.ts")
// robot engine: Rule class is also defined, rename editor-side nothing conflicts (ERule vs Rule)
load("robot/engine.ts")
// expose classes declared with `class X` (not on the global object in vm)
vm.runInContext("this.Program = Program; this.ERule = ERule; this.Rule = Rule", sandbox)
const { tid, tiles, samples, engine, Program, ERule, models, robots } = sandbox

let fails = 0, checks = 0
function check(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL: " + msg) } }

// ---------- 1. samples: editor -> robot, for every robot type ----------
for (let model = 0; model < robots.COUNT; model++) {
models.current = model
const list = samples.list()
check(list.length >= 3, models.name() + " has samples: " + list.length)
for (const i of list) {
    const p = samples.make(i)
    const robotImg = p.serialize(true)
    check(robotImg[1] == 2 && robotImg[2] == model, "image carries the robot model")
    check(engine.load(robotImg), "robot parses sample " + i)
    check(engine.model == model, "robot reads model " + model)
    p.pages.forEach(pg => pg.forEach(r => r.when.concat(r.doo).forEach(t =>
        check(models.tileOk(t), `${models.name()} sample ${samples.NAMES[i]} uses tile ${tiles.name(t)} it lacks`))))
    for (let pg = 0; pg < tid.NUM_PAGES; pg++) {
        const er = p.pages[pg].filter(r => r.doo.length > 0)
        const rr = engine.pages[pg]
        check(er.length == rr.length, `sample ${i} page ${pg} rule count ${er.length} vs ${rr.length}`)
        er.forEach((r, j) => {
            const x = rr[j]
            check((r.when[0] || tid.S_ALWAYS) == x.sensor, `s${i} p${pg} r${j} sensor`)
            check(JSON.stringify(r.when.slice(1)) == JSON.stringify(x.filters), `s${i} p${pg} r${j} filters`)
            check(r.doo[0] == x.act, `s${i} p${pg} r${j} act`)
            check(JSON.stringify(r.doo.slice(1)) == JSON.stringify(x.mods), `s${i} p${pg} r${j} mods`)
            if (r.doo[0] == tid.A_SHOW) check((r.leds >>> 0) == (x.leds >>> 0), `s${i} leds ${r.leds} vs ${x.leds}`)
        })
    }
    // editor storage round trip
    const back = Program.parse(p.serialize(false))
    check(JSON.stringify(back.pages) == JSON.stringify(p.pages), "storage round trip sample " + i)
    // every sample tile must be legal per the grammar
    p.pages.forEach(pg => pg.forEach(r => {
        [[r.when, true], [r.doo, false]].forEach(([list, isWhen]) => {
            for (let s = 0; s < list.length; s++) {
                const ch = tiles.choices(list, s, isWhen)
                check(ch.indexOf(list[s]) >= 0, `sample ${i}: tile ${list[s]} (${tiles.name(list[s])}) not allowed at slot ${s}`)
            }
        })
    }))
}
}
models.current = robots.ZOOMBIT

function runTicksEarly(n) { for (let i = 0; i < n; i++) { engine.tick(); now += 20 } }
// ---------- 1b. tiles offered per robot ----------
{
    const heads = m => { models.current = m; return tiles.choices([], 0, false).concat(tiles.choices([], 0, true)) }
    check(heads(robots.ZOOMBIT).indexOf(tid.A_HEADLIGHT) >= 0 && heads(robots.ZOOMBIT).indexOf(tid.A_GRIP) < 0, "ZOOM:BIT: headlights, no claw")
    check(heads(robots.BEETLEBIT).indexOf(tid.A_GRIP) >= 0 && heads(robots.BEETLEBIT).indexOf(tid.A_HEADLIGHT) < 0, "BEETLE:BIT: claw, no headlights")
    const st = heads(robots.STRIKERBIT)
    check(st.indexOf(tid.S_LINE) < 0 && st.indexOf(tid.S_OBSTACLE) < 0 && st.indexOf(tid.A_GRIP) >= 0, "STRIKER:BIT: shooter, no line/sonar")
    const rr = heads(robots.REROMICRO)
    check(rr.indexOf(tid.A_SERVO) < 0 && rr.indexOf(tid.S_LINE) >= 0 && rr.indexOf(tid.S_OBSTACLE) >= 0, "rero:micro: line+sonar, no servo")
    const mb = heads(robots.MOTIONBIT)
    check(mb.indexOf(tid.A_SERVO) >= 0 && mb.indexOf(tid.A_GRIP) < 0 && mb.indexOf(tid.A_HEADLIGHT) < 0, "MOTION:BIT: servo, no claw/headlights")
    const servoChoices = m => { models.current = m; return tiles.choices([tid.A_SERVO], 1, false).filter(x => tid.servoNum(x)).length }
    check(servoChoices(robots.MOTIONBIT) == 8 && servoChoices(robots.STRIKERBIT) == 8, "MOTION:BIT robots offer servos S1-S8")
    check(servoChoices(robots.ZOOMBIT) == 4 && servoChoices(robots.BEETLEBIT) == 4, "REKA:BIT robots offer S1-S4")
    models.current = robots.MOTIONBIT
    engine.load(new Program().serialize(true))
    {
        const p8 = new Program(); p8.pages[0].push(new ERule([tid.S_START], [tid.A_SERVO, tid.M_S8, tid.M_ANG_0 + 2], 0))
        engine.load(p8.serialize(true)); sandbox.hw.servoLog.length = 0; engine.start(); runTicksEarly(1)
        check(JSON.stringify(sandbox.hw.servoLog) == "[[8,90]]", "servo S8 90 deg reaches the robot: " + JSON.stringify(sandbox.hw.servoLog))
        engine.stop()
    }
    models.current = robots.BEETLEBIT
    const gm = tiles.choices([tid.A_GRIP], 1, false)
    check(gm.indexOf(tid.M_OPEN) >= 0 && gm.indexOf(tid.M_CLOSE) >= 0 && gm.length == 2, "claw takes open/close")
    // a ZOOM:BIT program switched to STRIKER:BIT: unsupported rules are not sent
    models.current = robots.ZOOMBIT
    const p = samples.make(1)      // line follower
    models.current = robots.STRIKERBIT
    check(engine.load(p.serialize(true)) && engine.pages[0].length == 0, "line rules skipped for STRIKER:BIT")
    models.current = robots.ZOOMBIT
}

// ---------- 1c. programs saved by the first version (no robot model) ----------
{
    const v2 = samples.make(0).serialize(true)
    const v1 = Buffer.concat([Buffer.from([tid.PROG_MAGIC, 1]), v2.subarray(3)])
    const b = sandbox.control.createBuffer(v1.length); v1.copy(b)
    check(engine.modelOf(b) == robots.ZOOMBIT && engine.load(b), "robot reads version-1 program as ZOOM:BIT")
    check(engine.pages[0].length == 5, "version-1 rules: " + engine.pages[0].length)
    check(Program.parse(b).ruleCount() == 5, "editor reads version-1 slot")
    const bad = sandbox.control.createBuffer(v2.length); v2.copy(bad); bad[2] = 9
    check(engine.modelOf(bad) == -1 && !engine.load(bad), "unknown robot model rejected")
}

// ---------- 2. names exist for every tile ----------
const allTiles = new Set()
tiles.SENSORS.concat(tiles.ACTUATORS).forEach(h => {
    allTiles.add(h)
    const isWhen = tiles.SENSORS.indexOf(h) >= 0
    tiles.choices([h], 1, isWhen).forEach(t => allTiles.add(t))
})
allTiles.forEach(t => check(tiles.name(t) != "?", "name for tile " + t))

// ---------- 3. random programs built only through the grammar ----------
let seed = 7
function rnd(n) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
let maxLen = 0
for (let iter = 0; iter < 500; iter++) {
    models.current = iter % robots.COUNT
    const p = new Program()
    for (let pg = 0; pg < tid.NUM_PAGES; pg++) {
        const nr = iter % 50 == 0 ? tid.MAX_RULES : rnd(tid.MAX_RULES + 1)
        for (let j = 0; j < nr; j++) {
            const r = new ERule([], [], rnd(1 << 25))
            for (const [list, isWhen, max] of [[r.when, true, tid.MAX_WHEN], [r.doo, false, tid.MAX_DO]]) {
                const want = iter % 50 == 0 ? 9 : rnd(max + 1)
                for (let k = 0; k < want && tiles.canAppend(list, isWhen); k++) {
                    const ch = tiles.choices(list, list.length, isWhen).filter(x => x != tiles.TRASH)
                    if (!ch.length) break
                    list.push(ch[rnd(ch.length)])
                    if (!isWhen && list[0] == tid.A_SHOW) break
                }
                check(list.length <= max, "list too long " + list.length)
            }
            p.pages[pg].push(r)
        }
    }
    const img = p.serialize(true)
    maxLen = Math.max(maxLen, img.length)
    check(engine.load(img), "random program " + iter + " parses on robot")
    const back = Program.parse(p.serialize(false))
    const strip = q => JSON.stringify(q.pages.map(pg => pg.filter(r => !r.isEmpty()).map(r => [r.when, r.doo, r.doo[0] == tid.A_SHOW ? r.leds : 0])))
    check(strip(back) == strip(p), "random storage round trip " + iter)
    p.pages.forEach(pg => pg.forEach(r => r.when.concat(r.doo).forEach(t => check(models.tileOk(t), "grammar offered a missing part " + t))))
}
models.current = robots.ZOOMBIT
check(maxLen <= 254 * 12, "biggest program fits the chunk counter: " + maxLen)
console.log("largest program image: " + maxLen + " bytes (" + Math.ceil(maxLen / 12) + " radio chunks)")

// ---------- 4. cleanup after changing the head tile ----------
{
    const l = [tid.A_FORWARD, tid.M_SPEED_1 + 4, tid.M_T_1S]
    l[0] = tid.A_RGB; tiles.cleanup(l)
    check(l.length == 1, "cleanup drops speed/time from RGB: " + l)
    const m = [tid.A_FORWARD, tid.M_SPEED_1, tid.M_T_1S]
    m[0] = tid.A_BACKWARD; tiles.cleanup(m)
    check(m.length == 3, "cleanup keeps speed/time for backward")
    check(!tiles.canAppend([tid.A_SHOW], false), "show takes no modifiers")
    check(tiles.choices([tid.A_SOUND, 81, 82, 83], 4, false).length == 0, "sound max 3")
    const sp = tiles.choices([tid.A_FORWARD, tid.M_SPEED_1], 2, false)
    check(sp.indexOf(tid.M_SPEED_1 + 1) < 0 && sp.indexOf(tid.M_T_1S) >= 0, "only one speed, time still allowed")
    const re = tiles.choices([tid.A_FORWARD, tid.M_SPEED_1], 1, false)
    check(re.indexOf(tid.M_SPEED_1 + 3) >= 0, "replacing the speed tile offers other speeds")
}

// ---------- 5. rule engine behaviour ----------
function runTicks(n) { for (let i = 0; i < n; i++) { engine.tick(); now += 20 } }
function flushParallel() { while (parallel.length) parallel.shift()() }
const hw = sandbox.hw
{
    // obstacle dodger
    engine.load(samples.make(0).serialize(true)); hw.distance = 255
    engine.start(); runTicks(2)
    check(hw.l == 150 && hw.r == 150, "dodger drives forward at speed 3: " + hw.l + "," + hw.r)
    check(hw.rgbL == 0x00ff00, "path clear -> green")
    hw.distance = 12; runTicks(1)
    check(hw.l == 150 && hw.r == -150, "obstacle -> spin right: " + hw.l + "," + hw.r)
    check(hw.rgbL == 0xff0000, "obstacle -> red")
    hw.distance = 255; runTicks(3)
    check(hw.l == 150 && hw.r == -150, "timed spin keeps the motors (locked)")
    flushParallel()      // the 0.5 s spin ends -> brake
    runTicks(1)
    check(hw.l == 150 && hw.r == 150, "after the spin, forward again")
    engine.stop()
}
{
    // rero:micro: speed tiles drive at about half power; "my power" is not changed
    models.current = robots.REROMICRO
    engine.load(samples.make(0).serialize(true)); hw.distance = 255
    engine.start(); runTicks(2)
    check(hw.l == 80 && hw.r == 80, "rero:micro dodger: speed 3 -> 80: " + hw.l + "," + hw.r)
    engine.stop(); parallel.length = 0
    const sp = n => { const p = new Program(); p.pages[0].push(new ERule([], [tid.A_FORWARD, tid.M_SPEED_1 + n - 1], 0)); return p }
    const want = [50, 65, 80, 100, 125]
    for (let n = 1; n <= 5; n++) {
        engine.load(sp(n).serialize(true)); engine.start(); runTicks(1)
        check(hw.l == want[n - 1] && hw.r == want[n - 1], "rero:micro speed " + n + " -> " + want[n - 1] + ": " + hw.l)
        engine.stop(); parallel.length = 0
    }
    const pw = new Program(); pw.pages[0].push(new ERule([], [tid.A_FORWARD, tid.withValue(tid.M_POWER, 100)], 0))
    engine.load(pw.serialize(true)); engine.start(); runTicks(1)
    check(hw.l == 255, "rero:micro my power 100% is still full power: " + hw.l)
    engine.stop(); parallel.length = 0
    models.current = robots.ZOOMBIT
    engine.load(sp(5).serialize(true)); engine.start(); runTicks(1)
    check(hw.l == 255, "other robots keep speed 5 = 255: " + hw.l)
    engine.stop(); parallel.length = 0
}
{
    // line follower
    engine.load(samples.make(1).serialize(true)); engine.start()
    hw.line = 3; runTicks(2)
    check(hw.l == 110 && hw.r == 110 && hw.headL == 1, "line centre -> forward speed 2, lights on")
    hw.line = 1; runTicks(1)
    check(hw.l < hw.r && hw.l > 0, "line left -> curve left " + hw.l + "," + hw.r)
    hw.line = 5; runTicks(1)
    check(hw.l > hw.r && hw.r > 0, "line right -> curve right")
    hw.line = 0; runTicks(1)
    check(hw.l == 0 && hw.r == 0, "line lost -> stop")
    engine.stop()
}
{
    // remote control + events fire once
    engine.load(samples.make(2).serialize(true)); engine.start(); runTicks(1)
    engine.evRemote = tid.F_R_B; runTicks(1)
    check(hw.headL == 1, "remote B toggles lights on")
    runTicks(3)
    check(hw.headL == 1, "event fires only once")
    engine.evRemote = tid.F_R_B; runTicks(1)
    check(hw.headL == 0, "remote B toggles lights off")
    engine.evRemote = tid.F_R_UP; runTicks(1)
    check(hw.l == 150 && hw.r == 150, "remote up -> forward")
    flushParallel(); runTicks(1)
    check(hw.l == 0 && hw.r == 0, "after 1 s -> brake")
    engine.stop()
}
{
    // dance party: timer switches pages
    engine.load(samples.make(3).serialize(true)); engine.start(); runTicks(1)
    check(engine.page == 0 && hw.rgbL == 0xff0000 && hw.rgbR == 0x0000ff, "page 1 colours red/blue")
    parallel.length = 0
    runTicks(52)
    check(engine.page == 1, "timer 1 s -> page 2 (page " + engine.page + ")")
    runTicks(1)
    check(hw.rgbL == 0x0000ff && hw.rgbR == 0xff0000, "page 2 colours blue/red")
    check(hw.l == 150 && hw.r == -150, "page 2 spins right")
    engine.stop()
    parallel.length = 0
}

 {
    // BEETLE:BIT claw grabber
    models.current = robots.BEETLEBIT
    engine.load(samples.make(5).serialize(true)); hw.distance = 255; engine.start(); runTicks(2)
    check(hw.gripClosed == 0 && hw.l == 110, "claw opens, drives forward")
    hw.distance = 8; runTicks(2)
    check(engine.page == 1 && hw.gripClosed == 1 && hw.l == 0, "object close -> stop and grab")
    runTicks(52)
    check(engine.page == 2, "after 1 s -> page 3")
    flushParallel(); runTicks(1); parallel.length = 0
    engine.evA = true; runTicks(2)
    check(engine.page == 3 && hw.gripClosed == 0 && hw.l < 0, "button A lets go and backs away")
    hw.distance = 255; runTicks(66); flushParallel()
    check(engine.page == 4, "then turns (page " + (engine.page + 1) + ")")
    runTicks(52); flushParallel(); runTicks(2)
    check(engine.page == 0 && hw.l == 110, "and looks for the next object")
    engine.stop(); parallel.length = 0
    // STRIKER:BIT remote: A shoots, B opens
    models.current = robots.STRIKERBIT
    engine.load(samples.make(6).serialize(true)); engine.start(); runTicks(1)
    check(hw.gripClosed == 0 && hw.rgbL == 0x0000ff, "shooter open, team colour blue")
    engine.evRemote = tid.F_R_A; runTicks(1)
    check(hw.gripClosed == 1, "remote A shoots")
    engine.evRemote = tid.F_R_B; runTicks(1)
    check(hw.gripClosed == 0, "remote B opens")
    engine.stop(); parallel.length = 0
    models.current = robots.ZOOMBIT
}

// ---------- 6. Advanced mode: "my number" tiles ----------
{
    models.current = robots.ZOOMBIT
    const V = tid.withValue
    models.advanced = false
    check(tiles.choices([tid.A_FORWARD], 1, false).indexOf(tid.M_POWER) < 0, "Basic mode: no my-power tile")
    check(tiles.choices([tid.S_TIMER], 1, true).indexOf(tid.M_TIME) < 0, "Basic mode: no my-time tile")
    models.advanced = true
    const mv = tiles.choices([tid.A_FORWARD], 1, false)
    check(mv.indexOf(tid.M_POWER) >= 0 && mv.indexOf(tid.M_TIME) >= 0 && mv.indexOf(tid.M_ANGLE) < 0, "Advanced: move offers my power and my time")
    const afterPow = tiles.choices([tid.A_FORWARD, V(tid.M_POWER, 50)], 2, false)
    check(afterPow.indexOf(tid.M_SPEED_1) < 0 && afterPow.indexOf(tid.M_POWER) < 0, "power replaces speed 1-5 (one per rule)")
    const afterT = tiles.choices([tid.A_FORWARD, V(tid.M_TIME, 15)], 2, false)
    check(afterT.indexOf(tid.M_TIME) < 0 && afterT.indexOf(tid.M_T_1S) >= 0, "one my-time per rule, preset times still add")
    check(tiles.choices([tid.S_TIMER], 1, true).indexOf(tid.M_TIME) >= 0, "timer offers my time")
    const sv = tiles.choices([tid.A_SERVO, tid.M_S1], 2, false)
    check(sv.indexOf(tid.M_ANGLE) >= 0, "servo offers my angle")
    check(tiles.choices([tid.A_SERVO, tid.M_S1, V(tid.M_ANGLE, 0)], 3, false).indexOf(tid.M_ANG_0) < 0, "my angle replaces the angle presets")
    check(tiles.choices([tid.A_SERVO, tid.M_S1, V(tid.M_ANGLE, 30)], 2, false).indexOf(tid.M_ANGLE) >= 0, "changing a my-angle tile offers it again")
    check(tiles.name(V(tid.M_TIME, 15)) == "1.5 seconds" && tiles.name(V(tid.M_TIME, 20)) == "2 seconds", "time names: " + tiles.name(V(tid.M_TIME, 15)))
    check(tiles.name(V(tid.M_POWER, 45)) == "power 45%" && tiles.name(V(tid.M_ANGLE, 0)) == "0 degrees", "power / angle names")
    check(models.tileOk(V(tid.M_ANGLE, 120)) && !(() => { models.current = robots.REROMICRO; const r = models.tileOk(tid.A_SERVO); models.current = robots.ZOOMBIT; return r })(), "tileOk looks at the tile, not its number")

    const p = new Program()
    p.pages[0].push(new ERule([], [tid.A_FORWARD, V(tid.M_POWER, 50), V(tid.M_TIME, 15), tid.M_T_1S], 0))
    p.pages[0].push(new ERule([tid.S_TIMER, V(tid.M_TIME, 5)], [tid.A_SERVO, tid.M_S1 + 1, V(tid.M_ANGLE, 0)], 0))
    p.pages[1].push(new ERule([tid.S_BTN_A], [tid.A_SERVO, tid.M_S1, V(tid.M_ANGLE, 180)], 0))
    p.pages[1].push(new ERule([], [tid.A_SHOW], 0x1ffffff))
    const img = p.serialize(true)
    check(img[1] == tid.PROG_VERSION_NUM, "a program with my-number tiles is version 3")
    const back = Program.parse(p.serialize(false))
    check(JSON.stringify(back.pages) == JSON.stringify(p.pages), "storage round trip with numbers")
    check(engine.load(img), "robot parses version 3")
    const r0 = engine.pages[0][0], r1 = engine.pages[0][1]
    check(JSON.stringify(r0.mods) == JSON.stringify([V(tid.M_POWER, 50), V(tid.M_TIME, 15), tid.M_T_1S]), "robot keeps the numbers: " + r0.mods)
    check(JSON.stringify(r1.filters) == JSON.stringify([V(tid.M_TIME, 5)]), "timer number arrives")
    check(engine.pages[1][1].leds == 0x1ffffff, "picture after number tiles is intact")
    check(engine.durationOf(r0.mods) == 2500, "my time 1.5 s + 1 s = 2.5 s")
    hw.servoLog.length = 0
    engine.start(); runTicks(1); flushParallel()
    check(hw.l == 127 || motorLog.some(m => m[0] == 127 && m[1] == 127), "power 50% -> motor 127")
    now += 520; runTicks(1)
    check(hw.servoLog.some(s => s[0] == 2 && s[1] == 0), "timer every 0.5 s -> servo S2 to 0 degrees: " + JSON.stringify(hw.servoLog))
    engine.switchPage(1); engine.evA = true; runTicks(2)
    check(hw.servoLog.some(s => s[0] == 1 && s[1] == 180), "my angle 180")
    engine.stop(); parallel.length = 0
    // damaged v3 image: value byte missing
    const cut = img.slice(0, 9)
    check(!engine.load(cut), "cut-off version 3 image is refused")
    models.advanced = false
}

// ---------- 7. program names ----------
{
    const store = sandbox.store
    check(store.name(0) == "Program 1", "default name")
    store.setName(0, "  My:Robot!! car that is long  ")
    check(store.name(0) == "MyRobot car that i", "name cleaned and cut to 18: '" + store.name(0) + "'")
    store.setName(0, "")
    check(store.name(0) == "Program 1", "empty name -> default again")
    store.setName(2, "Dance party")
    check(store.name(2) == "Dance party" && store.name(1) == "Program 2", "names are per program")
}

console.log(checks + " checks, " + (checks - fails) + " passed, " + fails + " failed")
console.log(fails == 0 ? "ALL TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
