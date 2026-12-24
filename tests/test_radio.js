// End-to-end radio protocol test: editor link.ts  <->  robot main.ts + engine.ts
// over a simulated radio that can drop or corrupt packets.
// Usage: node test_radio.js <ArcadeBit_RobotCode dir> <typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(require("path").resolve(process.argv[3]))

const nodeSlice = Buffer.prototype.slice
function mkBuf(n) {
    const b = Buffer.alloc(n)
    b.getNumber = function (f, o) {
        switch (f) { case 1: return this.readInt8(o); case 2: return this.readUInt8(o); case 5: return this.readInt32LE(o); case 6: return this.readUInt32LE(o) }
        throw new Error("fmt " + f)
    }
    b.setNumber = function (f, o, v) {
        switch (f) { case 1: this.writeInt8(v, o); return; case 2: this.writeUInt8(v & 255, o); return; case 5: this.writeInt32LE(v | 0, o); return; case 6: this.writeUInt32LE(v >>> 0, o); return }
        throw new Error("fmt " + f)
    }
    b.slice = function (s, len) {
        if (len === undefined) len = this.length - s
        const r = mkBuf(Math.max(0, Math.min(len, this.length - s)))
        nodeSlice.call(this, s, s + r.length).copy(r); return r
    }
    b.write = function (off, src) { src.copy(this, off) }
    return b
}
function cloneBuf(b) { const c = mkBuf(b.length); b.copy(c); return c }
Array.prototype.removeAt = function (i) { return this.splice(i, 1)[0] }
Array.prototype.insertAt = function (i, v) { this.splice(i, 0, v) }
Array.prototype.removeElement = function (v) { const i = this.indexOf(v); if (i >= 0) this.splice(i, 1); return i >= 0 }
Math.idiv = (a, b) => (a / b) | 0
Math.randomRange = (a, b) => a

let clock = 0
// ---------------- simulated radio ----------------
const bus = { nodes: [], loss: 0, corrupt: 0, sent: 0, dropped: 0, seed: 1 }
function rnd() { bus.seed = (bus.seed * 1103515245 + 12345) & 0x7fffffff; return bus.seed / 0x7fffffff }
function makeRadio(serial) {
    const node = { serial, handler: null, numHandler: null, last: null, group: -1 }
    bus.nodes.push(node)
    return {
        node,
        setGroup(g) { node.group = g }, setTransmitPower() { }, setTransmitSerialNumber() { },
        onReceivedBuffer(h) { node.handler = h }, onReceivedNumber(h) { node.numHandler = h },
        receivedPacket(p) { return p == 1 ? node.last.serial : p == 2 ? node.last.rssi : 0 },
        sendNumber(n) { },
        sendBuffer(buf) {
            bus.sent++
            const payload = cloneBuf(buf.slice(0, Math.min(buf.length, 19)))  // 19-byte limit
            for (const other of bus.nodes) {
                if (other === node || other.group != node.group || !other.handler) continue
                if (rnd() < bus.loss) { bus.dropped++; continue }
                const p = cloneBuf(payload)
                if (p[0] == 17 && rnd() < bus.corrupt) p[p.length - 1] ^= 0x5a   // damage a chunk byte
                const prev = other.last
                other.last = { serial, rssi: -48 }
                other.handler(p)
                other.last = prev || other.last
            }
        }
    }
}

function context(extra) {
    const ctx = Object.assign({
        console, Math, Buffer, String, JSON,
        NumberFormat: { Int8LE: 1, UInt8LE: 2, Int32LE: 5, UInt32LE: 6 },
        RadioPacketProperty: { SignalStrength: 2, Time: 0, SerialNumber: 1 },
        pause(ms) { clock += ms }
    }, extra)
    vm.createContext(ctx)
    return ctx
}
function load(ctx, rel, fixup) {
    let src = fs.readFileSync(path.join(root, rel), "utf8")
    if (fixup) src = fixup(src)
    vm.runInContext(ts.transpile(src, { target: ts.ScriptTarget.ES2017 }), ctx, { filename: rel })
}

// ---------------- the ARCADE:BIT side ----------------
const aRadio = makeRadio(1111)
const arcade = context({
    radio: aRadio,
    settings: { m: {}, exists(k) { return k in this.m }, readNumber(k) { return this.m[k] }, readString(k) { return this.m[k] }, writeNumber(k, v) { this.m[k] = v }, writeString(k, v) { this.m[k] = v } },
    control: { createBuffer: mkBuf, millis: () => clock, deviceSerialNumber: () => 1111 }
})
load(arcade, "shared/ids.ts"); load(arcade, "editor/models.ts"); load(arcade, "editor/tiles.ts"); load(arcade, "editor/program.ts"); load(arcade, "editor/link.ts")
vm.runInContext("this.FoundRobot = FoundRobot; this.Program = Program; this.ERule = ERule", arcade)

// ---------------- robot side(s) ----------------
// robot model -> driver board (same table as robots.boardOf in shared/ids.ts)
const BOARD_OF = [1, 1, 2, 3, 2]
// MakeCode hex`...` buffer literal
function hexTag(strs) { const h = strs.raw.join("").replace(/\s/g, ""); const b = mkBuf(h.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16); return b }
function makeRobot(serial, name, board, fixMain) {
    const r = makeRadio(serial)
    const hw = {
        distance: 33, headL: 0, headR: 0, l: 0, r: 0, detected: 0, model: 0, gripClosed: -1,
        detect() { this.detected = board }, setModel(m) { this.model = m },
        defaultModel() { return board == 2 ? 4 : board == 3 ? 3 : 0 },
        fits(m) { return this.detected == 0 || BOARD_OF[m] == this.detected },
        grip(c) { this.gripClosed = c ? 1 : 0 },
        init() { }, setMotors(l, rr) { this.l = l; this.r = rr }, brake() { this.setMotors(0, 0) },
        linePos() { return 3 }, headlights(a, b) { this.headL = a; this.headR = b }, rgb() { }, servo() { }, servosOff() { }
    }
    const noop = () => { }
    const robot = context({
        radio: r, hw,
        settings: { m: {}, exists(k) { return k in this.m }, readBuffer(k) { return this.m[k] }, writeBuffer(k, v) { this.m[k] = v },
            readNumber(k) { return this.m[k] }, writeNumber(k, v) { this.m[k] = v } },
        hex: hexTag,
        control: { createBuffer: mkBuf, millis: () => clock, deviceSerialNumber: () => serial, deviceName: () => name,
            runInParallel: f => f(), inBackground: noop, waitMicros: noop },
        pins: { createBuffer: mkBuf },
        basic: { pause(ms) { clock += ms }, showString: noop, showNumber: noop, clearScreen: noop },
        led: { plot: noop, unplot: noop },
        input: { onButtonPressed: noop, onLogoEvent: noop, onGesture: noop, onSound: noop, lightLevel: () => 100 },
        music: { setVolume: noop, playTone: noop },
        soundExpression: new Proxy({}, { get: () => ({ playUntilDone: noop }) }),
        Button: {}, TouchButtonEvent: {}, Gesture: {}, DetectedSound: {}
    })
    load(robot, "shared/ids.ts"); load(robot, "robot/engine.ts")
    load(robot, "robot/main.ts", s => (fixMain ? fixMain(s) : s) + "\nthis.__state = () => state; this.__ctl = () => controller; this.__code = () => pairCode; this.__trusted = () => trusted; this.__pairing = () => pairing();")
    return { ctx: robot, hw, radio: r }
}
const R1 = makeRobot(777, "zuvov", 1)     // REKA:BIT robot (ZOOM:BIT)
const R2 = makeRobot(888, "gatep", 2)     // MOTION:BIT robot (STRIKER:BIT)

let fails = 0
function check(c, m) { if (!c) { fails++; console.log("FAIL: " + m) } else console.log("ok   " + m) }
const link = arcade.link, zproto = arcade.zproto, tid = arcade.tid

link.init()
// 1. discovery
link.discover()
check(link.found.length == 2, "discover finds both robots (" + link.found.map(f => f.name).join(",") + ")")
const z = link.found.find(f => f.name == "zuvov")
check(z && z.serial == 777 && z.rssi == 48 && z.state == zproto.ST_IDLE, "HELLO carries name, serial, rssi, state")
check(z.board == 1 && link.found.find(f => f.name == "gatep").board == 2, "HELLO carries the driver board")
check(R2.hw.model == 4, "MOTION:BIT robot with no program starts as a MOTION:BIT robot")

// 1b. pairing with a passcode
link.pair(z)            // remembered from before, but the robot has never seen our passcode
check(!link.sendProgram(arcade.samples.make(0).serialize(true)) && link.lastError == link.PAIR_AGAIN && link.needPair,
    "robot refuses an ARCADE:BIT that has not typed its passcode: " + link.lastError)
check(!R1.ctx.engine.hasProgram(), "... and loads nothing")
link.drive(80, 80, 0)
check(R1.hw.l == 0, "... and does not drive for it")
check(arcade.link.sendPasscode(777, [1, 2, 3, 4]) == zproto.PR_EXPIRED, "a code before asking for one: expired")
check(link.askPasscode(777), "robot answers: passcode is on its LEDs")
check(R1.ctx.__pairing() && R1.ctx.__code().length == 4, "robot shows a 4-digit code (" + R1.ctx.__code().join("") + ")")
check(!R2.ctx.__pairing(), "the other robot shows nothing")
const code = R1.ctx.__code().slice()
const wrong = code.map(d => (d + 1) % 10)
check(link.sendPasscode(777, wrong) == zproto.PR_WRONG, "wrong code: try again")
check(link.askPasscode(777) && JSON.stringify(R1.ctx.__code()) == JSON.stringify(code), "asking again keeps the same code")
check(link.sendPasscode(888, code) == zproto.PR_EXPIRED, "the code is only for robot it was shown on")
check(link.sendPasscode(777, code) == zproto.PR_OK, "right code: paired")
check(!R1.ctx.__pairing() && R1.ctx.__trusted().indexOf(1111) >= 0, "robot trusts this ARCADE:BIT, stops showing the code")
check(R1.ctx.settings.m.trust && R1.ctx.settings.m.trust.length == 4, "robot keeps the trust list in flash")
check(link.sendPasscode(777, code) == zproto.PR_OK, "the same code again (our OK got lost) is still OK")
link.pair(z)
check(!link.needPair, "pair() clears the pair-again warning")
// too many wrong tries
check(link.askPasscode(888), "ask robot 2 for a code")
let res = -9
for (let i = 0; i < zproto.PAIR_TRIES; i++) res = link.sendPasscode(888, R2.ctx.__code().map(d => (d + 5) % 10))
check(res == zproto.PR_LOCKED && !R2.ctx.__pairing(), "5 wrong tries: locked, code gone")
check(link.sendPasscode(888, [0, 0, 0, 0]) == zproto.PR_EXPIRED, "after that the robot wants a new request")
// a code times out
check(link.askPasscode(888), "ask robot 2 again")
clock += zproto.PAIR_MS + 10
check(!R2.ctx.__pairing() && link.sendPasscode(888, R2.ctx.__code()) == zproto.PR_EXPIRED, "a code is good for 1 minute")
// lost packets while pairing
bus.loss = 0.4
check(link.askPasscode(888) && link.sendPasscode(888, R2.ctx.__code()) == zproto.PR_OK, "pairing works with 40% packet loss")
bus.loss = 0

// 2. send a sample program
let img = arcade.samples.make(3).serialize(true)
check(link.sendProgram(img), "send dance-party program (" + img.length + " bytes): " + link.lastError)
check(R1.ctx.engine.pages.length == 5 && R1.ctx.engine.pages[0].length == 5, "robot loaded 5 pages, page 1 has 5 rules")
check(R1.ctx.__state() == zproto.ST_RUNNING, "robot runs the program right away")
check(R1.ctx.settings.m.prog && R1.ctx.settings.m.prog.length == img.length, "robot saved the program to flash")
check(!R2.ctx.engine.hasProgram(), "the other robot ignored it")

// 2b. "my number" tiles over the radio (version 3 image)
{
    const V = tid.withValue
    const p = new arcade.Program()
    p.pages[0].push(new arcade.ERule([], [tid.A_FORWARD, V(tid.M_POWER, 40)], 0))
    const im = p.serialize(true)
    check(im[1] == tid.PROG_VERSION_NUM && link.sendProgram(im), "version 3 program arrives: " + link.lastError)
    R1.ctx.engine.tick()
    check(R1.hw.l == 102 && R1.hw.r == 102, "robot drives at power 40% (" + R1.hw.l + ")")
    // the biggest program with number tiles still fits the radio and the save-to-laptop slot
    const big = new arcade.Program()
    for (let pg = 0; pg < 5; pg++) for (let j = 0; j < 12; j++)
        big.pages[pg].push(new arcade.ERule([tid.S_TIMER, V(tid.M_TIME, 250), tid.M_T_5S],
            [tid.A_FORWARD, V(tid.M_POWER, 100), V(tid.M_TIME, 250), tid.M_T_1S, tid.M_T_1S], 0))
    const bim = big.serialize(true)
    const H = require(path.resolve(root, "tools/hexpatch.js"))
    check(bim.length <= H.CAPACITY, "biggest number program " + bim.length + " B fits the " + H.CAPACITY + " B slot")
    bus.loss = 0.3
    check(link.sendProgram(bim), "and goes over a lossy radio: " + link.lastError)
    bus.loss = 0
    check(R1.ctx.engine.pages[4][11].mods.length == 4 && R1.ctx.engine.durationOf(R1.ctx.engine.pages[4][11].mods) == 27000, "every number intact")
}

// 3. lossy radio, largest program
bus.loss = 0.3
const big = new arcade.Program()
for (let pg = 0; pg < 5; pg++) for (let j = 0; j < 12; j++)
    big.pages[pg].push(new arcade.ERule([tid.S_TIMER, tid.M_T_5S, tid.M_T_1S], [tid.A_FORWARD, tid.M_SPEED_5, tid.M_T_1S, tid.M_T_1S, tid.M_T_QUARTER], 0))
img = big.serialize(true)
const before = bus.sent
check(link.sendProgram(img), "send biggest program (" + img.length + " B) with 30% packet loss: " + link.lastError)
console.log("     packets sent " + (bus.sent - before) + ", dropped so far " + bus.dropped)
check(R1.ctx.engine.pages[4].length == 12 && R1.ctx.engine.pages[4][11].mods.length == 4, "robot got every rule intact")
bus.loss = 0

// 4. corrupted chunks are caught by the checksum
bus.corrupt = 1
check(!link.sendProgram(arcade.samples.make(0).serialize(true)) && link.lastError == "Program arrived damaged", "damaged transfer is rejected: " + link.lastError)
check(R1.ctx.engine.pages[4].length == 12, "robot kept its previous program")
bus.corrupt = 0

// 5. drive, remote, stop, run
link.drive(60, -40, zproto.DF_LIGHTS)
check(R1.hw.l == 120 && R1.hw.r == -80 && R1.hw.headL == 1, "drive sets wheels x2 and headlights")
check(R1.ctx.__state() == zproto.ST_DRIVING, "robot is in drive mode")
check(R2.hw.l == 0, "other robot did not move")
link.stop()
check(R1.ctx.__state() == zproto.ST_STOPPED, "stop")
link.run()
check(R1.ctx.__state() == zproto.ST_RUNNING, "run")
link.remote(tid.F_R_A)
check(R1.ctx.engine.evRemote == tid.F_R_A, "remote button reaches the program")

// 6. wrong robot type: a STRIKER:BIT program sent to a REKA:BIT robot
arcade.models.current = 2
const strikerImg = arcade.samples.make(6).serialize(true)
check(!link.sendProgram(strikerImg) && link.lastError == "Wrong robot type!", "robot refuses a program for another robot: " + link.lastError)
check(R1.ctx.engine.model == 0 && R1.ctx.engine.pages[4].length == 12, "robot kept its own program")
check(!arcade.models.fitsBoard(link.robotBoard), "editor can tell before sending")
// ... and to the STRIKER:BIT it works
link.pair(link.found.find(f => f.name == "gatep"))
check(link.sendProgram(strikerImg), "STRIKER:BIT program goes to the MOTION:BIT robot: " + link.lastError)
check(R2.hw.model == 2 && R2.ctx.engine.model == 2, "robot switched to STRIKER:BIT wiring")
link.drive(50, 50, zproto.DF_GRIP)
check(R2.hw.gripClosed == 1 && R2.hw.l == 100, "drive: A shoots on STRIKER:BIT")
link.drive(0, 0, 0)
check(R2.hw.gripClosed == 0, "drive: shooter opens again")
link.stop()
arcade.models.current = 0
link.pair(z)

// 7. a hex saved to the laptop carries a program: the robot starts with it
{
    const H = require(path.resolve(root, "tools/hexpatch.js"))
    arcade.models.current = 1
    const prog = Array.from(arcade.samples.make(5).serialize(true))
    // write the program into the EMBED literal exactly as the save page writes it into the hex
    const fix = src => src.replace(/(const EMBED = hex`52434f444550524739e3779b7f4a7c15)([0-9a-f]+)`/, (all, head, zeros) => {
        const sum = H.checksumOf(prog)
        const bytes = [prog.length & 255, prog.length >> 8, sum & 255, sum >> 8].concat(prog)
        let hx = bytes.map(b => (b < 16 ? "0" : "") + b.toString(16)).join("")
        return head + hx + zeros.slice(hx.length) + "`"
    })
    const R3 = makeRobot(999, "bebop", 1, fix)
    check(R3.ctx.engine.hasProgram() && R3.ctx.engine.model == 1 && R3.ctx.engine.pages[2].length == 4, "robot flashed with a saved hex starts with that program")
    check(R3.ctx.settings.m.prog && R3.ctx.settings.m.prog.length == prog.length, "built-in program copied to flash")
    check(R3.ctx.__state() == zproto.ST_STOPPED, "ready: press A to run")
    arcade.models.current = 0
}

// 8. robot out of range
bus.loss = 1
const t0 = clock
check(!link.sendProgram(img) && link.lastError == "Robot is not answering", "no robot -> clear error after " + (clock - t0) + " ms")
bus.loss = 0

console.log(fails == 0 ? "ALL RADIO TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
