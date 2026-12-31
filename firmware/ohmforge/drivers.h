/* Ohmforge drivers. The same code is used by the runtime that the game flashes and by the C++ it exports.
   A line that starts with //@ opens a section: its name, then the sections it needs. */
//@base
#if defined(ARDUINO_ARCH_AVR)
const float ADC_TOP = 1023, VREF = 5;
float volts(int pin) { return analogRead(pin) * VREF / ADC_TOP; }
#elif defined(ARDUINO_ARCH_ESP32)
const float ADC_TOP = 4095, VREF = 3.3;
float volts(int pin) { return analogReadMilliVolts(pin) / 1000.0; }
#else
const float ADC_TOP = 4095, VREF = 3.3;
float volts(int pin) { return analogRead(pin) * VREF / ADC_TOP; }
#endif
//@text
String text(double v) {   // up to two decimals, without trailing zeros
  String s(v, 2);
  while (s.endsWith("0")) s.remove(s.length() - 1);
  if (s.endsWith(".")) s.remove(s.length() - 1);
  if (s == "-0") s = "0";
  return s;
}
//@pct
int pct(float p) { return (int)(constrain(p, 0, 100) * 2.55 + 0.5); }
//@motor pct
void motor(int a, int b, float speed) {
  analogWrite(a, speed > 0 ? pct(speed) : 0);
  analogWrite(b, speed < 0 ? pct(-speed) : 0);
}
//@map
float mapf(float v, float a, float b, float c, float d) { return a == b ? c : c + (v - a) * (d - c) / (b - a); }
//@mod
float modf2(float a, float b) { if (!b) return 0; float r = fmod(a, b); return r < 0 ? r + fabs(b) : r; }
//@divide
float divide(float a, float b) { return b ? a / b : 0; }
//@limit
float limit(float v, float a, float b) { float lo = a < b ? a : b, hi = a < b ? b : a; return v < lo ? lo : v > hi ? hi : v; }
//@led48
#if defined(ARDUINO_ARCH_ESP32)
float led48 = 0;   // the colour LED on the ESP32-S3 board, from 0 to 1
void setLed48(float level) { led48 = level; uint8_t g = constrain(level, 0, 1) * 60; rgbLedWrite(48, g, g, g); }
#endif
//@dist
float distanceCm(int trig, int echo) {
  digitalWrite(trig, LOW); delayMicroseconds(3);
  digitalWrite(trig, HIGH); delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long us = pulseIn(echo, HIGH, 25000);
  return us ? us / 58.0 : 400;
}
//@temp base
float temperatureC(int pin) { return (volts(pin) - 0.5) * 100; }
//@ntc base
float thermistorC(int pin) {   // 10 k thermistor, B 3950, with a 10 k pull-up
  float a = constrain(volts(pin) / VREF, 0.001, 0.999), r = a / (1 - a);
  return 1 / (1 / 298.15 + log(r) / 3950) - 273.15;
}
//@servo
#if defined(ARDUINO_ARCH_ESP32)
void turnServo(int pin, float angle) {
  static uint64_t on = 0;
  if (!(on >> pin & 1)) { ledcAttach(pin, 50, 14); on |= 1ULL << pin; }
  ledcWrite(pin, (uint32_t)((544 + constrain(angle, 0, 180) * 1856 / 180) * 16384 / 20000));
}
#else
#include <Servo.h>
Servo servos[4];
int8_t servoPin[4] = {-1, -1, -1, -1};
void turnServo(int pin, float angle) {
  for (int i = 0; i < 4; i++) {
    if (servoPin[i] < 0) { servoPin[i] = pin; servos[i].attach(pin, 544, 2400); }
    if (servoPin[i] == pin) { servos[i].write((int)(constrain(angle, 0, 180) + 0.5)); return; }
  }
}
#endif
//@tone
int tonePin = -1;
unsigned int toneHz = 0;
void play(int pin, float hz) {   // zero stops the sound
  unsigned int f = hz < 1 ? 0 : (unsigned int)hz;
  if (pin == tonePin && f == toneHz) return;
  if (tonePin >= 0 && (pin != tonePin || !f)) { noTone(tonePin); }
  tonePin = f ? pin : -1; toneHz = f;
  if (f) tone(pin, f); else { pinMode(pin, OUTPUT); digitalWrite(pin, LOW); }
}
//@seg7
void showDigit(const uint8_t* pins, float v) {
  static const uint8_t shape[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};
  long n = lround(v);
  uint8_t bits = n < 0 ? 0 : shape[n % 10];
  for (int i = 0; i < 7; i++) digitalWrite(pins[i], (bits >> i) & 1);
}
//@seg4
void tmPin(int pin, bool up) { pinMode(pin, up ? INPUT_PULLUP : OUTPUT); if (!up) digitalWrite(pin, LOW); delayMicroseconds(6); }
void tmSend(int clk, int dio, const uint8_t* d, int n) {   // TM1637, two wires
  tmPin(dio, 0);
  for (int k = 0; k < n; k++) {
    for (int i = 0; i < 8; i++) { tmPin(clk, 0); tmPin(dio, d[k] >> i & 1); tmPin(clk, 1); }
    tmPin(clk, 0); tmPin(dio, 1); tmPin(clk, 1); tmPin(clk, 0); tmPin(dio, 0);
  }
  tmPin(clk, 1); tmPin(dio, 1);
}
void showNumber(int clk, int dio, float v) {
  static const uint8_t shape[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};
  uint8_t d[5] = {0xC0, 0, 0, 0, 0}, cmd = 0x40, on = 0x8C;
  long n = lround(v), a = labs(n);
  if (n > 9999 || n < -999) for (int i = 1; i < 5; i++) d[i] = 0x40;
  else { int i = 4; do { d[i--] = shape[a % 10]; a /= 10; } while (a); if (n < 0) d[i] = 0x40; }
  tmSend(clk, dio, &cmd, 1); tmSend(clk, dio, d, 5); tmSend(clk, dio, &on, 1);
}
//@i2c
#include <Wire.h>
void i2cStart() {
  static bool on = false;
  if (on) return;
  on = true; Wire.begin();
#if defined(ARDUINO_ARCH_AVR)
  Wire.setWireTimeout(3000, true);   // a loose wire must not stop the program
#elif defined(ARDUINO_ARCH_RP2040)
  Wire.setTimeout(25);
#endif
}
void i2cPut(uint8_t dev, uint8_t reg, uint8_t v) { Wire.beginTransmission(dev); Wire.write(reg); Wire.write(v); Wire.endTransmission(); }
bool i2cGet(uint8_t dev, uint8_t reg, uint8_t* to, uint8_t n) {
  i2cStart();
  Wire.beginTransmission(dev); Wire.write(reg);
  if (Wire.endTransmission(false) || Wire.requestFrom(dev, n) != n) return false;
  for (uint8_t i = 0; i < n; i++) to[i] = Wire.read();
  return true;
}
//@accel i2c
enum { ACC_X, ACC_Y, ACC_Z, ACC_PITCH, ACC_ROLL, ACC_SHAKE, GYRO_X, GYRO_Y, GYRO_Z, GYRO_TEMP };
float motionSensor(uint8_t what, uint8_t addr) {   // MPU-6050 (GY-521)
  static bool awake = false;
  uint8_t b[14];
  if (!awake) { i2cStart(); i2cPut(addr, 0x6B, 0); i2cPut(addr, 0x1B, 0x08); awake = true; delay(30); }
  if (!i2cGet(addr, 0x3B, b, 14)) { awake = false; return 0; }
  int16_t r[7];
  for (int i = 0; i < 7; i++) r[i] = (int16_t)(b[i * 2] << 8 | b[i * 2 + 1]);
  float x = r[0] / 16384.0, y = r[1] / 16384.0, z = r[2] / 16384.0;
  switch (what) {
    case ACC_X: return x;
    case ACC_Y: return y;
    case ACC_Z: return z;
    case ACC_PITCH: return atan2(x, sqrt(y * y + z * z)) * 57.2958;
    case ACC_ROLL: return atan2(y, z) * 57.2958;
    case ACC_SHAKE: return fabs(sqrt(x * x + y * y + z * z) - 1);
    case GYRO_TEMP: return r[3] / 340.0 + 36.53;
    default: return r[what - GYRO_X + 4] / 65.5;
  }
}
//@font
/* 5 x 7 characters 32 to 126, then a degree sign. From the Adafruit GFX Library glcdfont,
   Copyright (c) 2012 Adafruit Industries, BSD licence (see firmware/NOTICE.txt). */
const uint8_t FONT[] PROGMEM = {
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x5F, 0x00, 0x00, 0x00, 0x07, 0x00, 0x07, 0x00, 0x14, 0x7F, 0x14, 0x7F, 0x14,
  0x24, 0x2A, 0x7F, 0x2A, 0x12, 0x23, 0x13, 0x08, 0x64, 0x62, 0x36, 0x49, 0x56, 0x20, 0x50, 0x00, 0x08, 0x07, 0x03, 0x00,
  0x00, 0x1C, 0x22, 0x41, 0x00, 0x00, 0x41, 0x22, 0x1C, 0x00, 0x2A, 0x1C, 0x7F, 0x1C, 0x2A, 0x08, 0x08, 0x3E, 0x08, 0x08,
  0x00, 0x80, 0x70, 0x30, 0x00, 0x08, 0x08, 0x08, 0x08, 0x08, 0x00, 0x00, 0x60, 0x60, 0x00, 0x20, 0x10, 0x08, 0x04, 0x02,
  0x3E, 0x51, 0x49, 0x45, 0x3E, 0x00, 0x42, 0x7F, 0x40, 0x00, 0x72, 0x49, 0x49, 0x49, 0x46, 0x21, 0x41, 0x49, 0x4D, 0x33,
  0x18, 0x14, 0x12, 0x7F, 0x10, 0x27, 0x45, 0x45, 0x45, 0x39, 0x3C, 0x4A, 0x49, 0x49, 0x31, 0x41, 0x21, 0x11, 0x09, 0x07,
  0x36, 0x49, 0x49, 0x49, 0x36, 0x46, 0x49, 0x49, 0x29, 0x1E, 0x00, 0x00, 0x14, 0x00, 0x00, 0x00, 0x40, 0x34, 0x00, 0x00,
  0x00, 0x08, 0x14, 0x22, 0x41, 0x14, 0x14, 0x14, 0x14, 0x14, 0x00, 0x41, 0x22, 0x14, 0x08, 0x02, 0x01, 0x59, 0x09, 0x06,
  0x3E, 0x41, 0x5D, 0x59, 0x4E, 0x7C, 0x12, 0x11, 0x12, 0x7C, 0x7F, 0x49, 0x49, 0x49, 0x36, 0x3E, 0x41, 0x41, 0x41, 0x22,
  0x7F, 0x41, 0x41, 0x41, 0x3E, 0x7F, 0x49, 0x49, 0x49, 0x41, 0x7F, 0x09, 0x09, 0x09, 0x01, 0x3E, 0x41, 0x41, 0x51, 0x73,
  0x7F, 0x08, 0x08, 0x08, 0x7F, 0x00, 0x41, 0x7F, 0x41, 0x00, 0x20, 0x40, 0x41, 0x3F, 0x01, 0x7F, 0x08, 0x14, 0x22, 0x41,
  0x7F, 0x40, 0x40, 0x40, 0x40, 0x7F, 0x02, 0x1C, 0x02, 0x7F, 0x7F, 0x04, 0x08, 0x10, 0x7F, 0x3E, 0x41, 0x41, 0x41, 0x3E,
  0x7F, 0x09, 0x09, 0x09, 0x06, 0x3E, 0x41, 0x51, 0x21, 0x5E, 0x7F, 0x09, 0x19, 0x29, 0x46, 0x26, 0x49, 0x49, 0x49, 0x32,
  0x03, 0x01, 0x7F, 0x01, 0x03, 0x3F, 0x40, 0x40, 0x40, 0x3F, 0x1F, 0x20, 0x40, 0x20, 0x1F, 0x3F, 0x40, 0x38, 0x40, 0x3F,
  0x63, 0x14, 0x08, 0x14, 0x63, 0x03, 0x04, 0x78, 0x04, 0x03, 0x61, 0x59, 0x49, 0x4D, 0x43, 0x00, 0x7F, 0x41, 0x41, 0x41,
  0x02, 0x04, 0x08, 0x10, 0x20, 0x00, 0x41, 0x41, 0x41, 0x7F, 0x04, 0x02, 0x01, 0x02, 0x04, 0x40, 0x40, 0x40, 0x40, 0x40,
  0x00, 0x03, 0x07, 0x08, 0x00, 0x20, 0x54, 0x54, 0x78, 0x40, 0x7F, 0x28, 0x44, 0x44, 0x38, 0x38, 0x44, 0x44, 0x44, 0x28,
  0x38, 0x44, 0x44, 0x28, 0x7F, 0x38, 0x54, 0x54, 0x54, 0x18, 0x00, 0x08, 0x7E, 0x09, 0x02, 0x18, 0xA4, 0xA4, 0x9C, 0x78,
  0x7F, 0x08, 0x04, 0x04, 0x78, 0x00, 0x44, 0x7D, 0x40, 0x00, 0x20, 0x40, 0x40, 0x3D, 0x00, 0x7F, 0x10, 0x28, 0x44, 0x00,
  0x00, 0x41, 0x7F, 0x40, 0x00, 0x7C, 0x04, 0x78, 0x04, 0x78, 0x7C, 0x08, 0x04, 0x04, 0x78, 0x38, 0x44, 0x44, 0x44, 0x38,
  0xFC, 0x18, 0x24, 0x24, 0x18, 0x18, 0x24, 0x24, 0x18, 0xFC, 0x7C, 0x08, 0x04, 0x04, 0x08, 0x48, 0x54, 0x54, 0x54, 0x24,
  0x04, 0x04, 0x3F, 0x44, 0x24, 0x3C, 0x40, 0x40, 0x20, 0x7C, 0x1C, 0x20, 0x40, 0x20, 0x1C, 0x3C, 0x40, 0x30, 0x40, 0x3C,
  0x44, 0x28, 0x10, 0x28, 0x44, 0x4C, 0x90, 0x90, 0x90, 0x7C, 0x44, 0x64, 0x54, 0x4C, 0x44, 0x00, 0x08, 0x36, 0x41, 0x00,
  0x00, 0x00, 0x77, 0x00, 0x00, 0x00, 0x41, 0x36, 0x08, 0x00, 0x02, 0x01, 0x02, 0x04, 0x02, 0x00, 0x06, 0x09, 0x09, 0x06
};
//@oled i2c font
void oledCmd(const uint8_t* p, int n) { Wire.beginTransmission(0x3C); Wire.write((uint8_t)0); while (n--) Wire.write(pgm_read_byte(p++)); Wire.endTransmission(); }
void oledRow(uint8_t page, const char* s) {   // SSD1306, 128 x 64
  Wire.beginTransmission(0x3C); Wire.write((uint8_t)0); Wire.write((uint8_t)0x22); Wire.write(page); Wire.write((uint8_t)7);
  Wire.write((uint8_t)0x21); Wire.write((uint8_t)0); Wire.write((uint8_t)127); Wire.endTransmission();
  for (int col = 0; col < 21; col++) {
    uint8_t ch = *s ? (uint8_t)*s++ : ' ';
    if (ch == 0xC2 && *s) ch = (uint8_t)*s++ == 0xB0 ? 127 : '?';
    if (ch < 32 || ch > 127) ch = '?';
    Wire.beginTransmission(0x3C); Wire.write((uint8_t)0x40);
    for (int i = 0; i < 6; i++) Wire.write(i < 5 ? pgm_read_byte(FONT + (ch - 32) * 5 + i) : (uint8_t)0);
    if (col == 20) { Wire.write((uint8_t)0); Wire.write((uint8_t)0); }
    Wire.endTransmission();
  }
}
void oledStart() {
  static bool on = false;
  static const uint8_t init[] PROGMEM = {0xAE, 0xD5, 0x80, 0xA8, 0x3F, 0xD3, 0, 0x40, 0x8D, 0x14, 0x20, 0, 0xA1, 0xC8, 0xDA, 0x12, 0x81, 0xCF, 0xD9, 0xF1, 0xDB, 0x40, 0xA4, 0xA6, 0xAF};
  if (on) return;
  on = true; i2cStart(); oledCmd(init, sizeof(init));
  for (uint8_t p = 0; p < 8; p++) oledRow(p, "");
}
void showLine(int n, const char* s) { oledStart(); oledRow((constrain(n, 1, 4) - 1) * 2, s); }
void clearScreen() { oledStart(); for (uint8_t p = 0; p < 8; p++) oledRow(p, ""); }
//@lcd
uint8_t lcdPin[6] = {7, 8, 9, 10, 11, 12};   // RS, E, D4, D5, D6, D7
bool lcdOn = false;
void lcdNibble(uint8_t v) {
  for (int i = 0; i < 4; i++) digitalWrite(lcdPin[i + 2], v >> i & 1);
  digitalWrite(lcdPin[1], HIGH); delayMicroseconds(2); digitalWrite(lcdPin[1], LOW); delayMicroseconds(50);
}
void lcdSend(uint8_t v, bool data) { digitalWrite(lcdPin[0], data); lcdNibble(v >> 4); lcdNibble(v & 15); }
void lcdStart() {   // LCD1602 with four data wires
  if (lcdOn) return;
  lcdOn = true;
  for (int i = 0; i < 6; i++) { pinMode(lcdPin[i], OUTPUT); digitalWrite(lcdPin[i], LOW); }
  delay(50);
  for (int i = 0; i < 3; i++) { lcdNibble(3); delay(5); }
  lcdNibble(2); lcdSend(0x28, 0); lcdSend(0x0C, 0); lcdSend(0x06, 0); lcdSend(0x01, 0); delay(3);
}
void lcdPins(uint8_t rs, uint8_t e, uint8_t d4, uint8_t d5, uint8_t d6, uint8_t d7) {
  const uint8_t p[6] = {rs, e, d4, d5, d6, d7};
  if (memcmp(p, lcdPin, 6)) { memcpy(lcdPin, p, 6); lcdOn = false; }
  lcdStart();
}
void lcdLine(int n, const char* s) {
  lcdStart(); lcdSend(n >= 2 ? 0xC0 : 0x80, 0);
  for (int i = 0; i < 16; i++) {
    uint8_t ch = *s ? (uint8_t)*s++ : ' ';
    if (ch == 0xC2 && *s) ch = (uint8_t)*s++ == 0xB0 ? 0xDF : '?';
    lcdSend(ch, 1);
  }
}
void lcdClear() { lcdStart(); lcdSend(0x01, 0); delay(3); }
//@ring
uint8_t ringPx[36];
#if defined(ARDUINO_ARCH_AVR)
void ringSend(int pin) {   // 16 MHz: 20 clock cycles per bit
  volatile uint8_t* port = portOutputRegister(digitalPinToPort(pin));
  uint8_t mask = digitalPinToBitMask(pin), hi, lo, bits = 8, v = ringPx[0];
  const uint8_t* p = ringPx + 1;
  uint16_t n = sizeof(ringPx);
  cli();
  hi = *port | mask; lo = *port & ~mask;
  asm volatile(
    "1: st %a[port], %[hi]\n nop\n nop\n nop\n sbrs %[v], 7\n st %a[port], %[lo]\n lsl %[v]\n nop\n rjmp .+0\n"
    " st %a[port], %[lo]\n dec %[bits]\n breq 2f\n rjmp .+0\n rjmp .+0\n rjmp 1b\n"
    "2: ldi %[bits], 8\n ld %[v], %a[p]+\n sbiw %[n], 1\n brne 1b\n"
    : [v] "+r" (v), [bits] "+d" (bits), [n] "+w" (n), [p] "+e" (p)
    : [port] "e" (port), [hi] "r" (hi), [lo] "r" (lo));
  sei(); delayMicroseconds(60);
}
#elif defined(ARDUINO_ARCH_ESP32)
void ringSend(int pin) {
  static rmt_data_t d[288];
  static int8_t ready = -1;
  if (ready != pin) { rmtInit(pin, RMT_TX_MODE, RMT_MEM_NUM_BLOCKS_1, 10000000); ready = pin; }
  for (int i = 0; i < 288; i++) {
    bool b = ringPx[i / 8] >> (7 - i % 8) & 1;
    d[i].level0 = 1; d[i].duration0 = b ? 8 : 4; d[i].level1 = 0; d[i].duration1 = b ? 4 : 8;
  }
  rmtWrite(pin, d, 288, RMT_WAIT_FOR_EVER); delayMicroseconds(60);
}
#else
#include <hardware/clocks.h>
void __not_in_flash_func(ringSend)(int pin) {
  uint32_t mhz = clock_get_hz(clk_sys) / 1000000, m = 1u << pin;
  noInterrupts();
  for (unsigned i = 0; i < sizeof(ringPx) * 8; i++) {
    bool b = ringPx[i / 8] >> (7 - i % 8) & 1;
    sio_hw->gpio_set = m; busy_wait_at_least_cycles(mhz * (b ? 500 : 120) / 1000);   // plus about 200 ns for the instructions around it
    sio_hw->gpio_clr = m; busy_wait_at_least_cycles(mhz * (b ? 250 : 600) / 1000);
  }
  interrupts(); delayMicroseconds(60);
}
#endif
void ringPixel(int pin, int i, float hue, float glow) {   // twelve WS2812 lights, 0 means all
  float h = fmod(fmod(hue, 360) + 360, 360) / 60, v = constrain(glow, 0, 100) * 2.55;
  int k = (int)h; float f = h - k;
  uint8_t a = v, q = v * (1 - f), t = v * f, r = 0, g = 0, b = 0;
  switch (k) { case 0: r = a; g = t; break; case 1: r = q; g = a; break; case 2: g = a; b = t; break; case 3: g = q; b = a; break; case 4: r = t; b = a; break; default: r = a; b = q; }
  pinMode(pin, OUTPUT);
  for (int n = 1; n <= 12; n++) if (!i || i == n) { ringPx[n * 3 - 3] = g; ringPx[n * 3 - 2] = r; ringPx[n * 3 - 1] = b; }
  ringSend(pin);
}
//@dht
float dht11(int pin, bool humidity) {
  static float t = 0, h = 0;
  static unsigned long last = 0;
  if (last && millis() - last < 2000) return humidity ? h : t;
  last = millis() | 1;
  uint8_t d[5] = {0, 0, 0, 0, 0};
  pinMode(pin, OUTPUT); digitalWrite(pin, LOW); delay(20);
  pinMode(pin, INPUT_PULLUP); delayMicroseconds(40);
  bool ok = true;
  auto span = [&](int level) { unsigned int n = 0; while (digitalRead(pin) == level) if (++n > 20000) { ok = false; break; } return n; };
  noInterrupts();
  span(LOW); span(HIGH);
  for (int i = 0; i < 40 && ok; i++) { unsigned int lo = span(LOW), hi = span(HIGH); d[i / 8] = d[i / 8] << 1 | (hi > lo); }
  interrupts();
  if (ok && (uint8_t)(d[0] + d[1] + d[2] + d[3]) == d[4]) { h = d[0] + d[1] / 10.0; t = d[2] + (d[3] & 127) / 10.0; if (d[3] & 128) t = -t; }
  return humidity ? h : t;
}
//@waitUs
#if defined(ARDUINO_ARCH_RP2040)
void waitUs(unsigned int us) { busy_wait_us_32(us); }   // delayMicroseconds sleeps here, which never ends while interrupts are off
#else
void waitUs(unsigned int us) { delayMicroseconds(us); }
#endif
//@ds18 waitUs
bool owReset(int pin) { pinMode(pin, OUTPUT); digitalWrite(pin, LOW); waitUs(480); noInterrupts(); pinMode(pin, INPUT_PULLUP); waitUs(70); bool p = !digitalRead(pin); interrupts(); waitUs(410); return p; }
bool owBit(int pin, bool b) {
  noInterrupts(); pinMode(pin, OUTPUT); digitalWrite(pin, LOW); waitUs(3);
  if (b) pinMode(pin, INPUT_PULLUP);
  waitUs(8); bool r = digitalRead(pin); interrupts();
  waitUs(52); pinMode(pin, INPUT_PULLUP); waitUs(4); return r;
}
uint8_t owByte(int pin, uint8_t v) { uint8_t r = 0; for (int i = 0; i < 8; i++) r |= owBit(pin, v >> i & 1) << i; return r; }
float ds18b20(int pin) {
  static float t = 0;
  static unsigned long asked = 0;
  if (asked && millis() - asked < 800) return t;
  if (asked && owReset(pin)) { owByte(pin, 0xCC); owByte(pin, 0xBE); uint8_t lo = owByte(pin, 0xFF), hi = owByte(pin, 0xFF); int16_t v = hi << 8 | lo; if (v != -1) t = v / 16.0; }
  bool first = !asked;
  if (owReset(pin)) { owByte(pin, 0xCC); owByte(pin, 0x44); }
  asked = millis() | 1;
  if (first) { delay(805); return ds18b20(pin); }
  return t;
}
//@watch
/* calls a function whenever a pin changes */
#if defined(ARDUINO_ARCH_AVR)
void (*watchers[2])() = {0, 0};
void pinChanged() { if (watchers[0]) watchers[0](); if (watchers[1]) watchers[1](); }
ISR(PCINT0_vect) { pinChanged(); }
ISR(PCINT1_vect) { pinChanged(); }
ISR(PCINT2_vect) { pinChanged(); }
void watch(int pin, void (*fn)()) {
  if (watchers[0] != fn) { if (!watchers[0]) watchers[0] = fn; else watchers[1] = fn; }
  *digitalPinToPCMSK(pin) |= _BV(digitalPinToPCMSKbit(pin)); *digitalPinToPCICR(pin) |= _BV(digitalPinToPCICRbit(pin));
}
#else
void watch(int pin, void (*fn)()) { attachInterrupt(digitalPinToInterrupt(pin), fn, CHANGE); }
#endif
#ifndef IRAM_ATTR
#define IRAM_ATTR
#endif
//@irrx watch
volatile int16_t irNew = -1;
int8_t irPin = -1;
void IRAM_ATTR irEdge() {   // NEC and Samsung remotes: the time between falling edges carries the bits
  static unsigned long last = 0;
  static uint32_t bits = 0;
  static uint8_t n = 99;
  static bool was = true;
  bool now = digitalRead(irPin);
  if (now == was) return;
  was = now;
  if (now) return;
  unsigned long t = micros(), dt = t - last;
  last = t;
  if (dt > 8000 && dt < 15500) { n = (dt > 10300 && dt < 12300) ? 99 : 0; bits = 0; return; }
  if (n > 31) return;
  if (dt < 800 || dt > 2800) { n = 99; return; }
  bits = bits >> 1 | (dt > 1650 ? 0x80000000UL : 0);
  if (++n == 32) { uint8_t c = bits >> 16, inv = bits >> 24; if ((uint8_t)~c == inv) irNew = c; }
}
float irCode(int pin) {   // the button number, or -1 when nothing new arrived
  if (irPin != pin) { irPin = pin; pinMode(pin, INPUT_PULLUP); watch(pin, irEdge); }
  noInterrupts(); int c = irNew; irNew = -1; interrupts();
  return c;
}
//@irtx waitUs
void irMark(int pin, unsigned int us) {   // 38 kHz bursts
#if defined(ARDUINO_ARCH_AVR)
  const uint8_t half = 8;
#else
  const uint8_t half = 13;
#endif
  for (unsigned int n = us / 26; n; n--) { digitalWrite(pin, HIGH); waitUs(half); digitalWrite(pin, LOW); waitUs(half); }
}
void irSend(int pin, float code) {
  uint8_t c = (uint8_t)(long)code;
  uint32_t v = 0x0000FF00UL | (uint32_t)c << 16 | (uint32_t)(uint8_t)~c << 24;
  irMark(pin, 9000); waitUs(4500);
  for (int i = 0; i < 32; i++) { irMark(pin, 560); waitUs(v >> i & 1 ? 1690 : 560); }
  irMark(pin, 560); delay(40);
}
//@encoder watch
volatile long encSteps = 0;
int8_t encClk = -1, encDt = -1;
void IRAM_ATTR encEdge() {
  static uint8_t was = 3;
  static const int8_t step[16] = {0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0};
  uint8_t now = digitalRead(encClk) << 1 | digitalRead(encDt);
  encSteps += step[was << 2 | now]; was = now;
}
float encoderCount(int clk, int dt) {
  if (encClk != clk || encDt != dt) { encClk = clk; encDt = dt; pinMode(clk, INPUT_PULLUP); pinMode(dt, INPUT_PULLUP); watch(clk, encEdge); watch(dt, encEdge); }
  noInterrupts(); long n = encSteps; interrupts();
  return floor((n + 2) / 4.0);
}
//@rtc i2c
enum { CLOCK_HOUR, CLOCK_MINUTE, CLOCK_SECOND, CLOCK_DAY, CLOCK_MONTH, CLOCK_YEAR, CLOCK_WEEKDAY };
uint8_t bcd(uint8_t v) { return v / 10 * 16 + v % 10; }
float clockValue(uint8_t what) {   // DS1307 or DS3231. Weekday 1 is Sunday
  static const uint8_t reg[7] = {2, 1, 0, 4, 5, 6, 3}, mask[7] = {0x3F, 0x7F, 0x7F, 0x3F, 0x1F, 0xFF, 0x07};
  uint8_t v;
  if (!i2cGet(0x68, reg[what], &v, 1)) return 0;
  v &= mask[what]; v = (v >> 4) * 10 + (v & 15);
  return what == CLOCK_YEAR ? 2000 + v : v;
}
void clockSet(int y, int mo, int d, int wd, int h, int mi, int s, uint8_t stamp) {   // only once for each flash
  uint8_t old;
  if (!i2cGet(0x68, 8, &old, 1) || old == stamp) return;
  const uint8_t v[7] = {bcd(s), bcd(mi), bcd(h), (uint8_t)wd, bcd(d), bcd(mo), bcd(y % 100)};
  for (uint8_t i = 0; i < 7; i++) i2cPut(0x68, i, v[i]);
  i2cPut(0x68, 8, stamp);
}
//@keypad
int keypadHeld(const uint8_t* p) {   // rows on the first four pins, columns on the last four
  static const int8_t key[16] = {1, 2, 3, 10, 4, 5, 6, 11, 7, 8, 9, 12, 14, 0, 15, 13};
  for (int c = 4; c < 8; c++) pinMode(p[c], INPUT_PULLUP);
  int got = -1;
  for (int r = 0; r < 4; r++) {
    pinMode(p[r], OUTPUT); digitalWrite(p[r], LOW); delayMicroseconds(10);
    for (int c = 0; c < 4; c++) if (!digitalRead(p[c + 4])) got = key[r * 4 + c];
    pinMode(p[r], INPUT);
  }
  return got;
}
int keypadPress(const uint8_t* p) {   // each press once: 0-9, A-D are 10-13, * is 14, # is 15, none is -1
  static int was = -1;
  static unsigned long at = 0;
  int k = keypadHeld(p);
  if (k == was || millis() - at < 25) return -1;
  was = k; at = millis();
  return k;
}
//@radio
#if defined(ARDUINO_ARCH_ESP32)
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
struct RadioWord { uint32_t name; float value; };
RadioWord heard[8];
uint32_t radioName(const char* s) { uint32_t h = 2166136261u; while (*s) h = (h ^ (uint8_t)*s++) * 16777619u; return h; }
void radioHear(const void*, const uint8_t* d, int n) {
  RadioWord w;
  if (n != sizeof(w)) return;
  memcpy(&w, d, sizeof(w));
  for (auto& q : heard) if (!q.name || q.name == w.name) { q = w; return; }
}
void radioStart() {   // ESP-NOW broadcast, no router needed
  static bool on = false;
  if (on) return;
  on = true; WiFi.mode(WIFI_STA); esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE); esp_now_init(); esp_now_register_recv_cb((esp_now_recv_cb_t)radioHear);
  esp_now_peer_info_t p = {}; memset(p.peer_addr, 0xFF, 6); p.channel = 1; esp_now_add_peer(&p);
}
void radioSend(uint32_t name, float v) { radioStart(); RadioWord w = {name, v}; uint8_t all[6]; memset(all, 0xFF, 6); esp_now_send(all, (uint8_t*)&w, sizeof(w)); }
float radioValue(uint32_t name) { radioStart(); for (auto& q : heard) if (q.name == name) return q.value; return 0; }
#endif
//@end
