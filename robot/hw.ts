// ============================================================
//  ROBOT:CODE ROBOT - hardware layer for every supported robot
//
//  The driver board is detected at power-on by asking the I2C
//  bus who is there (nothing is driven before that):
//
//  REKA:BIT   (ZOOM:BIT, BEETLE:BIT)   from pxt-zoombit/pxt-rekabit
//    I2C 0x08: servos S1..S4 reg 1..4, M1A/M1B reg 5/6,
//              M2A/M2B reg 7/8 (M1 = left, M2 = right)
//    Maker Line P1 (analog), ultrasonic trig P2 / echo P12,
//    headlights P13 + P15 (ZOOM:BIT only), 2 RGB LEDs on P8
//
//  MOTION:BIT (STRIKER:BIT, any MOTION:BIT robot)  pxt-motionbit
//    PCA9685 at I2C 0x40, 50 Hz. Motor Mx = two PWM channels
//    (M1 4/5, M2 6/7, M3 10/11, M4 8/9), servos S1..S4 = ch 0..3,
//    S5..S8 = ch 15..12.
//    STRIKER:BIT: M1 = right, M3 = left, shooter on S1.
//    Other MOTION:BIT robots: M1 (+M3) = left, M2 (+M4) = right,
//    optional Maker Line on P1 and ultrasonic on P2/P12.
//    2 RGB LEDs on P8
//
//  rero:micro                                    pxt-reromicro
//    no motor chip: PWM on P8 (left) and P16 (right), 512 = stop,
//    P12 = motor enable. IR line sensors left P15, centre P14,
//    right P13 (timed discharge, calibration in EEPROM 0x50),
//    ultrasonic on P2 (one pin), 7 RGB LEDs on P1, buzzer P0.
// ============================================================

namespace hw {
    export let detected = robots.BOARD_NONE   // what the I2C scan found
    export let board = robots.BOARD_NONE      // what we actually drive
    export let model = robots.ZOOMBIT

    let lastL = 9999
    let lastR = 9999

    function clamp(v: number, lo: number, hi: number) {
        return v < lo ? lo : (v > hi ? hi : v)
    }

    // ---------------- I2C helpers ----------------
    function present(addr: number): boolean {
        const b = pins.createBuffer(1)
        b[0] = 0
        return pins.i2cWriteBuffer(addr, b) == 0
    }

    function wr8(addr: number, reg: number, value: number) {
        const b = pins.createBuffer(2)
        b[0] = reg
        b[1] = value
        pins.i2cWriteBuffer(addr, b)
    }

    // ---------------- REKA:BIT ----------------
    const REKA = 0x08

    // ---------------- MOTION:BIT (PCA9685) ----------------
    const PCA = 0x40

    function pcaWrite(ch: number, on: number, off: number) {
        const b = pins.createBuffer(5)
        b[0] = 0x06 + ch * 4
        b[1] = on & 0xff
        b[2] = (on >> 8) & 0xff
        b[3] = off & 0xff
        b[4] = (off >> 8) & 0xff
        pins.i2cWriteBuffer(PCA, b)
    }

    /** duty 0..4095 */
    function pcaPWM(ch: number, duty: number) {
        if (duty <= 0) pcaWrite(ch, 0, 0x1000)          // fully off
        else if (duty >= 4095) pcaWrite(ch, 0x1000, 0)  // fully on
        else pcaWrite(ch, 0, duty)
    }

    function pcaInit() {
        wr8(PCA, 0x00, 0x30)                          // sleep + auto increment
        wr8(PCA, 0xfe, Math.idiv(25000000, 50 * 4096) - 1)   // 50 Hz
        const b = pins.createBuffer(5)               // all channels off
        b[0] = 0xfa
        b[1] = 0; b[2] = 0; b[3] = 0; b[4] = 0x10
        pins.i2cWriteBuffer(PCA, b)
        wr8(PCA, 0x00, 0x20)
        control.waitMicros(5000)
        wr8(PCA, 0x00, 0xa0)                          // restart
    }

    const MB_M1 = 4
    const MB_M2 = 6
    const MB_M3 = 10
    const MB_M4 = 8

    /** speed -255..255 on one MOTION:BIT motor */
    function mbMotor(base: number, speed: number) {
        const d = Math.idiv(Math.abs(speed) * 4095, 255)
        pcaPWM(base, speed > 0 ? d : 0)
        pcaPWM(base + 1, speed < 0 ? d : 0)
    }

    // ---------------- rero:micro ----------------
    function reroMotor(pin: AnalogPin, speed: number) {
        // 512 = stop, 1023 = full forward, 0 = full backward
        pins.analogWritePin(pin, clamp(512 + Math.idiv(speed * 511, 255), 0, 1023))
    }

    // ---------------- detection ----------------
    /** Look for a driver board. Call once at power-on, before anything else. */
    export function detect() {
        if (present(REKA)) detected = robots.BOARD_REKABIT
        else if (present(PCA)) detected = robots.BOARD_MOTIONBIT
        else if (present(0x50)) detected = robots.BOARD_REROMICRO
        else detected = robots.BOARD_NONE
    }

    /** The program says which robot this is. The board we found always wins;
     *  only with no board found do we trust the program (rero:micro without EEPROM). */
    export function setModel(m: number) {
        if (m < 0 || m >= robots.COUNT) m = robots.ZOOMBIT
        model = m
        let b = detected
        if (b == robots.BOARD_NONE && robots.boardOf(m) == robots.BOARD_REROMICRO) b = robots.BOARD_REROMICRO
        if (b != board) {
            board = b
            startBoard()
        }
        lastL = 9999
        brake()
    }

    /** Best guess before any program arrives. */
    export function defaultModel(): number {
        if (detected == robots.BOARD_MOTIONBIT) return robots.MOTIONBIT
        if (detected == robots.BOARD_REROMICRO) return robots.REROMICRO
        return robots.ZOOMBIT
    }

    /** Does a program for model m fit the board in this robot? */
    export function fits(m: number): boolean {
        return detected == robots.BOARD_NONE || robots.boardOf(m) == detected
    }

    function startBoard() {
        if (board == robots.BOARD_MOTIONBIT) pcaInit()
        else if (board == robots.BOARD_REROMICRO) {
            pins.digitalWritePin(DigitalPin.P12, 0)      // motors disabled
            pins.analogWritePin(AnalogPin.P8, 512)       // stop (pins become PWM first)
            pins.analogWritePin(AnalogPin.P16, 512)
            pins.analogSetPeriod(AnalogPin.P8, 100)      // 10 kHz
            pins.analogSetPeriod(AnalogPin.P16, 100)
            reroLoadCalibration()
        }
        if (board == robots.BOARD_REKABIT || board == robots.BOARD_MOTIONBIT)
            pins.setPull(DigitalPin.P12, PinPullMode.PullNone)
        rgbN = board == robots.BOARD_REROMICRO ? 7 : 2
        rgbBuf = pins.createBuffer(rgbN * 3)
        rgbL = -2
    }

    // ---------------- motors ----------------
    /** -255..255 for each wheel. Skips the bus traffic if nothing changed. */
    export function setMotors(left: number, right: number) {
        left = clamp(Math.round(left), -255, 255)
        right = clamp(Math.round(right), -255, 255)
        if (left == lastL && right == lastR) return
        lastL = left
        lastR = right
        if (board == robots.BOARD_REKABIT) {
            wr8(REKA, 5, left > 0 ? left : 0)
            wr8(REKA, 6, left < 0 ? -left : 0)
            wr8(REKA, 7, right > 0 ? right : 0)
            wr8(REKA, 8, right < 0 ? -right : 0)
        } else if (board == robots.BOARD_MOTIONBIT) {
            if (model == robots.STRIKERBIT) {
                mbMotor(MB_M3, left)
                mbMotor(MB_M1, right)
            } else {
                mbMotor(MB_M1, left)
                mbMotor(MB_M3, left)
                mbMotor(MB_M2, right)
                mbMotor(MB_M4, right)
            }
        } else if (board == robots.BOARD_REROMICRO) {
            if (left == 0 && right == 0) {
                pins.digitalWritePin(DigitalPin.P12, 0)
                pins.analogWritePin(AnalogPin.P8, 512)
                pins.analogWritePin(AnalogPin.P16, 512)
            } else {
                reroMotor(AnalogPin.P8, left)
                reroMotor(AnalogPin.P16, right)
                pins.digitalWritePin(DigitalPin.P12, 1)
            }
        }
    }

    export function brake() {
        setMotors(0, 0)
    }

    // ---------------- servos ----------------
    // MOTION:BIT servo ports S1..S8 -> PCA9685 channels (from pxt-motionbit)
    const MB_SERVO = [0, 1, 2, 3, 15, 14, 13, 12]

    /** channel 1..4 (REKA:BIT) or 1..8 (MOTION:BIT), angle 0..180 */
    export function servo(channel: number, angle: number) {
        angle = clamp(angle, 0, 180)
        if (board == robots.BOARD_REKABIT) {
            if (channel < 1 || channel > 4) return
            wr8(REKA, channel, Math.idiv(angle * 20, 18) + 50)     // pxt-rekabit formula
        } else if (board == robots.BOARD_MOTIONBIT) {
            if (channel < 1 || channel > 8) return
            const us = Math.idiv(angle * 2000, 180) + 500            // 500..2500 us
            pcaPWM(MB_SERVO[channel - 1], Math.idiv(us * 4096, 20000))
        }
    }

    export function servosOff() {
        if (board == robots.BOARD_REKABIT) for (let c = 1; c <= 4; c++) wr8(REKA, c, 0)
        else if (board == robots.BOARD_MOTIONBIT) for (let c = 0; c < 8; c++) pcaPWM(MB_SERVO[c], 0)
        gripClosed = -1
    }

    // ---------------- claw / shooter (servo S1) ----------------
    export let gripClosed = -1     // -1 unknown, 0 open, 1 closed
    export function grip(closed: boolean) {
        if (!robots.hasGrip(model)) return
        gripClosed = closed ? 1 : 0
        servo(1, closed ? robots.gripClosed(model) : robots.gripOpen(model))
    }

    // ---------------- headlights (ZOOM:BIT) ----------------
    export let headL = 0
    export let headR = 0
    export function headlights(left: number, right: number) {
        headL = left
        headR = right
        if (board != robots.BOARD_REKABIT || model != robots.ZOOMBIT) return
        pins.digitalWritePin(DigitalPin.P13, left)
        pins.digitalWritePin(DigitalPin.P15, right)
    }

    // ---------------- RGB LEDs ----------------
    let rgbN = 2
    let rgbBuf = pins.createBuffer(6)
    let rgbL = -1
    let rgbR = -1
    const RGB_BRIGHT = 40   // out of 255

    function putPixel(i: number, c: number) {
        const r = (c >> 16) & 0xff
        const g = (c >> 8) & 0xff
        const b = c & 0xff
        rgbBuf[i * 3] = Math.idiv(g * RGB_BRIGHT, 255)      // WS2812 order: G R B
        rgbBuf[i * 3 + 1] = Math.idiv(r * RGB_BRIGHT, 255)
        rgbBuf[i * 3 + 2] = Math.idiv(b * RGB_BRIGHT, 255)
    }

    /** left and right colour (0xRRGGBB) */
    export function rgb(left: number, right: number) {
        if (left == rgbL && right == rgbR) return
        rgbL = left
        rgbR = right
        if (board == robots.BOARD_REROMICRO) {
            // 7 LEDs across the front: 0..2 left, 3 middle, 4..6 right
            for (let i = 0; i < 7; i++) putPixel(i, i < 3 ? left : (i > 3 ? right : (left == right ? left : 0)))
            light.sendWS2812Buffer(rgbBuf, DigitalPin.P1)
        } else if (board != robots.BOARD_NONE) {
            putPixel(0, left)
            putPixel(1, right)
            light.sendWS2812Buffer(rgbBuf, DigitalPin.P8)
        }
    }

    // ---------------- line sensor ----------------
    // 0 none, 1 far-left, 2 left, 3 centre, 4 right, 5 far-right, 6 all
    let reroLine = 0
    const reroMax = [1500, 1500, 1500]
    const reroThr = [500, 500, 500]

    function reroLoadCalibration() {
        // the rero:micro stores its line calibration in an AT24 EEPROM (see pxt-reromicro)
        if (!present(0x50)) return
        pins.i2cWriteNumber(0x50, 100, NumberFormat.UInt8BE)
        if (pins.i2cReadNumber(0x50, NumberFormat.UInt32BE) != 1919251055) return   // "rero"
        for (let i = 0; i < 3; i++) {
            pins.i2cWriteNumber(0x50, 104 + i * 4, NumberFormat.UInt8BE)
            const v = pins.i2cReadNumber(0x50, NumberFormat.UInt32BE)
            const mx = (v >> 16) & 0xffff
            const mn = v & 0xffff
            if (mx > mn && mx <= 1500) reroThr[i] = ((mx + mn) >> 1) - ((mx - mn) >> 2)
        }
    }

    function reroIR(pin: DigitalPin): number {
        // charge the sensor, then time how long it takes to fall: dark = slow
        pins.digitalWritePin(pin, 1)
        control.waitMicros(70)
        pins.setPull(pin, PinPullMode.PullNone)
        const t0 = input.runningTimeMicros()
        while (true) {
            const dt = input.runningTimeMicros() - t0
            if (pins.digitalReadPin(pin) == 0) return dt
            if (dt >= 1500) return 1500
        }
        return 1500
    }

    function reroReadLine() {
        const l = reroIR(DigitalPin.P15) > reroThr[0]
        const c = reroIR(DigitalPin.P14) > reroThr[1]
        const r = reroIR(DigitalPin.P13) > reroThr[2]
        if (l && c && r) reroLine = 6
        else if (l && c) reroLine = 2
        else if (c && r) reroLine = 4
        else if (c) reroLine = 3
        else if (l && r) reroLine = 3
        else if (l) reroLine = 1
        else if (r) reroLine = 5
        else reroLine = 0
    }

    export function linePos(): number {
        if (board == robots.BOARD_REROMICRO) return reroLine
        if (!robots.hasLine(model) || board == robots.BOARD_NONE) return 0
        // Maker Line analog output, thresholds from pxt-zoombit
        const v = pins.analogReadPin(AnalogReadWritePin.P1)
        if (v < 81) return 0
        if (v < 266) return 1
        if (v < 430) return 2
        if (v <= 593) return 3
        if (v <= 757) return 4
        if (v <= 941) return 5
        return 6
    }

    // ---------------- ultrasonic ----------------
    export let distance = 255     // cm, 255 = nothing in range
    function measure() {
        if (!robots.hasSonar(model) || board == robots.BOARD_NONE) {
            distance = 255
            return
        }
        const echo = board == robots.BOARD_REROMICRO ? DigitalPin.P2 : DigitalPin.P12
        pins.digitalWritePin(DigitalPin.P2, 0)
        control.waitMicros(2)
        pins.digitalWritePin(DigitalPin.P2, 1)
        control.waitMicros(10)
        pins.digitalWritePin(DigitalPin.P2, 0)
        const pulse = pins.pulseIn(echo, PulseValue.High, 255 * 58 + 2000)
        distance = pulse == 0 ? 255 : Math.min(255, Math.idiv(pulse, 58))
    }

    export function init() {
        brake()
        servosOff()
        headlights(0, 0)
        rgbL = -2
        rgb(0, 0)
        // ultrasonic: every 60 ms
        control.inBackground(function () {
            while (true) {
                measure()
                basic.pause(60)
            }
        })
        // rero:micro IR line sensors are read by timing, so keep a fresh copy
        control.inBackground(function () {
            while (true) {
                if (board == robots.BOARD_REROMICRO && robots.hasLine(model)) reroReadLine()
                basic.pause(15)
            }
        })
    }
}
