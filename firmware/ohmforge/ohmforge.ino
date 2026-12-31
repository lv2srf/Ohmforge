/* Ohmforge runtime. The game writes this once to a board, together with a compact form of your blocks.
   Build it with firmware/build.py. The numbers in enum Op must match OPS in src/08a_flash.js. */
#include "drivers.h"

#if defined(ARDUINO_ARCH_AVR)
const uint16_t PROGRAM = 0x6C00;   // the last 4.5 KB below the bootloader
uint8_t rd(uint16_t a) { return pgm_read_byte(PROGRAM + a); }
#define BOARD "uno"
#define STACK 20
#define VARS 32
#elif defined(ARDUINO_ARCH_ESP32)
#include <esp_partition.h>
uint8_t code[32768];
uint8_t rd(uint16_t a) { return a < sizeof(code) ? code[a] : 0; }
#define BOARD "esp32s3"
#define STACK 64
#define VARS 64
#else
#include <hardware/flash.h>
const uint32_t PROGRAM = 0x100000;   // one megabyte into the flash chip
uint8_t rd(uint16_t a) { return ((const uint8_t*)(XIP_BASE + PROGRAM))[a]; }
#define BOARD "pico"
#define STACK 64
#define VARS 64
#endif

enum Op : uint8_t { END, K8, K16, KF, LD, ST, ADDV, ADD, SUB, MUL, DIV, MOD, MIN, MAX, LT, GT, EQ, LE, GE, NE, AND, OR, NOT, MAP, LIM, ABS, RND, MS,
  JMP, JZ, REP, WAIT, TCLR, TLIT, TNUM, TDEC, TBOOL, PRINT, PLOT, PINM, DW, PWM, TOG, DR, BTN, AR, APCT, SERVO, HB, DIST, TMP, NTC, ACC, DIG, SEG4, OLED, OCLR, TONE, RING,
  DHT, DS18, IRTX, IRRX, ENC, RTC, RTCSET, LCDP, LCDT, LCDC, KEY, KEYIS, RTX, RRX };

double st[STACK], var[VARS];
uint8_t sp = 0;
uint16_t pc = 0, loopAt = 0, size = 0;
char line[84];
uint8_t len = 0;
uint32_t born = 0;

void out(const char* s) {
#if defined(ARDUINO_ARCH_ESP32)
  Serial0.println(s);      // the USB port marked UART
  if (Serial) Serial.println(s);   // the USB port marked USB
#else
  Serial.println(s);
#endif
}
void put(char c) { if (len < sizeof(line) - 1) { line[len++] = c; line[len] = 0; } }
void putNum(double v, uint8_t dec, bool trim) {
  if (isnan(v) || fabs(v) > 2e9) { for (const char* s = "big"; *s; s++) put(*s); return; }
  uint32_t scale = 1;
  for (uint8_t i = 0; i < dec; i++) scale *= 10;
  bool neg = v < 0;
  if (neg) v = -v;
  uint32_t whole = (uint32_t)v, frac = (uint32_t)((v - whole) * scale + 0.5);
  if (frac >= scale) { whole++; frac = 0; }
  if (neg && (whole || frac)) put('-');
  char b[11]; uint8_t n = 0;
  do { b[n++] = '0' + whole % 10; whole /= 10; } while (whole);
  while (n) put(b[--n]);
  if (trim) while (dec && frac % 10 == 0) { frac /= 10; dec--; }
  if (!dec) return;
  put('.');
  for (n = 0; n < dec; n++) { b[n] = '0' + frac % 10; frac /= 10; }
  while (n) put(b[--n]);
}
uint8_t b8() { return rd(pc++); }
uint16_t b16() { uint8_t lo = b8(); return lo | (uint16_t)b8() << 8; }
double pop() { return sp ? st[--sp] : 0; }
void push(double v) { if (sp < STACK) st[sp++] = v; }

void setPin(uint8_t p, bool on) {
#if defined(ARDUINO_ARCH_ESP32)
  if (p == 48) { setLed48(on); return; }
#endif
  if (p == tonePin) play(p, 0);
  digitalWrite(p, on);
}
void readPins(uint8_t* p, uint8_t n) { while (n--) *p++ = b8(); }

/* the game sends byte 5 to ask who is there */
void hello() { out("#ohmforge " BOARD " 1"); if (!size) out("#no program"); }

#if defined(ARDUINO_ARCH_RP2040)
/* a new program can arrive over the serial port: 01 'O' 'H' 'M', length (2 bytes), data, sum (2 bytes) */
uint8_t rx[4608];
uint16_t rxn = 0;
unsigned long rxAt = 0;
void listen() {
  while (Serial.available()) {
    uint8_t c = Serial.read();
    if (rxn && millis() - rxAt > 1500) rxn = 0;
    rxAt = millis();
    if (!rxn && c == 5) { hello(); continue; }
    static const uint8_t head[4] = {1, 'O', 'H', 'M'};
    if (rxn < 4) { if (c == head[rxn]) rx[rxn++] = c; else rxn = c == 1; continue; }
    if (rxn < sizeof(rx)) rx[rxn++] = c;
    if (rxn < 6) continue;
    uint16_t n = rx[4] | rx[5] << 8;
    if (n > sizeof(rx) - 8) { rxn = 0; out("#err size"); continue; }
    if (rxn < n + 8) continue;
    uint16_t sum = 0;
    for (uint16_t i = 0; i < n; i++) sum += rx[6 + i];
    rxn = 0;
    if (sum != (rx[6 + n] | rx[7 + n] << 8)) { out("#err sum"); continue; }
    static uint8_t page[4096];
    memset(page, 0xFF, sizeof(page)); memcpy(page, rx + 6, min((int)n, 4096));
    noInterrupts();
    flash_range_erase(PROGRAM, 4096); flash_range_program(PROGRAM, page, 4096);
    interrupts();
    out("#saved"); Serial.flush(); delay(120);
    rp2040.reboot();
  }
}
#else
void listen() {
  if (Serial.available() && Serial.read() == 5) hello();
#if defined(ARDUINO_ARCH_ESP32)
  if (Serial0.available() && Serial0.read() == 5) hello();
#endif
}
#endif

void pause(double ms) {
  unsigned long t = millis();
  while (millis() - t < ms) { listen(); if (ms - (millis() - t) > 2) delay(1); else yield(); }
}

void start() {   // reads the program header: "OHM1", length, start of the loop, variables, time
#if defined(ARDUINO_ARCH_ESP32)
  const esp_partition_t* p = esp_partition_find_first(ESP_PARTITION_TYPE_DATA, ESP_PARTITION_SUBTYPE_DATA_SPIFFS, NULL);
  if (p) esp_partition_read(p, 0, code, sizeof(code));
#endif
  if (rd(0) != 'O' || rd(1) != 'H' || rd(2) != 'M' || rd(3) != '1') return;
  size = rd(4) | rd(5) << 8;
  uint16_t sum = 0;
  for (uint16_t i = 8; i < size; i++) sum += rd(i);
  if (sum != (rd(6) | rd(7) << 8)) { size = 0; return; }
  loopAt = rd(8) | rd(9) << 8;
  pc = 16;
}

void setup() {
  Serial.begin(115200);
#if defined(ARDUINO_ARCH_ESP32)
  Serial0.begin(115200); Serial.setTxTimeoutMs(5);
#elif defined(ARDUINO_ARCH_RP2040)
  analogReadResolution(12); analogWriteRange(255);
#endif
  start();
  delay(20);
  hello();
  randomSeed(micros() ^ analogRead(A0));
}

void step() {
  uint8_t op = b8(), p, q;
  double a, b;
  switch (op) {
    case END: pc = loopAt; sp = 0; listen(); { static uint8_t k = 0; if (!++k) delay(1); } break;
    case K8: push((int8_t)b8()); break;
    case K16: push((int16_t)b16()); break;
    case KF: { union { float f; uint8_t b[4]; } u; for (p = 0; p < 4; p++) u.b[p] = b8(); push(u.f); } break;
    case LD: push(var[b8() % VARS]); break;
    case ST: p = b8(); var[p % VARS] = pop(); break;
    case ADDV: p = b8(); var[p % VARS] += pop(); break;
    case ADD: case SUB: case MUL: case DIV: case MOD: case MIN: case MAX: case LT: case GT: case EQ: case LE: case GE: case NE: case AND: case OR: {
      b = pop(); a = pop();
      double r = 0; bool same = fabs(a - b) <= 1e-6 * (1 + fabs(a));
      switch (op) {
        case ADD: r = a + b; break; case SUB: r = a - b; break; case MUL: r = a * b; break; case DIV: r = b ? a / b : 0; break;
        case MOD: r = modf2(a, b); break; case MIN: r = a < b ? a : b; break; case MAX: r = a > b ? a : b; break;
        case LT: r = a < b; break; case GT: r = a > b; break; case EQ: r = same; break; case NE: r = !same; break;
        case LE: r = a <= b; break; case GE: r = a >= b; break; case AND: r = a && b; break; case OR: r = a || b; break;
      }
      push(r);
    } break;
    case NOT: push(!pop()); break;
    case MAP: { double d = pop(), c = pop(); b = pop(); a = pop(); push(mapf(pop(), a, b, c, d)); } break;
    case LIM: { b = pop(); a = pop(); double v = pop(), lo = a < b ? a : b, hi = a < b ? b : a; push(v < lo ? lo : v > hi ? hi : v); } break;
    case ABS: push(fabs(pop())); break;
    case RND: { b = pop(); a = pop(); if (a > b) { double t = a; a = b; b = t; } push(floor(a + random(0, (long)(b - a) + 1))); } break;
    case MS: push(millis()); break;
    case JMP: pc = b16(); listen(); break;
    case JZ: { uint16_t to = b16(); if (!pop()) pc = to; } break;
    case REP: { uint16_t to = b16(); if (sp && st[sp - 1] >= 1) st[sp - 1] -= 1; else { pop(); pc = to; } } break;
    case WAIT: pause(pop()); break;
    case TCLR: len = 0; line[0] = 0; break;
    case TLIT: p = b8(); while (p--) put(b8()); break;
    case TNUM: putNum(pop(), 2, true); break;
    case TDEC: { a = pop(); p = constrain(a + 0.5, 0, 4); putNum(pop(), p, false); } break;
    case TBOOL: { const char* s = pop() ? "true" : "false"; while (*s) put(*s++); } break;
    case PRINT: out(line); break;
    case PLOT: putNum(pop(), 2, true); out(line); break;
    case PINM: p = b8(); q = b8();
#if defined(ARDUINO_ARCH_ESP32)
      if (p == 48 && q == 1) break;
#endif
      pinMode(p, q == 1 ? OUTPUT : q == 2 ? INPUT_PULLUP : INPUT); break;
    case DW: p = b8(); setPin(p, pop()); break;
    case PWM: p = b8();
#if defined(ARDUINO_ARCH_ESP32)
      if (p == 48) { setLed48(pop() / 100); break; }
#endif
      if (p == tonePin) play(p, 0);
      analogWrite(p, pct(pop())); break;
    case TOG: p = b8();
#if defined(ARDUINO_ARCH_ESP32)
      if (p == 48) { setLed48(!led48); break; }
#endif
      digitalWrite(p, !digitalRead(p)); break;
    case DR: push(digitalRead(b8())); break;
    case BTN: push(!digitalRead(b8())); break;
    case AR: push(analogRead(b8())); break;
    case APCT: push(analogRead(b8()) * 100.0 / ADC_TOP); break;
    case SERVO: p = b8(); turnServo(p, pop()); break;
    case HB: p = b8(); q = b8(); motor(p, q, pop()); break;
    case DIST: p = b8(); q = b8(); push(distanceCm(p, q)); break;
    case TMP: push(temperatureC(b8())); break;
    case NTC: push(thermistorC(b8())); break;
    case ACC: p = b8(); q = b8(); push(motionSensor(p, q)); break;
    case DIG: { uint8_t k[7]; readPins(k, 7); showDigit(k, pop()); } break;
    case SEG4: p = b8(); q = b8(); showNumber(p, q, pop()); break;
    case OLED: showLine((int)pop(), line); break;
    case OCLR: clearScreen(); break;
    case TONE: p = b8(); play(p, pop()); break;
    case RING: { p = b8(); double g = pop(), h = pop(); ringPixel(p, (int)(pop() + 0.5), h, g); } break;
    case DHT: p = b8(); q = b8(); push(dht11(p, q)); break;
    case DS18: push(ds18b20(b8())); break;
    case IRTX: p = b8(); irSend(p, pop()); break;
    case IRRX: push(irCode(b8())); break;
    case ENC: p = b8(); q = b8(); push(encoderCount(p, q)); break;
    case RTC: push(clockValue(b8())); break;
    case RTCSET: { uint8_t t[8]; readPins(t, 8); clockSet(2000 + t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7]); } break;
    case LCDP: { uint8_t k[6]; readPins(k, 6); lcdPins(k[0], k[1], k[2], k[3], k[4], k[5]); } break;
    case LCDT: lcdLine((int)pop(), line); break;
    case LCDC: lcdClear(); break;
    case KEY: { uint8_t k[8]; readPins(k, 8); push(keypadPress(k)); } break;
    case KEYIS: { uint8_t k[8]; readPins(k, 8); p = b8(); push(keypadHeld(k) == p); } break;
    case RTX: case RRX: { uint32_t n = b16(); n |= (uint32_t)b16() << 16; if (op == RTX) a = pop();
#if defined(ARDUINO_ARCH_ESP32)
      if (op == RTX) radioSend(n, a); else push(radioValue(n));
#else
      if (op == RRX) push(0);
#endif
    } break;
    default: size = 0;
  }
}

void loop() {
  listen();
  if (size && pc < size) step();
  else if (size) { size = 0; }
  else delay(1);
}
