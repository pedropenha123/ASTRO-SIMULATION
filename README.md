# Astro Simulation

**English** · [Português](README.pt-BR.md)

A platform to build, program, simulate and analyze robots for the Brazilian Robotics Olympiad (OBR, *Olimpíada Brasileira de Robótica*), made by **Astrogenius Robotics Team** for the LEGO SPIKE Prime hub and MATRIX sensors. It runs entirely in the browser, with no server and nothing to install.

> **A simulation is not the competition.** Everything the program shows comes from a simulation model. Real-robot data only enters when you import a CSV, and it always carries its own label. Simulator scores and times are configurable and are **not the official OBR rules**. This project is not affiliated with the OBR organization.

> The interface is currently in Brazilian Portuguese (English and Spanish are on the roadmap). The module names below are written as they appear in the app, followed by an English translation.

## What you can do

| Group | Module | What it does |
|---|---|---|
| Project | **Montar** (Build) | Edits the robot in 2D and 3D: ready-made chassis, chassis shape, parts, chamfered noses with an editable side profile, a side view with a test ramp, and a check against the build rules. |
| | **Programar e testar** (Program and test) | Drag-and-drop block programming, with examples, undo, and warnings when the program asks for a sensor the robot does not have. |
| | **Pista** (Track) | 2D simulator with tiles, ramps, speed bumps, obstacles, gaps and green markers, plus a track editor. |
| | **Código SPIKE** (SPIKE code) | Generates the Python program for the SPIKE 3 app, the port table, the parts list, the 3D model (STL) and the chassis template (SVG). |
| Simulation | **Competição** (Competition) | A full run with a timer, scoring, penalties and several rounds, with configurable rules. |
| | **Replay** | Plays back a recorded run: position, motors, sensors, running block and events. |
| | **Editor de desafios** (Challenge editor) | Creates challenges with a scenario, obstacles, victims, physics, noise and pass criteria. |
| Labs | **Sensores** (Sensors) | A bench to see what each sensor reads in real time, with or without noise. |
| | **Eletrônica** (Electronics) | Hub wiring diagram and a check based on general rules (ports, repeated I²C addresses). |
| Study | **Academia** (Academy) | Challenges and exercises on logic and navigation, in blocks, JavaScript and Python, tested in the simulator. |
| | **Analisador de código** (Code analyzer) | Points out errors, warnings and suggestions in blocks, JavaScript and Python. |
| Analysis | **Diagnóstico e física** (Diagnostics and physics) | Tests the assembled robot with the chosen physics engine. |
| | **Desempenho** (Performance) | Run history, comparison between runs, and import of real runs from CSV. |
| Help | **Assistente técnico** (Technical assistant) | Project diagnosis and explanations of robotics concepts, using rules written into the program. Only inside Claude is there an optional "Ask Claude" button. |

## How to use

1. Run `npm install` and `npm run construir` (see below), or ask the team for the ready-made file.
2. Open `dist/Astro Simulation.html` in your browser. It works offline.
3. The project is saved in your browser. Use **Salvar projeto** (Save project) to download a file and **Abrir projeto** (Open project) to come back to it.

## For developers

You need Node 22 or newer (tested with 22). The browser tests use Python with the Playwright library (`pip install playwright` and `playwright install chromium`).

```
npm install          # esbuild
npm run construir    # build: creates dist/astro-simulation.html and dist/Astro Simulation.html
npm run verificar    # check layers, cycles and imports
npm run testar       # simulation and code tests, no browser
npm run testar:tudo  # also runs the browser tests
npm run pronto       # verificar + construir + testar:tudo
```

The code is split into small modules in five layers (`nucleo`, `dominio`, `simulacao`, `servicos`, `ui`). Each layer only sees the ones below it, and a tool checks that. Read [`ARQUITETURA.md`](ARQUITETURA.md) (in Portuguese) before changing anything, and use [`MAPA-DO-CODIGO.md`](MAPA-DO-CODIGO.md) to find each file.

## Known limits

- The simulator is a model. Its physics was tuned to give coherent results and has not been calibrated with measurements from a real robot.
- The generated Python code has never been tested on a real SPIKE Prime hub. It is generated and analyzed, but not run in the browser.
- The electrical check follows general rules. It does not replace the sensors' datasheets.
- Inside claude.ai, `.py` files cannot be downloaded and come out as `.txt`.
- Three screens are still over 350 lines (Montar, Desafios and Blocos).

## Roadmap

The roadmap shows what already exists and what the team plans to do. Items have no dates. Check them off as you go.

### Done

- [x] 2D and 3D robot building, ready-made chassis, chamfered noses editable from the side, and ramp view
- [x] Block programming and Python code generation for SPIKE Prime
- [x] Track with ramps, speed bumps, obstacles, gaps and green markers, with an editor
- [x] Competition simulator, replay, challenge editor and performance history
- [x] Sensor lab, electronics workshop, diagnostics and physics
- [x] Programming academy (blocks, JavaScript and Python) and code analyzer
- [x] Rule-based technical assistant, with an optional question to Claude
- [x] Five-layer architecture, with automatic checks and simulation and browser tests

### Next

- [ ] Test the generated code on a real SPIKE Prime hub and adjust the calibration values in the code (wheel diameter, turn lead, motor direction)
- [ ] Check the default scores and penalties against the OBR rules for the current edition, and show the edition in the program
- [ ] Split the three screens over 350 lines into smaller files
- [ ] Make the Track panel use the maximum time set in the rules, instead of a fixed 5:00
- [ ] In the Academy, hide the physics and noise fields when a custom challenge already defines them
- [ ] Review the Academy, Code analyzer and Challenge editor screens on mobile and in the dark theme

### Later

- [ ] Calibrate the physics with real data: compare the simulated curve with a real-robot CSV and adjust friction and acceleration
- [ ] Run a subset of Python in the simulator, to test the generated code without going through the hub
- [ ] More practice tracks inspired by the competition tasks, and more challenges and exercises in the Academy
- [ ] Replay with two runs side by side
- [ ] Export the performance report as PDF
- [ ] More parts and motor and sensor models in the Build module

### Ideas to evaluate

- [ ] An online demo of the program (for example, GitHub Pages)
- [ ] An installable version to use offline on a phone or tablet
- [ ] Interface in English and Spanish
- [ ] Accessibility review, with full keyboard navigation

## Contributing

1. Make your changes inside `src/`, in the right layer (see "Como acrescentar coisas", *how to add things*, in `ARQUITETURA.md`).
2. Run `npm run pronto`. The simulation tests must give the same numbers as before, unless the change is in the simulation itself.
3. If you add a new file or function, run `npm run mapa` to update `MAPA-DO-CODIGO.md`.

## Team and license

Made by **Astrogenius Robotics Team**. The license has not been defined yet: add a `LICENSE` file before opening the code to third parties.
