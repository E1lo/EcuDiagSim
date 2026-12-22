# Diagnosis trainer (Ukrainian UI)

A browser trainer for car diagnosis, based on the ideas and lessons of EcuDiagSim. A car arrives with a complaint; the learner scans it, reads freeze frames and live data, measures, repairs and verifies. No 3D, no build step, no dependencies: it is meant to stay light on old laptops. Open `index.html` over HTTP or as a file.

- `sim.js`: the car model. Sensors as voltages, power, CAN branches behind a gateway, fault memory with static / intermittent, pending / confirmed, frequency and freeze frames, warning lamps. Plain JSON state, runs in Node.
- `parts.js`: parts on the diagram, their measurements and repairs.
- `cases.js`: 21 cases in 6 chapters and a random case generator. Codes and freeze frames come from running the model, not from text. Keep case ids stable: saved scores depend on them.
- `history.js`: penalties, attempts, summary and text report for the tutor. Same data layout as the auto electrics bench in e1lo/visualize.
- `car.js`, `ref.js`, `app.js`: SVG diagram, reference tables, the page.
- `build.py`: joins everything into one offline HTML file.
- `test/solve.cjs` solves every case and 60 random ones and expects 100 points; `test/misuse.cjs` checks penalties, the free-try pause and restoring. Both need Playwright.

Unit addresses and bus layout follow the MQB Evo platform (VW SSP 717). Generic fault codes follow SAE J2012; codes shown as «навч.» are made up, and so are coding strings and CAN identifiers. Values are for training: use the wiring diagram for the VIN on a real car. Checked references: VW repair data for G62 resistance, a VW bulletin on sleep current (40–50 mA, measure millivolts on fuses, do not pull them), the Ross-Tech wiki on SFD.

Inside a claude.ai artifact it stores `progress`, `state`, `summary`, `note` and `lists/attempts/<id>` under `data/users/<id>/`; elsewhere it uses localStorage.

Model logic adapted from EcuDiagSim, Copyright (c) 2026 Alexander Rubtsov, MIT License (see `../LICENSE`).
