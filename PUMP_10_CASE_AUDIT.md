# Pump validation: ten supplied cases

Source: AROGARA_Pump_Hydraulics_10_Case_Validation.pdf. Values below are from the live build before the local changes in this worktree. Head and shaft tolerances are ±0.5%; NPSHa tolerance is ±0.05 m. A numerical pass is not a vendor selection or a complete acceptance of every output. NPSHr was not specified in these cases.

## Live rerun of deployed commit 5947440

All ten cases were entered on the live site with series piping and actual-liquid efficiency; predicted NPSHr was disabled. The three values below meet the supplied head, NPSHa and shaft tolerances. This is not a pass for uninspected report pages, charts, 3D geometry, segment details, or vendor selection. PH-03, PH-06 and PH-10 used 25 °C as an explicit diagnostic assumption because the source did not specify temperature; phase feasibility is not established.

| Case | Live H (m) | Live NPSHa (m) | Live shaft (kW) | Checked numerical status |
|---|---:|---:|---:|---|
| PH-01 | 16.3938 | 9.5573 | 8.9078 | PASS |
| PH-02 | 39.7438 | 12.5065 | 14.3969 | PASS |
| PH-03 | 17.0693 | 13.8788 | 3.6496 | PASS, assumed temperature |
| PH-04 | 16.5566 | 2.9331 | 3.1002 | PASS |
| PH-05 | 50.1328 | 21.9552 | 6.8101 | PASS |
| PH-06 | 8.3567 | 7.5109 | 1.3891 | PASS, assumed temperature |
| PH-07 | 11.1652 | 15.7739 | 6.8251 | PASS |
| PH-08 | 32.1343 | −0.9452 | 4.8502 | PASS; infeasible suction correctly flagged |
| PH-09 | 97.7593 | 11.4187 | 97.1689 | PASS |
| PH-10 | 45.2341 | 12.7814 | 4.9866 | PASS, assumed temperature |

Live PH-10 drawing inspection revealed that a missing NPSHr appeared as 0.00 m; the report's predicted-curve check also continued to describe a curve while prediction was switched off. A follow-up patch changes missing NPSHr to DATA REQUIRED in the drawing and report, and labels curve checks unavailable when disabled. Local browser verification with PH-01 confirmed the drawing label and disabled-curve report messages; exported PDF pages were not inspected. The displayed 3D readout matched PH-10 flow, head and power, but individual geometries were not comprehensively inspected.

| Case | Expected H / NPSHa / shaft (m / m / kW) | Live observed H / NPSHa / shaft | Status |
|---|---|---|---|
| PH-01 | 16.371 / 9.561 / 8.893 | 9.2368 / 9.5573 / 5.0189 | BLOCKED: no separate 70 kPa equipment-loss input on live build. |
| PH-02 | 39.669 / 12.511 / 14.365 | 39.7438 / 12.5065 / 14.3969 | PASS for these numerical outputs. |
| PH-03 | 17.062 / 13.883 / 3.647 | 17.0693 / 13.8788 / 3.8235 | FAIL shaft (+4.84%); diagnostic run used assumed 25 °C. |
| PH-04 | 16.546 / 2.933 / 3.097 | 16.5566 / 2.9331 / 3.1002 | PASS for these numerical outputs. |
| PH-05 | 50.131 / 21.963 / 6.807 | 50.1328 / 21.9552 / 6.8101 | PASS for these numerical outputs. |
| PH-06 | 8.338 / 7.514 / 1.385 | 8.3567 / 7.5109 / 1.5817 | FAIL shaft (+14.2%); diagnostic run used assumed 25 °C. |
| PH-07 | 11.153 / 15.778 / 6.815 | 11.1652 / 15.7739 / 6.8251 | PASS for these numerical outputs. |
| PH-08 | 32.093 / −0.934 / 4.842 | 32.1343 / −0.9452 / 4.8502 | PASS for these numerical outputs and rejection of nonphysical suction pressure. |
| PH-09 | 97.416 / 11.423 / 96.795 | 97.7593 / 11.4187 / 97.1689 | PASS for these numerical outputs. |
| PH-10 | 45.247 / 12.785 / 4.986 | 45.2341 / 12.7814 / 12.4173 | FAIL shaft (+149.0%); diagnostic run used assumed 25 °C. |

The pump nozzle ID is not necessarily the pipe-segment ID. Compare pipe velocity and friction against the segment trace. PH-03, PH-06 and PH-10 do not specify temperature; 25 °C was used to exercise the interface without establishing actual phase feasibility. In those cases the live application interpreted the specified service efficiencies as water-curve efficiencies and applied an additional viscosity correction. The local change adds an explicit basis but has not yet been verified through the browser.

## Local changes and verification still required

- Corrected local build, tested through browser using supplied duty inputs: PH-01 H = 16.3938 m (+0.139%), NPSHa = 9.5573 m (−0.0037 m), shaft = 8.9078 kW (+0.166%); PH-03 H = 17.0693 m (+0.043%), NPSHa = 13.8788 m (−0.0042 m), shaft = 3.6496 kW (+0.071%); PH-06 H = 8.3567 m (+0.224%), NPSHa = 7.5109 m (−0.0031 m), shaft = 1.3891 kW (+0.296%); PH-10 H = 45.2341 m (−0.029%), NPSHa = 12.7814 m (−0.0036 m), shaft = 4.9866 kW (+0.012%). These displayed values pass the stated head, NPSHa and shaft tolerances. Temperatures for PH-03/06/10 were assumed 25 °C for the diagnostic run; phase feasibility remains unverified.
- `app.js`, `index.html`, `lib/aro-engineering.js`, `lib/aro-pumpreference.js`: add a separate discharge equipment loss, make actual-liquid versus water-curve efficiency explicit, and show the basis and loss in the trace/reference. Head contribution is ΔP/(ρg), and shaft power is hydraulic power divided by efficiency. For PH-10 selecting the optional water-curve basis changed shaft power from 4.9866 to 12.4173 kW; that is a model estimate, not independent vendor validation.
- `app.js`: replace missing-NPSHr banner/cards with unavailable markers and clear stale NPSH charts. The live build displayed NaN and a chart from a prior case. The corrected local PH-01 displayed unavailable markers and data-required chart text; full chart behavior and PDF output remain to be verified.
- Existing `npm test` completed successfully; it does not establish correctness of the new UI or the ten cases. JavaScript syntax checks passed before the last NPSH changes; rerun them.
- The browser reached the corrected build after launching a host-accessible local server. Re-run the other six cases on the corrected build and check all ten cases' segment velocities, Reynolds numbers, friction factors and generated outputs; inspect reports, drawings, graphs and 3D views. Use actual vendor NPSHr and curves for vendor validation.
- Live PH-02 repeat: Q = 100 m³/h, suction segment K = 3 and discharge K = 8. The operating-duty 3D readout instead displayed suction ΣK 1.25 and discharge ΣK 4.95, apparently from the separate single-line inputs. **FAIL: inconsistent visualization annotation**; verify and correct its source before treating 3D/readout as consistent with the active network. The hydraulic results above use the active network loss.
- Live PH-02 repeat also showed a previous NPSH capacity chart while NPSHr was unavailable and predicted-curve option was unchecked; the banner displayed NaN. Local chart clearing and placeholder changes require browser verification. The explicit Run button also required NPSHr and fields entered as zero, even though automatic recalculation generated a result; this interaction requires review.
