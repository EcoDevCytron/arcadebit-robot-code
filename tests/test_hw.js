// Hardware-layer test: runs the real robot/hw.ts against a fake I2C bus and fake pins,
// once per driver board, and checks the exact bytes / pin values the robot would send.
// Usage: node test_hw.js <ArcadeBit_RobotCode dir> <path to typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(path.resolve(process.argv[3]))

Math.idiv = (a, b) => (a / b) | 0
let fails = 0
function check(c, m) { if (!c) { fails++; console.log("FAIL: " + m) } else console.log("ok   " + m) }

function mkBuf(n) {
    const b = Buffer.alloc(n)
    b.getNumber = function (f, o) { return f == 6 ? this.readUInt32LE(o) : this.readUInt8(o) }
    b.setNumber = function (f, o, v) { this.writeUInt8(v & 255, o) }
    return b
}

// pins enum stand-ins: names are enough for the checks
const P = {}
for (let i = 0; i <= 20; i++) P["P" + i] = "P" + i

function makeRobot(devices, irDecay) {
    const log = { i2c: [], dig: [], ana: [], period: [], ws: [], pulse: [] }
    let micros = 0
    const ctx = {
        console, Math, Buffer, String,
        DigitalPin: P, AnalogPin: P, AnalogReadWritePin: P,
        PinPullMode: { PullNone: 0 }, PulseValue: { High: 1 },
        NumberFormat: { UInt8BE: 10, UInt32BE: 11, UInt32LE: 6 },
        control: { inBackground() { }, waitMicros(us) { micros += us } },
        basic: { pause() { } },
        input: { runningTimeMicros() { micros += 10; return micros } },
        light: { sendWS2812Buffer(buf, pin) { log.ws.push([pin, Array.from(buf)]) } },
        pins: {
            createBuffer: mkBuf,
            i2cWriteBuffer(addr, buf) {
                if (devices.indexOf(addr) < 0) return -1010           // NACK
                log.i2c.push([addr, Array.from(buf)])
                return 0
            },
            i2cWriteNumber(addr, v) { if (devices.indexOf(addr) >= 0) log.i2c.push([addr, [v]]) },
            i2cReadNumber(addr) { return ctx.__eeprom ? ctx.__eeprom(log.i2c[log.i2c.length - 1][1][0]) : 0 },
            digitalWritePin(p, v) { log.dig.push([p, v]); if (irDecay && p in irDecay && v == 1) ctx.__charged = { p, t: micros } },
            digitalReadPin(p) { const c = ctx.__charged; return (c && c.p == p && micros - c.t < irDecay[p]) ? 1 : 0 },
            analogWritePin(p, v) { log.ana.push([p, v]) },
            analogSetPeriod(p, us) { log.period.push([p, us]) },
            analogReadPin() { return 512 },
            setPull() { },
            pulseIn(p) { log.pulse.push(p); return 25 * 58 }
        }
    }
    vm.createContext(ctx)
    for (const f of ["shared/ids.ts", "robot/hw.ts"]) {
        const js = ts.transpile(fs.readFileSync(path.join(root, f), "utf8"), { target: ts.ScriptTarget.ES2017 })
        vm.runInContext(js, ctx, { filename: f })
    }
    return { hw: ctx.hw, robots: ctx.robots, log, ctx }
}
const clear = log => { for (const k in log) log[k].length = 0 }
const lastByReg = (log, addr) => { const m = {}; log.i2c.filter(e => e[0] == addr).forEach(e => m[e[1][0]] = e[1].slice(1)); return m }

// ---------- REKA:BIT (ZOOM:BIT / BEETLE:BIT) ----------
{
    const { hw, robots, log } = makeRobot([0x08])
    hw.detect()
    check(hw.detected == robots.BOARD_REKABIT, "REKA:BIT found at I2C 0x08")
    check(hw.defaultModel() == robots.ZOOMBIT, "default model ZOOM:BIT")
    check(hw.fits(robots.BEETLEBIT) && !hw.fits(robots.STRIKERBIT) && !hw.fits(robots.REROMICRO), "fits: ZOOM/BEETLE only")
    hw.setModel(robots.ZOOMBIT); hw.init(); clear(log)
    hw.setMotors(200, -100)
    const r = lastByReg(log, 0x08)
    check(r[5][0] == 200 && r[6][0] == 0 && r[7][0] == 0 && r[8][0] == 100, "motors: M1A=200 M1B=0 M2A=0 M2B=100")
    clear(log); hw.servo(1, 90)
    check(log.i2c[0][1][0] == 1 && log.i2c[0][1][1] == 150, "servo S1 90 deg -> register 1 = 150 (pxt-rekabit)")
    clear(log); hw.headlights(1, 0)
    check(JSON.stringify(log.dig) == '[["P13",1],["P15",0]]', "ZOOM:BIT headlights on P13/P15")
    clear(log); hw.rgb(0xff0000, 0x0000ff)
    check(log.ws.length == 1 && log.ws[0][0] == "P8" && log.ws[0][1].length == 6 && log.ws[0][1][1] == 40, "2 RGB LEDs on P8, GRB, dimmed")
    clear(log); hw.grip(true)
    check(hw.gripClosed == -1 && log.i2c.length == 0, "ZOOM:BIT has no claw (ignored)")
    // BEETLE:BIT
    hw.setModel(robots.BEETLEBIT); clear(log)
    hw.headlights(1, 1)
    check(log.dig.length == 0, "BEETLE:BIT: no headlight pins touched")
    hw.grip(true)
    check(log.i2c.length == 1 && log.i2c[0][1][0] == 1 && log.i2c[0][1][1] == 50, "BEETLE:BIT claw close -> S1 0 deg")
    clear(log); hw.grip(false)
    check(log.i2c[0][1][1] == 250, "BEETLE:BIT claw open -> S1 180 deg")
    check(log.ana.length == 0 && log.period.length == 0, "REKA:BIT: no PWM pins used")
    clear(log); hw.servo(5, 90)
    check(log.i2c.length == 0, "REKA:BIT has no servo S5 (ignored)")
}

// ---------- MOTION:BIT (STRIKER:BIT / own robot) ----------
{
    const { hw, robots, log } = makeRobot([0x40])
    hw.detect()
    check(hw.detected == robots.BOARD_MOTIONBIT, "MOTION:BIT found (PCA9685 at 0x40)")
    check(hw.defaultModel() == robots.MOTIONBIT, "default model MOTION:BIT")
    clear(log)
    hw.setModel(robots.STRIKERBIT)
    const pre = log.i2c.find(e => e[1][0] == 0xfe)
    check(pre && pre[1][1] == 121, "PCA9685 prescale 121 = 50 Hz")
    hw.init(); clear(log)
    const ch = () => { const m = {}; log.i2c.filter(e => e[1].length == 5).forEach(e => { const c = (e[1][0] - 6) / 4; m[c] = e[1][3] | (e[1][4] << 8) | ((e[1][2] & 0x10) ? 0x10000 : 0) }); return m }
    hw.setMotors(255, -255)
    let c = ch()
    // STRIKER:BIT: left = M3 (ch 10/11), right = M1 (ch 4/5)
    check(c[10] == 0x10000 && c[11] == 0x1000, "STRIKER:BIT left wheel = M3 forward (full on)")
    check(c[4] == 0x1000 && c[5] == 0x10000, "STRIKER:BIT right wheel = M1 backward")
    check(c[6] === undefined && c[8] === undefined, "STRIKER:BIT: M2/M4 untouched")
    clear(log); hw.grip(true)
    c = ch()
    const us60 = Math.floor((Math.floor(60 * 2000 / 180) + 500) * 4096 / 20000)
    check(c[0] == us60, "shooter close -> S1 60 deg (" + c[0] + " counts)")
    clear(log); hw.grip(false); c = ch()
    check(c[0] == Math.floor((Math.floor(150 * 2000 / 180) + 500) * 4096 / 20000), "shooter open -> S1 150 deg")
    // own MOTION:BIT robot: M1+M3 left, M2+M4 right
    hw.setModel(robots.MOTIONBIT); clear(log)
    hw.setMotors(-128, 128); c = ch()
    const d = Math.floor(128 * 4095 / 255)
    check(c[4] == 0x1000 && c[5] == d && c[10] == 0x1000 && c[11] == d, "MOTION:BIT left = M1 + M3 backward")
    check(c[6] == d && c[7] == 0x1000 && c[8] == d && c[9] == 0x1000, "MOTION:BIT right = M2 + M4 forward")
    clear(log); hw.servo(3, 90); c = ch()
    check(c[2] == 307, "servo S3 90 deg -> PCA channel 2 = 1500 us (307 counts)")
    clear(log); hw.servo(5, 90); hw.servo(8, 0); c = ch()
    check(c[15] == 307 && c[12] == 102, "servos S5 -> PCA channel 15, S8 -> channel 12 (pxt-motionbit)")
    clear(log); hw.rgb(0x00ff00, 0x00ff00)
    check(log.ws[0][0] == "P8" && log.ws[0][1].length == 6, "2 RGB LEDs on P8")
    check(log.ana.length == 0, "MOTION:BIT: no PWM pins used")
}

// ---------- rero:micro ----------
{
    // IR decay times in us: left sees the line (dark = slow), centre sees it, right sees white
    const ir = { P15: 900, P14: 900, P13: 100 }
    const r = makeRobot([0x50], ir)
    const { hw, robots, log } = r
    // EEPROM without the "rero" magic -> default threshold 500
    r.ctx.__eeprom = () => 0
    hw.detect()
    check(hw.detected == robots.BOARD_REROMICRO, "rero:micro found (EEPROM at 0x50, no motor chip)")
    check(hw.fits(robots.REROMICRO) && !hw.fits(robots.ZOOMBIT), "fits: rero:micro only")
    hw.setModel(robots.REROMICRO)
    check(log.period.length == 2 && log.period[0][1] == 100, "motor PWM 10 kHz on P8 and P16")
    hw.init(); clear(log)
    hw.setMotors(255, -255)
    const a = {}; log.ana.forEach(e => a[e[0]] = e[1])
    check(a.P8 == 1023 && a.P16 == 1, "left P8 full forward (1023), right P16 full backward (1)")
    check(log.dig.some(e => e[0] == "P12" && e[1] == 1), "motor enable P12 on")
    clear(log); hw.brake()
    check(log.dig.some(e => e[0] == "P12" && e[1] == 0) && log.ana.every(e => e[1] == 512), "brake: P12 off, both 512")
    check(log.i2c.length == 0, "no I2C motor traffic")
    clear(log); hw.rgb(0xff0000, 0x0000ff)
    check(log.ws.length == 1 && log.ws[0][0] == "P1" && log.ws[0][1].length == 21, "7 RGB LEDs on P1")
    const src = fs.readFileSync(path.join(root, "robot/hw.ts"), "utf8")
    check(/reroIR\(DigitalPin\.P15\)[\s\S]*reroIR\(DigitalPin\.P14\)[\s\S]*reroIR\(DigitalPin\.P13\)/.test(src), "IR order: left P15, centre P14, right P13")
    clear(log); hw.servo(1, 90)
    check(log.i2c.length == 0 && log.ana.length == 0, "no servos on rero:micro")
    clear(log); hw.headlights(1, 1)
    check(log.dig.length == 0, "no headlights on rero:micro")
    // sonar on one pin
    check(/BOARD_REROMICRO \? DigitalPin\.P2 : DigitalPin\.P12/.test(src), "rero:micro ultrasonic echo on P2 (one pin)")
}

// ---------- rero:micro line reading (through a patched copy that exports the private reader) ----------
{
    for (const [ir, want, label] of [
        [{ P15: 900, P14: 900, P13: 100 }, 2, "left+centre -> 2"],
        [{ P15: 100, P14: 900, P13: 100 }, 3, "centre -> 3"],
        [{ P15: 100, P14: 100, P13: 900 }, 5, "right -> 5"],
        [{ P15: 900, P14: 900, P13: 900 }, 6, "all -> 6 (junction)"],
        [{ P15: 100, P14: 100, P13: 100 }, 0, "none -> 0"]]) {
        const src = fs.readFileSync(path.join(root, "robot/hw.ts"), "utf8").replace("export function linePos", "export function readNow() { reroReadLine(); return linePos() }\n    export function linePos")
        const r = makeRobot([0x50], ir)
        r.ctx.__eeprom = () => 0
        vm.runInContext(ts.transpile(src, { target: ts.ScriptTarget.ES2017 }), r.ctx)
        r.ctx.hw.detect(); r.ctx.hw.setModel(r.ctx.robots.REROMICRO)
        check(r.ctx.hw.readNow() == want, "rero:micro line " + label)
    }
}

// ---------- no board at all ----------
{
    const { hw, robots, log } = makeRobot([])
    hw.detect()
    check(hw.detected == robots.BOARD_NONE, "bare micro:bit: no board")
    hw.setModel(robots.ZOOMBIT); hw.init(); clear(log)
    hw.setMotors(100, 100); hw.rgb(1, 1); hw.headlights(1, 1); hw.servo(1, 90)
    check(log.i2c.length + log.dig.length + log.ana.length + log.ws.length == 0, "nothing is driven without a board")
    hw.setModel(robots.REROMICRO)
    check(hw.board == robots.BOARD_REROMICRO, "rero:micro program trusted when no board answers (EEPROM missing)")
}

console.log(fails == 0 ? "ALL HARDWARE TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
