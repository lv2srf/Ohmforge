# Ohmforge

Build circuits and robots from microprocessors, sensors, wires, servos and motors. Everything is simulated, so you can program it, run it and watch it work.

## Play

Open `Ohmforge.html` in Chrome, Edge or another current browser. That one file is the whole game. There is nothing to install, and you can copy it to a USB stick or another computer.

Start with **Academy**. Lesson 1 takes about three minutes. Each lesson highlights what to drag and where to drop it. **Show me** does the step for you. Closing the guide keeps your project open, and **Show lesson guide** brings it back.

| Area | What you do there |
| --- | --- |
| Academy | 11 guided lessons, from a first LED to a walking robot |
| Circuit lab | Drag parts onto the bench, wire pin to pin, program with blocks |
| Robot bay | Snap frames, motors, servos and sensors together, wire them, program them, test drive |
| Missions | 12 circuit and 8 robot challenges, up to three stars each |
| Projects | Your saved work, 22 example circuits, export and import |
| Parts library | What every part does and how to connect it |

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
python3 tests/test_ui.py      # real mouse and keyboard, every lesson and screen
python3 tests/test_extra.py   # frame rate, voice, window sizes
```

The tests need Python 3 and Google Chrome, and nothing else.
