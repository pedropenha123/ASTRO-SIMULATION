# Astro Simulation

**English** · [Português](astro-simulation/README.pt-BR.md)

A platform to build, program, simulate and analyze robots for the Brazilian Robotics Olympiad (OBR, *Olimpíada Brasileira de Robótica*), made by **Astrogenius Robotics Team** for the LEGO SPIKE Prime hub and MATRIX sensors. It runs entirely in the browser, with no server and nothing to install.

> **A simulation is not the competition.** Everything the program shows comes from a simulation model. Real-robot data only enters when you import a CSV, and it always carries its own label. Simulator scores and times are configurable and are **not the official OBR rules**. This project is not affiliated with the OBR organization.

> The interface is currently in Brazilian Portuguese (English and Spanish are on the roadmap). The module names below are written as they appear in the app, followed by an English translation.

## What you can do

| Group | Module | What it does |
|---|---|---|
| Project | **Montar** (Build) | Edits the robot in 2D and 3D: ready-made chassis, chassis shape, parts, chamfered noses with an editable side profile, a side view with a test ramp, a check against the build rules, and a weight box (the sum of the weights you enter per part and the weight measured on a scale). |
| | **Programar e testar** (Program and test) | Drag-and-drop block programming, with examples, undo, and warnings when the program asks for a sensor the robot does not have. |
| | **Pista** (Track) | 2D simulator with tiles, ramps, speed bumps, obstacles, gaps and green markers, plus a track editor. |
| | **Importar do scanner** (Import from scanner) | Brings a 3D car or track into the project. The car comes from a scanner file (STL, OBJ, PLY or GLB) or from two photos (top and side); the track comes from a 3D file with relief. It shows the measurements and warnings before applying. An imported track works in the simulator with its relief and, if the file has color, with its line and markers. For a car from a file, the program looks for the wheels (and the support ball) in the side silhouette and offers a button to place them in Build. |
| | **Código SPIKE** (SPIKE code) | Generates the Python program for the SPIKE 3 app, the port table, the parts list, the 3D model (STL) and the chassis template (SVG). |
| Simulation | **Competição** (Competition) | A full run with a timer, scoring, penalties and several rounds, with configurable rules, an "OBR 2026" preset and a table that checks each rule against the manual. |
| | **Replay** | Plays back a recorded run: position, motors, sensors, running block and events. It can also put two runs side by side on the same clock, with the trajectories overlaid, the point where they separate and what changed between them (robot, program, physics, rules). |
| | **Outras competições** (Other competitions) | Summarizes what WRO RoboMission, FLL Challenge and RoboCupJunior Rescue Line ask for, with the document, version and reading date. It checks the robot against each one's limits, applies the round time and creates an empty arena the size of the table (WRO and FLL). It says item by item what the simulator does and does not do. |
| | **Editor de desafios** (Challenge editor) | Creates challenges with a scenario, obstacles, victims, physics, noise and pass criteria. |
| Class | **Sala de aula** (Classroom) | The teacher opens a room with a 6-digit PIN and sets a challenge with a delivery deadline and a simulator round time. Students join with the PIN, work on the challenge and deliver. Before delivering, an OBR inspection checks the robot and the program and shows on screen what is missing. The teacher sees a table of students (no ranking), exports a CSV and downloads each student's project. It works live through the hosted link, or by file when people cannot open the link. |
| Labs | **Sensores** (Sensors) | A bench to see what each sensor reads in real time, with or without noise. |
| | **Eletrônica** (Electronics) | Hub wiring diagram and a check based on general rules (ports, repeated I²C addresses). |
| Study | **Academia** (Academy) | Challenges and exercises on logic and navigation, in blocks, JavaScript and Python, tested in the simulator. The Python guide lists what runs in the simulator and what does not. |
| | **Analisador de código** (Code analyzer) | Points out errors, warnings and suggestions in blocks, JavaScript and Python. |
| Analysis | **Diagnóstico e física** (Diagnostics and physics) | Tests the assembled robot with the chosen physics engine. |
| | **Desempenho** (Performance) | Run history, comparison between runs, import of real runs from CSV, and a PDF report (simulated and real data in separate sections). |
| Help | **Assistente técnico** (Technical assistant) | Project diagnosis and explanations of robotics concepts, using rules written into the program. Only inside Claude is there an optional "Ask Claude" button. |

## How to use

1. Run `npm install` and `npm run construir` (see below), or ask the team for the ready-made file.
2. Open `dist/Astro Simulation.html` in your browser. It works offline.
3. The project is saved in your browser. Use **Salvar projeto** (Save project) to download a file and **Abrir projeto** (Open project) to come back to it.

### Publishing a GitHub Pages page

So the team can open the program from a link, without downloading anything:
1. In the project folder, run `npm run pagina`. It builds the program and writes `docs/index.html` (and `docs/.nojekyll`) next to the project folder, at the root of the repository.
2. Upload the `docs` folder to GitHub.
3. On GitHub: **Settings**, **Pages**, **Deploy from a branch**, branch `main`, folder `/docs`, **Save**. The address shows up there in a few minutes, as `https://<user>.github.io/<repository>/`.

On the GitHub Pages page only the file-based classroom works. The live classroom depends on the Astro Simulation link inside Claude. After changing the program, run `npm run pagina` again and upload the new `docs/index.html`.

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

The code is split into small modules in five layers (`nucleo`, `dominio`, `simulacao`, `servicos`, `ui`). Each layer only sees the ones below it, and a tool checks that. Read [`ARQUITETURA.md`](astro-simulation/ARQUITETURA.md) (in Portuguese) before changing anything, and use [`MAPA-DO-CODIGO.md`](astro-simulation/MAPA-DO-CODIGO.md) to find each file.

## Known limits

- The simulator is a model. Its physics was tuned to give coherent results and has not been calibrated with measurements from a real robot.
- The generated Python code has never been tested on a real SPIKE Prime hub. The simulator runs a subset of Python (no `with`, `yield`, decorators, sets or `**kwargs`; `int` and `float` are not told apart, so `print(4/2)` shows `2`). Passing in the simulator does not prove the code works on the hub.
- The "OBR 2026" preset follows the Regional/State manual read on 19/12/2026 (https://obr.robocup.org.br/documentos-e-manuais/). Four items are not simulated (see-saw, passage, advance after the third attempt, surprise challenge), two are marked "to confirm", and only one rescue area exists. The national-phase manual was not read.
- The PDF reports are drawn by the program itself: the black track line is not redrawn in the trajectory plots, and the logo is not included.
- The electrical check follows general rules. It does not replace the sensors' datasheets.
- Inside claude.ai, `.py` files cannot be downloaded and come out as `.txt`.
- **Classroom, live mode.** It runs on the database of the hosted link, which only works when each person opens the link signed in to Claude, with access given by the owner in Share (teachers as Editor, students as Contributor). Claude accounts are for adults, so students under 18 will usually use file mode. The live mode was tested only against a simulated database that imitates the access rules, not against real sharing.
- **Classroom, file mode.** There is no real-time view: the teacher passes the challenge code, each student returns a delivery file and the teacher imports them. The delivery file has a checksum that only detects accidental edits. It is not protection against cheating.
- **Classroom, inspection.** The OBR items come from an automatic reading of the Regional/State manual (2026, Blue Book). Items the simulator cannot see (switch, autonomy, no wireless, protection, no kit, laser, own authorship) are declared by the student, and the teacher checks them on the robot. The manual sets no size or weight limit, so the width limit is the teacher's choice. The clock is synced with the server when possible, and the deadline can be off by a second or two otherwise.
- Classroom does not have cooperation between students, and the challenge has no noise option yet.
- **Import from scanner, car.** The program does not discover wheels, motors and sensors from the mesh: the mesh becomes the robot body and you place the parts in Build. The chassis outline can be replaced by the mesh outline (up to 14 points, convex). The physics uses that outline and the parts, not the whole mesh. Large meshes are simplified for display (up to 50 thousand vertices).
- **Import from scanner, photos.** The outline comes from two silhouettes (top and side) and one length that you measure on the robot. It assumes straight-on photos (orthographic projection), a single-color background and good light. The result is approximate (voxel intersection, up to 5500 faces) and the color comes from the photos. If you also give the robot width, the program warns when the photos differ from it by more than 8%.
- **Import from scanner, track.** The floor color (black line, green, red) only comes if the file has per-vertex color (PLY, OBJ with color) or an embedded texture (GLB). Without color, only relief and walls come in. OBJ+MTL textures are not read. An imported track goes up to 14 × 14 tiles (420 cm a side), cannot be edited in Track and is not drawn in the PDF reports.
- **Live classroom with an imported track.** The database accepts 256 KB per document. The program refuses, with a warning, a challenge or delivery larger than that. A simple imported 3.6 × 2.7 m track takes about 65 KB. A noisy scan can go over the limit; in that case use the file mode.
- **Other competitions.** The numbers come from an automatic text reading of the official documents on 24/12/2026 (WRO RoboMission General Rules 2026, FLL Challenge Robot Game 2026-27, RoboCupJunior Rescue Line 2027). Check the manual for your own stage. Not read: the RoboCupJunior robot size limits (General Rules), the FLL launch area and mat, and the WRO mission document. Scoring by mission, moving parts and randomized objects are not simulated. The program does not model robot weight, so that limit is only listed.
- **Import from scanner, wheels.** The search only works for the car from a 3D file, not for photos. It finds disc-shaped wheels that touch the ground (the arc at the bottom of the side silhouette) and a spherical support ball. Tracks, raised wheels and heavily simplified meshes are not recognized, and sensors and motors never are. The result is a suggestion: check it in Build before simulating.
- **Robot weight.** The program carries no part weights. The sum uses the weights you type, per part type, and the weight measured on a scale beats the sum. A sum below the limit is never reported as "fits": the program asks you to weigh the robot. Today only WRO has a weight limit in the catalog (1.5 kg, rule 5.2.1). Weight does not enter the simulator's physics.
- The 3D import features have never been tested with a real scan or real photos, only with synthetic files and images generated in the tests.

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
- [x] Scores and penalties checked against the OBR 2026 manual (Regional/State): "OBR 2026" preset (checkpoints 5/3/1, victim multipliers, three rounds with the lowest dropped) and a conference table in Competition that says what matches, what differs and what is not simulated
- [x] Python runs in the simulator: a subset of the language drives the robot through the SPIKE modules (motor, sensors, runloop), in the Track, Competition, Diagnostics, Challenges and Academy screens
- [x] Replay with two runs side by side on the same clock, with overlaid trajectories, divergence point and a list of what changed
- [x] Performance report and run comparison exported as PDF, built without libraries
- [x] Classroom: room with PIN, challenge with deadline and round time, OBR inspection with an on-screen warning of what is missing, teacher table with CSV and project download, live mode and file mode
- [x] Import from scanner: car from a 3D file (STL, OBJ, PLY, GLB) or from two photos, 3D track with relief and color in the simulator, imported body in Build, attachments kept apart from run records
- [x] Other competitions: catalog for WRO RoboMission, FLL Challenge and RoboCupJunior Rescue Line with source and reading date, robot size check, round time and an empty arena the size of the table
- [x] Robot weight in Build (sum per part type and measured weight) and a check against the WRO 1.5 kg limit
- [x] Wheels and support ball recognized in the car imported from a 3D file, with a button to apply them in Build
- [x] A GitHub Pages page (`npm run pagina`), tested served over http in a subfolder
- [x] Quick fixes: Track panel follows the maximum time in the rules, Academy hides physics and noise for custom challenges, mobile and dark-theme review of the newer screens, and the three largest screens split into smaller files

### Next

- [ ] Test the generated code on a real SPIKE Prime hub and adjust the calibration values in the code (wheel diameter, turn lead, motor direction)
- [ ] Read the national-phase OBR manual, confirm the two items marked "to confirm" and simulate the four that are not simulated yet
- [ ] Try the Classroom live mode with real teachers and students, and adjust the sharing steps
- [ ] Classroom: cooperation between students (shared challenges, pairs) and a noise option in the challenge
- [ ] Try the 3D import with real scans and photos (a phone with a scanner app) and adjust tolerances and warnings
- [ ] Read the RoboCupJunior General Rules, the FLL launch area and mat, and the WRO mission documents, and complete each competition's check

### Later

- [ ] Calibrate the physics with real data: compare the simulated curve with a real-robot CSV and adjust friction and acceleration
- [ ] More practice tracks inspired by the competition tasks, and more challenges and exercises in the Academy
- [ ] Grow the Python subset (`with`, sets, `**kwargs`) and tell `int` from `float`
- [ ] More parts and motor and sensor models in the Build module
- [ ] Missions with moving parts (WRO and FLL) and scoring by mission
- [ ] Read color from OBJ+MTL textures and recognize sensors, motors and tracks in an imported mesh
- [ ] Weights of known parts (hub, motors, sensors) from a checked source, so you do not have to type them all

### Ideas to evaluate

- [ ] An installable version to use offline on a phone or tablet
- [ ] Interface in English and Spanish
- [ ] Accessibility review, with full keyboard navigation

## Contributing

1. Make your changes inside `src/`, in the right layer (see "Como acrescentar coisas", *how to add things*, in `ARQUITETURA.md`).
2. Run `npm run pronto`. The simulation tests must give the same numbers as before, unless the change is in the simulation itself.
3. If you add a new file or function, run `npm run mapa` to update `MAPA-DO-CODIGO.md`.

## Team and license

Made by **Astrogenius Robotics Team**. The license has not been defined yet: add a `LICENSE` file before opening the code to third parties.
