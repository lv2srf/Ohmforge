# Ohmforge

Build circuits and robots from microprocessors, sensors, wires, servos and motors. Everything is simulated, so you can program it, run it and watch it work.

## Play

Open `Ohmforge.html` in Chrome, Edge or another current browser. That one file is the whole game. There is nothing to install, and you can copy it to a USB stick or another computer.

Start with **Academy**. Lesson 1 takes about three minutes. Each lesson highlights what to drag and where to drop it. **Show me** does the step for you. Closing the guide keeps your project open, and **Show lesson guide** brings it back.

| Area | What you do there |
| --- | --- |
| Academy | 12 guided lessons, from a first LED to a walking robot, and a short lab for each of the 37 modules in the Elegoo sensor kit |
| Circuit lab | Drag parts onto the bench, wire pin to pin, program with blocks |
| Robot bay | Snap frames, motors, servos and sensors together, wire them, program them, test drive |
| Missions | 12 circuit and 8 robot challenges, up to three stars each |
| Projects | Your saved work, 22 example circuits, 37 sensor kit examples, export and import |
| Parts library | What every part does and how to connect it |

## Boards

| Board | In the game | On real hardware |
| --- | --- | --- |
| Elegoo Uno R3 | 5 V, analog 0 to 1023, light on D13 | Flash over USB |
| ESP32-S3 | 3.3 V, radio, analog 0 to 4095, colour light on IO48 | Flash over USB |
| Raspberry Pi Pico | 3.3 V, analog 0 to 4095, light on GP25 | Save one file to it the first time, then flash over USB |
| Nova-8, Nova-32, Nova-Tiny | Practice boards | Nova-8 programs run on an Uno. The others exist only in the game |

## Put a program on a real board

You need Chrome, Edge or Opera on a computer. Firefox and Safari cannot talk to USB ports.

1. Open a circuit that has an Uno, an ESP32-S3 or a Pico, and press **Flash**.
2. Plug the board in, press **Flash** in the dialog and choose its port.
3. The first time takes about a minute on an ESP32-S3 and about ten seconds on an Uno, because the game also writes its runtime. After that only your program is sent.
4. Text and graphs from the board appear in the same dialog.

**Pico, the first time:** hold BOOTSEL while you plug it in. Press **Save to Pico drive** and save the file on the drive called RPI-RP2. After that, **Flash** works without the button.

**Good to know**

- Flashing replaces the program that is on the board.
- Wire the real parts exactly as on the bench. The dialog lists anything that behaves differently on real hardware.
- On Linux, your user must be in the group `dialout` to open serial ports.
- Close the Arduino IDE's serial monitor first. Only one program can use a port.
- **C++ sketch** shows the same program for the Arduino IDE. It needs no extra libraries, except Servo on the Uno and Pico.
- Robots from the Robot bay run only in the game.

## Elegoo 37 Sensor Kit V2.0

All 37 modules are in the parts list, in the order of the kit's manual, and wired the same way. Each has a lab in the Academy, an example in Projects and blocks for its readings. Move the sliders, or press and turn the module itself, while the circuit runs. The infrared remote is a separate part.

## Sound, numbers and movement

| Part | Circuit lab | Robot bay |
| --- | --- | --- |
| Amplifier | Enlarges a signal from a pin or a sensor. Drives the loudspeaker | Makes speakers and buzzers louder. Needs no port |
| Seven segment display | One digit wired bar by bar, or four digits on two wires | Four digits on one port |
| Buzzer | **Buzzer** plays notes. **Buzzer module** beeps while its pin is HIGH | One steady tone, on or off |
| Accelerometer | Tilt, movement and shaking. Drag it while it runs | Feels how the part it sits on moves |

Try the examples **Digit counter**, **Stopwatch**, **Tilt alarm** and **Loud doorbell** in Projects.

## Controls

**Circuit lab**

- Drag from one gold pin to another to add a wire. Clicking one pin and then the other also works.
- `R` rotates, `Delete` removes, `Ctrl+Z` undoes, `Ctrl+Y` redoes, `Ctrl+D` duplicates, `Space` runs or stops.
- The mouse wheel zooms. Drag empty space to pan.

**Robot bay**

- Drag parts onto the glowing mounts. **Mirror** adds a part to both sides.
- Drag empty space to orbit. The mouse wheel zooms.
- Test drive: arrow keys or `WASD` drive, `Q` and `E` lift, `J` `K` `L` are buttons A, B, C, and `C` changes the camera.

## Voice

Lessons are read aloud with the browser's built-in speech engine (the Web Speech API). Choose the voice and speed in **Settings**. Every spoken line is also on screen. In Chrome, voices named "Google" are online voices, so the lesson text is sent to Google to be spoken. Pick another voice to keep it on your computer.

## Saved work

Projects and progress are stored in the browser, on this computer. Use **Export** in Projects to back one up or move it.

## If it runs slowly

The game lowers its own graphics detail to stay smooth. You can also set the detail in **Settings**. If the browser has no 3D support, the game switches to a simpler renderer. Add `?soft` to the address to force that renderer.

## Change the game

The source is in `src/`. After editing, run:

```
python3 build.py              # joins src/ into Ohmforge.html
python3 tests/test_logic.py   # electronics, programs, robots, missions
python3 tests/test_kit.py     # new boards and all 37 kit modules
python3 tests/test_flash.py   # the Flash dialog with stand-ins for the three boards
python3 tests/test_ui.py      # real mouse and keyboard, every lesson and screen
python3 tests/test_extra.py   # frame rate, voice, window sizes
```

The tests need Python 3 and Google Chrome, and nothing else.

`firmware/` holds the runtime that the game writes to real boards. It reads the program that the game makes from your blocks. After changing it, run `python3 firmware/build.py` and then `python3 build.py`. That needs `arduino-cli` with the cores `arduino:avr`, `esp32:esp32` and `rp2040:rp2040`. The licences of the code inside the runtime are in `firmware/NOTICE.txt`.
