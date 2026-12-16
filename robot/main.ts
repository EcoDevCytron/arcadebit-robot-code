// ============================================================
//  ROBOT:CODE ROBOT - runs on the micro:bit V2 inside the robot
//  (ZOOM:BIT, BEETLE:BIT, STRIKER:BIT, rero:micro or any
//  MOTION:BIT robot - the board is detected at power-on)
//
//  Flash this once. After that, students program the robot
//  from the ARCADE:BIT over radio, no laptop needed.
//
//  Robot buttons when no program is running:
//    A      run the saved program
//    B      show this robot's name
//  While a program runs:
//    A+B    stop
//  The last program is kept in flash, so it survives power-off.
// ============================================================

const ME = control.deviceSerialNumber()
const NAME = control.deviceName()
const PROG_KEY = "prog"

let state = zproto.ST_IDLE
let controller = 0          // serial of the ARCADE:BIT talking to us
let lastContact = -10000
let lastXfer = -10000
let lastDrive = 0
let driveHorn = false
let busyIcon = false        // identify / name animation owns the display

// ---------- incoming program ----------
let xferId = -1
let xferBuf: Buffer = null
let xferSum = 0
let doneXfer = -1           // last finished transfer, to re-confirm if our ACK got lost
let doneOk = 0

const ICON_PLAY = ".#..." + ".##.." + ".###." + ".##.." + ".#..."
const ICON_IDLE = "###.." + "#..#." + "###.." + "#.#.." + "#..#."   // R: no program yet
const ICON_HEART = ".#.#." + "#####" + "#####" + ".###." + "..#.."
const ICON_DRIVE = "..#.." + ".###." + "#.#.#" + "..#.." + "..#.."
const ICON_DOWN = "..#.." + "..#.." + "#.#.#" + ".###." + "..#.."
const ICON_CROSS = "#...#" + ".#.#." + "..#.." + ".#.#." + "#...#"

function showStateIcon() {
    if (busyIcon) return
    if (state == zproto.ST_IDLE) engine.showPattern(ICON_IDLE)
    else if (state == zproto.ST_STOPPED) engine.showPattern(ICON_PLAY)
    else if (state == zproto.ST_DRIVING) engine.showPattern(ICON_DRIVE)
}

function setState(s: number) {
    state = s
    showStateIcon()
}

function send(payload: Buffer) {
    radio.sendBuffer(payload)
}

function header(type: number, target: number, len: number): Buffer {
    const b = pins.createBuffer(len)
    b[0] = type
    b.setNumber(NumberFormat.Int32LE, 1, target)
    return b
}

function ack(xfer: number, idx: number, ok: number) {
    const b = header(zproto.ACK, controller, 8)
    b[5] = xfer
    b[6] = idx
    b[7] = ok
    send(b)
}

function startProgram() {
    if (!engine.hasProgram()) return
    ensureMic()
    busyIcon = false
    engine.start()
    state = zproto.ST_RUNNING
}

function stopProgram() {
    engine.stop()
    setState(engine.hasProgram() ? zproto.ST_STOPPED : zproto.ST_IDLE)
}

function identify() {
    busyIcon = true
    const was = state
    control.runInParallel(function () {
        for (let i = 0; i < 3; i++) {
            engine.showPattern(ICON_HEART)
            hw.rgb(0x00ff00, 0x00ff00)
            music.playTone(1047, 100)
            basic.pause(150)
            engine.showLeds(0)
            hw.rgb(0, 0)
            basic.pause(150)
        }
        busyIcon = false
        if (state == was) showStateIcon()
    })
}

function showName() {
    if (busyIcon) return
    busyIcon = true
    control.runInParallel(function () {
        basic.showString(NAME, 90)
        busyIcon = false
        showStateIcon()
    })
}

// ---------- radio ----------
radio.setGroup(zproto.GROUP)
radio.setTransmitPower(7)
radio.setTransmitSerialNumber(true)

radio.onReceivedNumber(function (n: number) {
    // numbers come from other robots running "send radio number"
    if (n >= 1 && n <= 5) engine.evRadio = n
})

radio.onReceivedBuffer(function (b: Buffer) {
    if (b.length < 1) return
    const t = b[0]
    const sender = radio.receivedPacket(RadioPacketProperty.SerialNumber)
    if (t == zproto.DISCOVER) {
        const rssi = Math.abs(radio.receivedPacket(RadioPacketProperty.SignalStrength))
        // answer after a random delay so 30 robots don't all talk at once
        control.runInParallel(function () {
            basic.pause(Math.randomRange(0, 250))
            const h = header(zproto.HELLO, sender, 14)
            h[5] = Math.min(255, rssi)
            h[6] = state
            for (let i = 0; i < 5; i++) h[7 + i] = i < NAME.length ? NAME.charCodeAt(i) : 32
            h[12] = hw.detected
            h[13] = hw.model
            send(h)
        })
        return
    }
    if (b.length < 5 || b.getNumber(NumberFormat.Int32LE, 1) != ME) return
    controller = sender
    lastContact = control.millis()

    switch (t) {
        case zproto.IDENTIFY:
            identify()
            break
        case zproto.PROG_BEGIN: {
            if (b.length < 10) return
            if (state == zproto.ST_RUNNING) {
                engine.stop()
                state = engine.hasProgram() ? zproto.ST_STOPPED : zproto.ST_IDLE
            }
            xferId = b[5]
            doneXfer = -1
            const len = b[6] | (b[7] << 8)
            xferSum = b[8] | (b[9] << 8)
            xferBuf = pins.createBuffer(len)
            lastXfer = control.millis()
            engine.showPattern(ICON_DOWN)
            ack(xferId, 254, 1)
            break
        }
        case zproto.PROG_CHUNK: {
            if (b.length < 7 || b[5] != xferId || !xferBuf) return
            const idx = b[6]
            const off = idx * zproto.CHUNK_DATA
            for (let i = 7; i < b.length && off + i - 7 < xferBuf.length; i++) xferBuf[off + i - 7] = b[i]
            lastXfer = control.millis()
            ack(xferId, idx, 1)
            break
        }
        case zproto.PROG_END: {
            if (b.length < 6) return
            if (b[5] == doneXfer) {      // our first confirmation was lost: say it again
                ack(doneXfer, zproto.ACK_END, doneOk)
                return
            }
            if (b[5] != xferId || !xferBuf) return
            let sum = 0
            for (let i = 0; i < xferBuf.length; i++) sum = (sum + xferBuf[i]) & 0xffff
            let ok = sum == xferSum
            let res = ok ? 1 : 0
            if (ok) {
                const m = engine.modelOf(xferBuf)
                if (m >= 0 && !hw.fits(m)) {
                    // e.g. a STRIKER:BIT program sent to a ZOOM:BIT: keep the old program
                    ok = false
                    res = zproto.ACK_WRONG_ROBOT
                } else {
                    engine.stop()
                    ok = engine.load(xferBuf)
                    res = ok ? 1 : 0
                    if (ok) hw.setModel(engine.model)
                }
            }
            // confirm first: a flash write can be slow and the ARCADE:BIT is waiting
            ack(xferId, zproto.ACK_END, res)
            doneXfer = xferId
            doneOk = res
            const img = xferBuf
            xferBuf = null
            xferId = -1
            if (ok) {
                settings.writeBuffer(PROG_KEY, img)
                startProgram()
            }
            else {
                engine.showPattern(ICON_CROSS)
                basic.pause(800)
                stopProgram()
            }
            break
        }
        case zproto.RUN:
            startProgram()
            break
        case zproto.STOP:
            stopProgram()
            break
        case zproto.DRIVE: {
            if (b.length < 8) return
            if (state == zproto.ST_RUNNING) engine.stop()
            if (state != zproto.ST_DRIVING) setState(zproto.ST_DRIVING)
            lastDrive = control.millis()
            const l = b.getNumber(NumberFormat.Int8LE, 5)
            const r = b.getNumber(NumberFormat.Int8LE, 6)
            hw.setMotors(l * 2, r * 2)
            const lights = (b[7] & zproto.DF_LIGHTS) ? 1 : 0
            if (robots.hasHeadlights(hw.model)) {
                if (lights != hw.headL || lights != hw.headR) hw.headlights(lights, lights)
            } else hw.rgb(lights ? 0xffffff : 0, lights ? 0xffffff : 0)   // no headlights: RGB LEDs
            if (robots.hasGrip(hw.model)) {
                const closed = (b[7] & zproto.DF_GRIP) ? 1 : 0
                if (closed != hw.gripClosed) hw.grip(closed == 1)
            }
            if ((b[7] & zproto.DF_HORN) && !driveHorn) {
                driveHorn = true
                control.runInParallel(function () {
                    engine.playSound(tid.M_SND_HORN)
                    driveHorn = false
                })
            }
            break
        }
        case zproto.REMOTE:
            if (b.length >= 6) engine.evRemote = b[5]
            break
    }
})

// ---------- buttons and sensors ----------
input.onButtonPressed(Button.A, function () {
    if (state == zproto.ST_RUNNING) engine.evA = true
    else if (state == zproto.ST_STOPPED) startProgram()
    else if (state == zproto.ST_IDLE) showName()
})
input.onButtonPressed(Button.B, function () {
    if (state == zproto.ST_RUNNING) engine.evB = true
    else showName()
})
input.onButtonPressed(Button.AB, function () {
    if (state == zproto.ST_RUNNING) stopProgram()
})
input.onLogoEvent(TouchButtonEvent.Pressed, function () { engine.evLogo = true })
input.onGesture(Gesture.Shake, function () { engine.evShake = true })
// the microphone (and its red LED) is only switched on when a program needs it
let micOn = false
function ensureMic() {
    if (micOn || !engine.usesSensor(tid.S_LOUD)) return
    micOn = true
    input.onSound(DetectedSound.Loud, function () { engine.evLoud = true })
}

// ---------- program built into the hex ----------
// "Save to laptop" makes a copy of this hex with a student's program written
// into the bytes after the marker (tools/RobotCode-Save.html does the patching):
//   marker (16 bytes) | length (2, LE) | checksum (2, LE) | program (860 bytes max)
// A new built-in program is copied to flash once, then the robot carries on as usual.
const EMBED = hex`52434f444550524739e3779b7f4a7c15000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000`

function builtInProgram(): Buffer {
    const len = EMBED[16] | (EMBED[17] << 8)
    if (len < 4 || len > EMBED.length - 20) return null
    const img = EMBED.slice(20, len)
    let sum = 0
    for (let i = 0; i < img.length; i++) sum = (sum + img[i]) & 0xffff
    if (sum != (EMBED[18] | (EMBED[19] << 8))) return null
    return img
}

// ---------- start up ----------
hw.detect()                     // which driver board is this robot built on?
const built = builtInProgram()
if (built) {
    const sig = (EMBED[18] | (EMBED[19] << 8)) * 65536 + built.length
    if (!settings.exists("emb") || settings.readNumber("emb") != sig) {
        settings.writeBuffer(PROG_KEY, built)
        settings.writeNumber("emb", sig)
    }
}
const saved = settings.exists(PROG_KEY) ? settings.readBuffer(PROG_KEY) : null
const savedModel = engine.modelOf(saved)
if (savedModel >= 0 && hw.fits(savedModel) && engine.load(saved)) {
    hw.setModel(engine.model)
    state = zproto.ST_STOPPED
} else hw.setModel(hw.defaultModel())
hw.init()
music.setVolume(160)
basic.showString(NAME, 80)      // so students know which robot is theirs
showStateIcon()

// rule engine: 50 times a second
control.inBackground(function () {
    while (true) {
        engine.tick()     // when not running this just empties the event latches
        basic.pause(20)
    }
})

// status to the ARCADE:BIT + drive watchdog
control.inBackground(function () {
    while (true) {
        const now = control.millis()
        if (state == zproto.ST_DRIVING && now - lastDrive > 600) {
            hw.brake()
            hw.headlights(0, 0)
            hw.rgb(0, 0)
            setState(engine.hasProgram() ? zproto.ST_STOPPED : zproto.ST_IDLE)
        }
        if (now - lastContact < 4000 && now - lastXfer > 1500) {
            const s = header(zproto.STATUS, controller, 11)
            s[5] = hw.distance
            s[6] = hw.linePos()
            s[7] = engine.page
            s[8] = state
            s[9] = engine.lightLvl
            s[10] = (engine.running ? 1 : 0)
            send(s)
        }
        basic.pause(250)
    }
})
