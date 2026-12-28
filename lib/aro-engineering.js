/* ═══════════════════════════════════════════════════════════════════════
   AROGARA — ENGINEERING LAYER

   Everything in this file exists to answer four questions an engineer asks
   of any calculation before they will put their name on it:

     · Does it pass?          — the verdict, stated once, for the whole design
     · Where did that number come from?  — input, calculated, or selected
     · On what basis?         — the standards, the correlations, the assumptions
     · Which revision is it?  — project, revision, calculation version, date

   The suite already computes all of this. What it did not do was SAY it in
   one place. Nine modules each rendered their own verdict rows in their own
   markup, the assumptions lived in the source, and there was no such thing
   as a project — close the tab and the design was gone.

   This layer sits above the modules and does not reach into their maths.
   It takes what they already publish, normalises it, and presents it as one
   engineering record. Modules that publish structured checks are read
   directly; the rest are harvested from the verdict rows they render, so
   every module gets a status without nine separate rewrites.

   Nothing here changes a result. If this file fails to load, every module
   still calculates exactly as before.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var LS_PROV     = 'aro_provenance_v1';
  var ENGINE_VERSION = '3.4.0';

  /* ── The module register ──────────────────────────────────────────────
     A module is a thing that produces a design. The tab is where it lives;
     several modules share a tab (five line-sizing services, three heat
     exchanger types), so the bar tracks which one last produced a result. */
  var MODULES = {
    pump:        { tab: 'pump-tab',      name: 'Pump Hydraulics',        code: 'PU' },
    'line-liquid':   { tab: 'line-tab',  name: 'Liquid Line Sizing',     code: 'LL' },
    'line-gas':      { tab: 'line-tab',  name: 'Gas Line Sizing',        code: 'LG' },
    'line-steam':    { tab: 'line-tab',  name: 'Steam Line Sizing',      code: 'LS' },
    'line-slurry':   { tab: 'line-tab',  name: 'Slurry Line Sizing',     code: 'LY' },
    'line-twophase': { tab: 'line-tab',  name: 'Two-Phase Line Sizing',  code: 'LT' },
    sthe:        { tab: 'sthe-tab',      name: 'Shell & Tube Exchanger', code: 'ST' },
    dphe:        { tab: 'sthe-tab',      name: 'Double Pipe Exchanger',  code: 'DP' },
    phe:         { tab: 'sthe-tab',      name: 'Plate Heat Exchanger',   code: 'PH' },
    tank:        { tab: 'tank-tab',      name: 'Storage Tank',           code: 'TK' },
    workbench:   { tab: 'workbench-tab', name: 'ARO Workbench',          code: 'WB' }
  };

  /* ── Design basis and assumptions ─────────────────────────────────────
     Written out per module, because "what did the software assume" is a
     question with a real answer and an engineer is entitled to it before
     they issue anything. Standards are cited by clause where the module
     actually applies a clause, and not where it does not — a citation that
     is decorative is worse than none. */
  var BASIS = {
    pump: {
      purpose: 'Sizes a centrifugal pump from the process duty: suction condition and NPSH available, '
             + 'differential head, hydraulic and shaft power, driver rating, and nozzle velocities.',
      standards: [
        ['Bernoulli and continuity', 'Incompressible screening of head, flange pressure and velocity.'],
        ['Software screening criteria', 'NPSH, motor margin and operating-region thresholds are preliminary assumptions; confirm project criteria and vendor data.'],
        ['API 610, 12th edition (2021)', 'Centrifugal-pump standard; applicability and clause-level compliance have not been verified for this calculation.'],
        ['ISO 13709:2009, edition 2', 'Petroleum, petrochemical and natural-gas centrifugal-pump standard; applicability and compliance require review.'],
        ['Manufacturer and project specifications', 'Required for certified performance, equipment limits, selection and final acceptance.']
      ],
      assumptions: [
        'Steady-state, single-phase, incompressible flow at the stated density.',
        'Fluid density and viscosity are evaluated at the operating temperature and held constant '
          + 'through the pump; the temperature rise across the impeller is not modelled.',
        'Suction and discharge line losses are taken as entered. The software does not size the '
          + 'lines — use the Line Sizing module and bring the loss back here.',
        'Static head is measured from the low liquid level to the pump centreline. On a saturated '
          + 'suction the vapour pressure equals the suction pressure by definition, so vessel '
          + 'pressure cancels out of NPSHa and only elevation and line loss remain.',
        'NPSHr is a vendor number. If prediction is enabled, an estimate may be shown as a screening figure; otherwise a missing value remains unavailable.',
        'The pump curve, where predicted, is an affinity-scaled screening model. A vendor curve '
          + 'replaces it and changes the operating point.',
        'Pump efficiency follows the selected input basis. A water-curve efficiency may receive a preliminary viscosity correction; an entered actual-liquid efficiency is not corrected again.',
        'Motor efficiency and service factor are as entered; no derating for altitude, ambient '
          + 'temperature or starting method is applied.',
        'Family and construction-class shortlisting ranks the built-in family/configuration database '
          + 'against this duty\'s flow, head and viscosity envelopes — it is not a vendor selection, '
          + 'and every candidate\'s reasons are shown, not only the top-ranked one.',
        'Impeller shape, vane count and eye ratio are read off Hydraulic Institute typical-range '
          + 'charts banded by specific speed Ns, then combined with the Euler exit-velocity triangle '
          + 'for D2, tip speed and the exit angle — a first-pass classification against published '
          + 'coefficients, not a vendor\'s hydraulic design. The 3D viewer\'s vane-count/angle/D2 '
          + 'sliders let you explore that geometry only; they never write back into the calculation.',
        'Material-of-construction screening reuses the fluid, temperature and pressure already '
          + 'entered for the hydraulic duty (never asked twice) against a built-in corrosivity/'
          + 'pressure-temperature-envelope table — it is a compatibility screen, not a corrosion-'
          + 'rate calculation.',
        'Shaft sizing takes lateral (radial) force from the calculated hydraulic thrust and torque '
          + 'from the calculated power and speed, then applies standard beam theory for deflection '
          + 'and first critical speed on the assumed shaft geometry.',
        'Bearing L10 life uses the ISO/ABMA basic dynamic load rating against the radial load the '
          + 'shaft calculation produced and the axial thrust the impeller-eye/differential-pressure '
          + 'estimate produced — not a measured or vendor-rated load.',
        'Mechanical seal plan, face materials and secondary-seal elastomers are ranked from a '
          + 'compatibility table keyed to the fluid class, temperature and pressure, per API 682 '
          + 'selection guidance — not a specific vendor\'s qualified seal list.',
        'Multiple-pump operation combines identical calculated units (parallel, series or duty-'
          + 'standby) against the same unchanged system curve; no transient, water-hammer or start-up '
          + 'sequencing is modelled.',
        'Positive-displacement safety screening (only when the top-ranked family is PD) checks '
          + 'relief protection and pulsation dampening against the calculated duty — it is a '
          + 'mandatory safety screen, not a full PD hydraulic sizing.'
      ],
      limits: [
        'Single-phase liquid only — no flashing, no entrained gas.',
        'The core hydraulic sizing (NPSH, head, power, nozzles) is a centrifugal-pump calculation. A '
          + 'positive-displacement duty gets safety screening only (relief protection, pulsation '
          + 'dampening, volumetric efficiency) — not a full PD sizing.',
        'Multiple identical units against a fixed system curve (parallel, series, duty-standby) are '
          + 'covered; true transient, water-hammer, and start-up sequencing are not.',
        'Slurry settling velocity is screened against a critical-velocity estimate, not a full solids-'
          + 'transport model.',
        'Nozzle sizing is by velocity band, not by nozzle-load or piping-stress analysis.',
        'Family/configuration/impeller/casing/shaft/bearing/seal/driver screenings are all first-pass '
          + 'classifications against published typical-range data or a named standard\'s clause — '
          + 'none of them replaces a vendor\'s detailed mechanical design or certified test data.'
      ]
    },
    line: {
      purpose: 'Sizes a process line to the velocity band for the service, the allowable pressure '
             + 'drop, and the erosional limit, and reports the pressure delivered at the far end.',
      standards: [
        ['API RP 14E',    'Erosional velocity limit, ρv² form, with the C factor stated per service'],
        ['ASME B36.10M / B36.19M', 'Pipe outside diameters and wall thicknesses by schedule'],
        ['Colebrook–White', 'Friction factor, solved iteratively; laminar below Re 2300'],
        ['Darcy–Weisbach', 'Straight-run friction loss'],
        ['Crane TP-410',  'Fitting and valve resistance coefficients (ΣK)'],
        ['NORSOK P-001',  'Velocity bands and momentum-flux screening by service']
      ],
      assumptions: [
        'Steady, fully developed, isothermal flow at the stated density and viscosity.',
        'Absolute roughness as entered; commercial steel is taken at 0.045 mm unless changed.',
        'Fittings are lumped into a single ΣK applied at the line velocity.',
        'Elevation change is applied as a static head at the flowing density.',
        'Gas and steam lines are treated as compressible only through the density supplied at the '
          + 'stated condition; where the pressure drop exceeds about 10 % of the inlet pressure, '
          + 'segment the line and re-run.',
        'Slurry duty applies a settling-velocity check in addition to the velocity band; the '
          + 'carrier properties are used for friction unless a slurry viscosity is entered.'
      ],
      limits: [
        'One straight run with lumped fittings — not a network solver.',
        'No thermal profile, no heat loss, no condensation along the run.',
        'No surge, no relief sizing, no flare backpressure.',
        'Two-phase flow uses a screening correlation and a flow-regime map; it does not replace '
          + 'a rigorous multiphase simulation.'
      ]
    },
    hx: {
      purpose: 'Thermal and hydraulic design of a heat exchanger: duty, LMTD and its correction, '
             + 'film coefficients, overall coefficient clean and dirty, surface required against '
             + 'surface provided, and pressure drop on both sides.',
      standards: [
        ['TEMA (10th ed.)', 'Shell and tube nomenclature, clearances and mechanical arrangement'],
        ['Kern',           'Shell-side film coefficient and pressure drop (screening method)'],
        ['Sieder–Tate',    'Tube-side film coefficient, turbulent, with viscosity correction'],
        ['Hausen',         'Tube-side film coefficient in the transitional and laminar range'],
        ['Bowman/Mueller/Nagle', 'LMTD correction factor F for multipass arrangements'],
        ['TEMA Table RGP-T-2.4', 'Fouling resistances where the default values are used'],
        ['ASME B36.10M',   'Nozzle and pipe bores']
      ],
      assumptions: [
        'Steady state, no phase change unless the duty is entered as latent.',
        'Physical properties are constant, evaluated at the mean bulk temperature of each stream.',
        'No heat loss to ambient — the two duties are taken as equal.',
        'Fouling resistances are as entered; the design coefficient is the clean coefficient '
          + 'degraded by them, and the excess area follows directly from that.',
        'Shell-side film coefficient by Kern is a screening method: it does not resolve leakage '
          + 'and bypass streams the way a Bell–Delaware analysis does, and it is normally '
          + 'conservative on ho and optimistic on shell-side ΔP.',
        'Pressure drops exclude nozzle losses unless nozzle sizes are entered.',
        'Wall resistance uses the tube or inner-pipe wall thickness and the stated conductivity.'
      ],
      limits: [
        'Thermal and hydraulic design only. No mechanical design, no tube-sheet thickness, no '
          + 'expansion joint, no vibration analysis.',
        'No condensing or boiling correlations — a two-phase duty needs a specialist method.',
        'No temperature cross beyond what the F correction permits; F below 0.75 is reported as '
          + 'a design that should be re-arranged, not accepted.'
      ]
    },
    /* A plate exchanger shares almost none of its basis with a shell-and-tube
       unit, so it cannot share BASIS.hx: TEMA nomenclature, Kern's shell-side
       method, Sieder-Tate and Hausen tube-side correlations and the
       Bowman/Mueller/Nagle F chart all describe a bundle inside a shell and
       govern nothing in a plate pack. Everything below is what aro-phe.js
       actually evaluates. */
    phe: {
      purpose: 'Thermal and hydraulic design of a gasketed, welded or brazed plate heat '
             + 'exchanger: duty, LMTD and its correction, channel film coefficients, overall '
             + 'coefficient clean and dirty, plate count against the surface required, and '
             + 'channel plus port pressure drop on both sides.',
      standards: [
        ['Chevron-plate Nu correlation', 'Channel film coefficient as Nu = c·Re^n·Pr^(1/3), with c and n '
          + 'taken from the corrugation angle. The Kumar / Martin form for chevron plates; the '
          + 'constants here are calibrated against published gasketed-plate rating data '
          + '(water-water film coefficients in the 6–9 kW/m²·K band), not lifted from one paper'],
        ['Chevron friction factor', 'Fanning f scaled by the same corrugation angle, giving the '
          + 'channel pressure drop over the developed flow length'],
        ['ε-NTU', 'Effectiveness and NTU from the capacity-rate ratio'],
        ['Plate wall resistance', 't/k at the selected plate metal and thickness — the term that '
          + 'makes titanium, stainless and nickel differ at the same geometry'],
        ['ASME B36.10M', 'Port and nozzle bores, quoted as the nearest NPS'],
        ['Gasket temperature limits', 'Maximum continuous service temperature per elastomer, used '
          + 'to check the gasket against the hotter inlet (gasketed construction only)']
      ],
      assumptions: [
        'Steady state, single phase on both sides, no phase change.',
        'Physical properties constant, evaluated at the mean bulk temperature of each stream.',
        'No heat loss to ambient — the two duties are taken as equal.',
        'The LMTD correction is a fixed allowance, not a multipass chart: F = 0.99 counter-current '
          + 'and F = 0.90 co-current, because a plate pack approaches true counter-current flow. '
          + 'Both arrangements are evaluated every run and the better one is recommended.',
        'The channel correlation carries no viscosity-ratio correction, so a duty with a large '
          + 'bulk-to-wall viscosity difference (viscous oils, glycols cold) will read optimistic.',
        'Port pressure drop is 1.4 velocity heads per pass on each side, added to the channel drop.',
        'Fouling resistances are as entered; the design coefficient is the clean coefficient '
          + 'degraded by them, and the excess surface follows from that. Plate-exchanger fouling '
          + 'allowances are far smaller than shell-and-tube ones — a TEMA fouling factor entered '
          + 'here will oversize the unit badly.',
        'Wide-gap, free-flow and double-wall plates carry a lower film coefficient than a standard '
          + 'chevron plate of the same size; that is applied to the expected-U band, and the '
          + 'channel correlation itself is still the chevron one.',
        'All four ports share one bore, sized on the larger of the two volumetric flows.'
      ],
      limits: [
        'Thermal and hydraulic design only. No plate stress analysis, no frame or tie-bolt '
          + 'mechanical design, no fatigue assessment.',
        'No condensing or boiling correlations — a two-phase plate duty needs a specialist method.',
        'Not a substitute for a manufacturer selection. Real plate ports, corrugation patterns and '
          + 'pass arrangements come from a vendor catalogue; this sizes against a generic plate.',
        'The plate count is the surface the duty needs, rounded to the pack — it does not check '
          + 'that a frame exists to carry that many plates at the design pressure.'
      ]
    },
    tank: {
      purpose: 'Sizes an atmospheric or low-pressure storage tank: capacity, shell course '
             + 'thicknesses, roof and bottom arrangement, and the venting the duty calls for.',
      standards: [
        ['API 650',      'Welded tanks for oil storage — shell thickness by the one-foot method'],
        ['API 650 App. E', 'Seismic considerations where a zone is entered'],
        ['API 2000',      'Venting: normal thermal in-breathing and out-breathing, and emergency'],
        ['ASME B96.1',    'Aluminium dome roofs, where selected'],
        ['NFPA 30',       'Separation and diking where a flammable service is entered']
      ],
      assumptions: [
        'Vertical cylindrical tank on a flat foundation, atmospheric or low pressure.',
        'Product density and design temperature as entered; corrosion allowance added to the '
          + 'calculated thickness, not included in it.',
        'The one-foot method applies to tanks up to 60 m diameter; above that the variable-design-'
          + 'point method governs and this result is a screening figure.',
        'Wind and seismic are screening checks only where entered.'
      ],
      limits: [
        'No detailed foundation, anchorage, or settlement analysis.',
        'No pressure-vessel design — API 620 and ASME VIII duties are out of scope.',
        'Venting is sized to API 2000 for the stated duty; fire-case relief needs the exposed '
          + 'wetted-area basis confirmed against the installed layout.'
      ]
    },
    workbench: {
      purpose: 'Draughting environment for P&ID, 2D general arrangement and 3D layout. It records '
             + 'and presents a design; it does not calculate one.',
      standards: [
        ['ISA-5.1',  'Instrumentation symbols and identification'],
        ['ISO 10628', 'Diagrams for the chemical and petrochemical industry'],
        ['ASME Y14.5', 'Dimensioning and tolerancing conventions on the 2D sheet']
      ],
      assumptions: [
        'The drawing carries whatever the engineer places on it. Equipment dropped from the '
          + 'library has nominal geometry only until it is linked to a sized design.',
        'Line numbers, tags and stream data are recorded as entered — they are not validated '
          + 'against the sizing modules unless the item is linked to one.'
      ],
      limits: [
        'Not a calculation module: nothing on the sheet is checked against a standard.',
        '3D geometry is schematic and is not suitable for clash detection or fabrication.'
      ]
    }
  };
  function basisFor(id) {
    if (BASIS[id]) return BASIS[id];
    if (/^line-/.test(id)) return BASIS.line;
    /* phe is not listed here: BASIS.phe is keyed by the module id, so the
       lookup above already returns it. */
    if (id === 'sthe' || id === 'dphe') return BASIS.hx;
    return null;
  }

  /* ── Published designs ────────────────────────────────────────────────
     PUB[moduleId] = { checks, values, at, version, trace }.
     A check is { key, label, detail, status } where status is one of
     pass | warn | fail | info. */
  var PUB = {};
  var LAST_TAB_MODULE = {};        // tabId -> moduleId that last produced a result
  var STALE = {};                  // moduleId -> inputs edited since it last ran
  var CALCV = {};                  // moduleId -> calculation version counter

  var PROJECT = {
    id: null, name: 'UNTITLED', rev: 'A', client: '', engineer: '', note: '',
    created: null, modified: null, dirty: false, detailsDirty: false
  };

  /* ── small helpers ────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function now() { return new Date(); }
  function hhmmss(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function isoDate(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function activeTab() {
    var t = document.querySelector('.tab-content.active');
    return t ? t.id : 'pump-tab';
  }
  /* The module whose result the bar is describing: the one that last ran on
     the tab you are looking at. Before anything has run, the tab's first
     module stands in so the basis and assumptions are still reachable. */
  /* Several modules share one tab: three exchangers on the heat-exchanger
     tab, five services on the line tab. Each keeps its own sub-panel and only
     one is ever on screen, so the panel that is displayed IS the module the
     engineer is working in. */
  var MODULE_PANEL = {
    sthe: '#sthe-sub', dphe: '#dphe-sub', phe: '#phe-sub',
    'line-liquid': '#line-liquid-content', 'line-gas': '#line-gas-content',
    'line-steam': '#line-steam-content', 'line-slurry': '#line-slurry-content',
    'line-twophase': '#line-twophase-content'
  };

  function activeModule() {
    var tab = activeTab();
    /* What is ON SCREEN decides. This used to answer with whichever module
       last produced a result on the tab, which meant that after running the
       plate exchanger, opening the 2D drawing while looking at the double
       pipe gave you the plate exchanger's sheet — or told you no drawing
       existed for a module that has one. The engineer's own view is not a
       tie-breaker; it is the answer. */
    var visible = [];
    for (var m in MODULES) {
      if (MODULES[m].tab !== tab) continue;
      var sel = MODULE_PANEL[m];
      if (!sel) continue;
      var el = null;
      try { el = document.querySelector(sel); } catch (e) {}
      if (el && el.offsetParent !== null) visible.push(m);
    }
    if (visible.length === 1) return visible[0];
    /* Two panels visible at once means the page is mid-transition, or this
       tab does not partition that way — fall back to what last ran. */
    if (LAST_TAB_MODULE[tab] && MODULES[LAST_TAB_MODULE[tab]]) {
      if (!visible.length || visible.indexOf(LAST_TAB_MODULE[tab]) >= 0) return LAST_TAB_MODULE[tab];
    }
    if (visible.length) return visible[0];
    for (var k in MODULES) if (MODULES[k].tab === tab) return k;
    return 'pump';
  }
  function tally(checks) {
    var t = { pass: 0, warn: 0, fail: 0, info: 0 };
    (checks || []).forEach(function (c) { t[c.status] = (t[c.status] || 0) + 1; });
    return t;
  }
  function verdict(t) { return t.fail ? 'fail' : (t.warn ? 'warn' : (t.pass ? 'pass' : 'none')); }

  /* ── Harvest: modules that render verdicts but publish nothing ────────
     Five of the modules draw their design validation as a row per check —
     a label, a verdict, and a class that says which. Reading those rows is
     not elegant, but it is the difference between a status system that
     covers the whole suite and one that covers the two modules that happened
     to expose an object. The published route is preferred wherever it
     exists; this only fills the gaps. */
  function harvest(tab) {
    var root = $(tab);
    if (!root) return [];
    var rows = root.querySelectorAll('.aln-rr, .tk-rr, .tp2-rr, .pid-rr');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.offsetParent === null) continue;                 // not on screen: not this service
      var lab = r.querySelector('span'), val = r.querySelector('b');
      if (!lab || !val) continue;
      var txt = (val.textContent || '').trim().toUpperCase();
      /* Only rows that actually state a verdict are checks. The same row
         class is used for plain reported values, and counting those as
         passes would inflate every design to green. */
      if (!/^(PASS|FAIL|OK|WARN|WARNING|MARGINAL|REVIEW)$/.test(txt)) continue;
      var st = /FAIL/.test(txt) ? 'fail'
             : (/WARN|MARGINAL|REVIEW/.test(txt) ? 'warn'
             : (r.classList.contains('warn') ? 'fail' : (r.classList.contains('mid') ? 'warn' : 'pass')));
      var full = (lab.textContent || '').trim();
      var dash = full.indexOf(' — ');
      out.push({
        key: 'h' + i,
        label: dash > 0 ? full.slice(0, dash) : full,
        detail: dash > 0 ? full.slice(dash + 3) : '',
        status: st
      });
    }
    /* the pump's own headline banner is a check in its own right */
    var ban = root.querySelector('.status-banner');
    if (ban && ban.offsetParent !== null) {
      var msg = ban.querySelector('.banner-message');
      if (msg && (msg.textContent || '').trim()) {
        out.unshift({
          key: 'banner', label: 'Overall design status', detail: msg.textContent.trim(),
          status: ban.classList.contains('banner-red') ? 'fail'
                : (ban.classList.contains('banner-amber') ? 'warn' : 'pass')
        });
      }
    }
    return out;
  }

  function checksFor(id) {
    /* A verdict count is a claim that the design was judged. If the
       calculation state says nothing has been calculated, there is nothing to
       count — otherwise the same strip reads "DESIGN STATUS 11 PASS" next to
       "RESULT — NOT CALCULATED", which are not both true. The published
       checks are kept; they simply are not reported until a calculation
       stands behind them. */
    var st = window.AROSTATE;
    if (st && st.modules && st.modules().indexOf(id) >= 0 && !st.isCalculated(id)) return [];
    var p = PUB[id];
    if (p && p.checks && p.checks.length) return p.checks;
    return harvest(MODULES[id] ? MODULES[id].tab : activeTab());
  }

  /* ═══ 1 · THE ENGINEERING BAR ═══════════════════════════════════════ */
  var BAR_CSS = [
    '.aro-ebar{display:flex;flex-direction:column;padding:0;flex:0 0 auto;',
    '  background:var(--bg-panel);border-bottom:1px solid var(--border-muted);',
    '  font-family:var(--font-mono);font-size:10px;color:var(--text-muted);',
    '  user-select:none;z-index:9;}',
    '.aro-eb-row{display:flex;align-items:center;gap:10px;padding:0 14px;height:29px;',
    '  overflow-x:auto;overflow-y:hidden;white-space:nowrap;}',
    '.aro-eb-row:first-child{border-bottom:1px solid var(--border-muted);}',
    '.aro-eb-row::-webkit-scrollbar{height:0;}',
    '.aro-eb-grp{display:flex;align-items:center;gap:6px;flex:0 0 auto;}',
    '.aro-eb-sep{width:1px;height:16px;background:var(--border-muted);flex:0 0 auto;}',
    '.aro-eb-k{letter-spacing:.10em;color:var(--text-muted);font-size:11px;font-weight:700;}',
    '.aro-eb-v{color:var(--text-header);font-weight:700;}',
    '.aro-eb-btn{background:transparent;border:1px solid var(--border-muted);color:var(--text-main);',
    '  font-family:var(--font-mono);font-size:11px;font-weight:700;letter-spacing:.06em;',
    '  padding:3px 8px;border-radius:3px;cursor:pointer;flex:0 0 auto;}',
    '.aro-eb-btn:hover{border-color:var(--color-saffron);color:var(--color-saffron);}',
    '.aro-eb-btn.on{border-color:var(--color-saffron);color:var(--color-saffron);}',
    '.aro-eb-st{display:flex;align-items:center;gap:8px;padding:2px 9px;border-radius:3px;',
    '  border:1px solid var(--border-muted);cursor:pointer;flex:0 0 auto;font-weight:700;}',
    '.aro-eb-st.pass{border-color:rgba(22,131,91,0.5);}',
    '.aro-eb-st.warn{border-color:rgba(183,121,31,0.55);}',
    '.aro-eb-st.fail{border-color:rgba(198,61,61,0.55);}',
    '.aro-eb-c-pass{color:var(--color-ok,#22c55e);}',
    '.aro-eb-c-warn{color:var(--color-warn,#f59e0b);}',
    '.aro-eb-c-fail{color:var(--color-fail,#ef4444);}',
    '.aro-eb-dot{width:7px;height:7px;border-radius:50%;display:inline-block;flex:0 0 auto;}',
    '.aro-eb-right{margin-left:auto;display:flex;align-items:center;gap:10px;flex:0 0 auto;}',

    /* ── modal ── */
    '.aro-mod{position:fixed;inset:0;background:rgba(6,10,18,0.62);z-index:100000;display:flex;',
    '  align-items:center;justify-content:center;padding:24px;}',
    '.aro-mod-box{background:var(--bg-panel);border:1px solid var(--border-muted);border-radius:6px;',
    '  width:min(980px,96vw);max-height:88vh;display:flex;flex-direction:column;',
    '  box-shadow:0 18px 60px rgba(0,0,0,0.35);}',
    '.aro-mod-h{display:flex;align-items:center;justify-content:space-between;padding:11px 16px;',
    '  border-bottom:1px solid var(--border-muted);font-family:var(--font-mono);font-size:12px;',
    '  font-weight:800;letter-spacing:.08em;color:var(--text-header);}',
    '.aro-mod-b{padding:16px;overflow:auto;font-family:var(--font-mono);font-size:11px;',
    '  color:var(--text-main);line-height:1.65;}',
    '.aro-mod-f{padding:10px 16px;border-top:1px solid var(--border-muted);display:flex;gap:8px;',
    '  justify-content:flex-end;flex-wrap:wrap;}',
    '.aro-mod.aro-mod-fullscreen .aro-mod-box{width:100vw!important;height:100vh!important;max-width:100vw!important;max-height:100vh!important;border-radius:0;}',
    '.aro-mod.aro-mod-fullscreen .aro-mod-b{flex:1 1 auto;min-height:0;padding:18px;}',
    '.aro-x{background:transparent;border:1px solid var(--border-muted);color:var(--text-muted);',
    '  cursor:pointer;font-size:14px;line-height:1;padding:3px 8px;border-radius:3px;}',
    '.aro-x:hover{color:var(--color-fail,#ef4444);border-color:var(--color-fail,#ef4444);}',

    /* ── check list ── */
    '.aro-ck{display:flex;gap:10px;padding:8px 10px;border:1px solid var(--border-muted);',
    '  border-radius:4px;margin-bottom:6px;align-items:flex-start;}',
    '.aro-ck-b{flex:0 0 74px;font-size:11px;font-weight:800;letter-spacing:.08em;text-align:center;',
    '  padding:3px 0;border-radius:3px;border:1px solid currentColor;}',
    '.aro-ck-l{font-weight:700;color:var(--text-header);}',
    '.aro-ck-d{color:var(--text-muted);}',
    '.aro-ck-c{font-size:11px;color:var(--text-muted);letter-spacing:.06em;}',
    '.aro-sum{display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap;}',
    '.aro-sum div{flex:1 1 120px;border:1px solid var(--border-muted);border-radius:4px;padding:9px 11px;}',
    '.aro-sum b{display:block;font-size:20px;line-height:1.15;}',
    '.aro-sum span{font-size:11px;letter-spacing:.10em;color:var(--text-muted);}',

    /* ── document sections ── */
    '.aro-sec{margin:0 0 18px;}',
    '.aro-sec h4{font-size:10px;letter-spacing:.12em;color:var(--color-saffron);margin:0 0 8px;',
    '  font-weight:800;border-bottom:1px solid var(--border-muted);padding-bottom:5px;}',
    '.aro-sec ul{margin:0;padding-left:17px;}',
    '.aro-sec li{margin-bottom:5px;}',
    '.aro-tbl{width:100%;border-collapse:collapse;font-size:10px;}',
    '.aro-tbl th{text-align:left;padding:5px 7px;border:1px solid var(--border-muted);',
    '  font-size:11px;letter-spacing:.08em;color:var(--text-muted);font-weight:700;}',
    '.aro-tbl td{padding:5px 7px;border:1px solid var(--border-muted);vertical-align:top;}',
    '.aro-tbl td.n{text-align:right;font-variant-numeric:tabular-nums;}',
    '.aro-step{border:1px solid var(--border-muted);border-radius:4px;padding:9px 11px;margin-bottom:8px;}',
    '.aro-step .s1{font-size:11px;letter-spacing:.09em;color:var(--text-muted);font-weight:700;}',
    '.aro-step .s2{color:var(--color-saffron);margin:4px 0;font-size:11px;}',
    '.aro-step .s3{color:var(--text-main);white-space:pre-line;line-height:1.55;}',
    '.aro-step .s4{color:var(--text-header);font-weight:700;margin-top:3px;}',
    '.aro-note{border-left:3px solid var(--color-saffron);padding:7px 11px;margin:10px 0;',
    '  font-size:10px;color:var(--text-muted);}',

    /* ── provenance ── */
    '.aro-prov-chip{display:inline-block;font-family:var(--font-mono);font-size:10px;font-weight:800;',
    '  letter-spacing:.07em;padding:1px 4px;border-radius:2px;margin-left:5px;vertical-align:middle;',
    '  border:1px solid currentColor;}',
    '.aro-prov-input{color:#d96b16;}',
    '.aro-prov-calc{color:#2563a6;}',
    '.aro-prov-sel{color:#16835b;}',
    '.aro-prov-def{color:#6b7280;}',
    'body:not(.theme-day) .aro-prov-input{color:#ff9d5c;}',
    'body:not(.theme-day) .aro-prov-calc{color:#60a5fa;}',
    'body:not(.theme-day) .aro-prov-sel{color:#4ade80;}',
    'body:not(.theme-day) .aro-prov-def{color:#94a3b8;}',

    /* ── project tree ── */
    '.aro-tree{border:1px solid var(--border-muted);border-radius:4px;overflow:hidden;}',
    '.aro-tree-r{display:flex;align-items:center;gap:9px;padding:7px 11px;cursor:pointer;',
    '  border-bottom:1px solid var(--border-muted);}',
    '.aro-tree-r:last-child{border-bottom:none;}',
    '.aro-tree-r:hover{background:rgba(217,107,22,0.07);}',
    '.aro-tree-r.sel{background:rgba(217,107,22,0.12);}',
    '.aro-tree-n{font-weight:700;color:var(--text-header);flex:1;}',
    '.aro-tree-m{font-size:11px;color:var(--text-muted);}',
    '.aro-kv{display:grid;grid-template-columns:150px 1fr;gap:5px 12px;font-size:11px;}',
    '.aro-kv>i{font-style:normal;color:var(--text-muted);font-size:11px;letter-spacing:.08em;}',
    '.aro-in{background:var(--bg-input);border:1px solid var(--border-muted);color:var(--text-header);',
    '  font-family:var(--font-mono);font-size:11px;padding:5px 7px;border-radius:3px;width:100%;}'
  ].join('');

  function injectCss() {
    if ($('aro-eng-css')) return;
    var s = document.createElement('style');
    s.id = 'aro-eng-css';
    s.textContent = BAR_CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function buildBar() {
    if ($('aro-ebar')) return;
    var nav = document.querySelector('.terminal-nav');
    if (!nav || !nav.parentNode) return;
    var bar = document.createElement('div');
    bar.className = 'aro-ebar';
    bar.id = 'aro-ebar';
    nav.parentNode.insertBefore(bar, nav.nextSibling);
    renderBar();
  }

  function statusColourClass(v) {
    return v === 'fail' ? 'aro-eb-c-fail' : (v === 'warn' ? 'aro-eb-c-warn' : 'aro-eb-c-pass');
  }

  function renderBar() {
    syncProjectFromStore();
    var bar = $('aro-ebar');
    if (!bar) return;
    var id = activeModule(), m = MODULES[id] || { name: '—', code: '--' };
    var ck = checksFor(id), t = tally(ck), v = verdict(t);
    var p = PUB[id];
    var ran = p && p.at;
    var stt = window.AROSTATE;
    var known = stt && stt.modules && stt.modules().indexOf(id) >= 0;
    var live2 = known ? stt.state(id) : null;
    var engine = (known ? (live2 === 'NOT_CALCULATED' || live2 === 'ERROR') : !ran)
                 ? { dot: '#9ca3af', txt: 'NOT CALCULATED' }
               : ((known ? live2 === 'OUTDATED' : STALE[id])
                 ? { dot: '#b7791f', txt: 'INPUTS CHANGED — RECALCULATE' }
                 : { dot: '#16835b', txt: 'READY' });

    /* One project, one name. AROGARA PROJECT is the project of record once
       it is open; this bar's own lightweight workspace store stands in only
       when no project has been created. Showing both left the header saying
       UNTITLED over a screen headed "Water Transfer System". */
    var live = (window.AROPROJECT && window.AROPROJECT.isOpen()) ? window.AROPROJECT.project() : null;
    var pName = live ? (live.projectName || 'UNTITLED') : PROJECT.name;
    var pRev = live ? (live.revision || '0') : PROJECT.rev;
    var ctxObj = live && window.AROPROJECT.context();

    /* ── Two rows, because they answer two different questions ──────────
       Fifteen items in one strip is a list, not a header. Row 1 says WHAT
       design this is — project, tag, module, revision, calculation version
       and whether the result still matches its inputs. Row 2 is what you can
       DO with it. Scanning either one is now a single left-to-right read. */
    var st = window.AROSTATE, sState = st ? st.state(id) : null;
    var inputRev = st && st.inputRev ? st.inputRev(id) : 0;
    var resultTxt, resultCls;
    if (sState === 'OUTDATED') { resultTxt = '\u26a0 OUTDATED'; resultCls = 'aro-eb-c-warn'; }
    else if (sState === 'CALCULATED') { resultTxt = '\u2713 CURRENT'; resultCls = 'aro-eb-c-pass'; }
    else { resultTxt = '\u2014 NOT CALCULATED'; resultCls = ''; }

    var h = '';
    /* ── row 1 · identity ── */
    h += '<div class="aro-eb-row">';
    h += '<div class="aro-eb-grp"><span class="aro-eb-k">PROJECT</span>'
       + '<span class="aro-eb-v" id="aro-eb-proj">' + esc(pName) + (!live && PROJECT.dirty ? ' *' : '') + '</span></div>';
    if (ctxObj && ctxObj.tag) {
      h += '<div class="aro-eb-sep"></div>'
         + '<div class="aro-eb-grp"><span class="aro-eb-k">TAG</span>'
         + '<span class="aro-eb-v" style="color:var(--color-saffron);">' + esc(ctxObj.tag) + '</span></div>';
    }
    h += '<div class="aro-eb-sep"></div>'
       + '<div class="aro-eb-grp"><span class="aro-eb-k">MODULE</span><span class="aro-eb-v">'
       + esc(m.name) + '</span></div>';
    h += '<div class="aro-eb-sep"></div>'
       + '<div class="aro-eb-grp"><span class="aro-eb-k">REV</span><span class="aro-eb-v">' + esc(pRev) + '</span></div>';
    h += '<div class="aro-eb-grp"><span class="aro-eb-k">INPUT REV</span><span class="aro-eb-v">'
       + (inputRev < 10 ? '0' + inputRev : inputRev) + '</span></div>';
    h += '<div class="aro-eb-grp"><span class="aro-eb-k">CALC</span><span class="aro-eb-v">v'
       + (CALCV[id] || 0) + '</span></div>';
    h += '<div class="aro-eb-grp"><span class="aro-eb-k">RESULT</span>'
       + '<span class="aro-eb-v ' + resultCls + '">' + resultTxt + '</span></div>';
    h += '<div class="aro-eb-right">'
       + '<span class="aro-eb-dot" style="background:' + engine.dot + '"></span>'
       + '<span class="aro-eb-k">ENGINE</span><span class="aro-eb-v">' + engine.txt + '</span>'
       + '<span class="aro-eb-k">' + (ran ? 'LAST CALC ' + hhmmss(new Date(p.at)) : '') + '</span>'
       + '<span class="aro-eb-k">v' + ENGINE_VERSION + '</span>'
       + '</div>';
    h += '</div>';

    /* ── row 2 · controls ── */
    h += '<div class="aro-eb-row">';
    if (ck.length) {
      h += '<div class="aro-eb-st ' + v + '" id="aro-eb-status" title="Open the design status report">'
         + '<span class="aro-eb-c-pass">&#10003; ' + t.pass + '</span>'
         + '<span class="aro-eb-c-warn">&#9888; ' + (t.warn || 0) + '</span>'
         + '<span class="aro-eb-c-fail">&#10007; ' + (t.fail || 0) + '</span>'
         + '<span class="aro-eb-k">DESIGN STATUS</span></div>';
    } else {
      h += '<div class="aro-eb-st" id="aro-eb-status" title="Nothing has been calculated on this module yet">'
         + '<span class="aro-eb-k">&mdash; NOT CALCULATED</span></div>';
    }
    h += '<button class="aro-eb-btn" id="aro-eb-basis">BASIS</button>';
    h += '<button class="aro-eb-btn" id="aro-eb-assum">ASSUMPTIONS</button>';
    h += '<button class="aro-eb-btn" id="aro-eb-trace">CALCULATION</button>';
    /* Pump Sizing only — the module-selection/mechanical-design engineering
       reference library. Every other module's bar is unchanged; this button
       simply does not exist on their DOM, same pattern already used for
       whatever a given module doesn't have. */
    if (id === 'pump') {
      h += '<button class="aro-eb-btn" id="aro-eb-pumpref" title="Pump selection and mechanical-design engineering reference">PUMP REFERENCE</button>';
    }
    if (/^line-/.test(id)) {
      h += '<button class="aro-eb-btn" id="aro-eb-lineref" title="Phase-specific line sizing methods, inputs and checks">LINE REFERENCE</button>';
    }
    if (id === 'sthe' || id === 'dphe' || id === 'phe') {
      h += '<button class="aro-eb-btn" id="aro-eb-hexref" title="Heat-exchanger fundamentals and shell-and-tube design reference">HEAT EXCHANGER REFERENCE</button>';
    }
    h += '<button class="aro-eb-btn" id="aro-eb-dwg">2D DRAWING</button>';
    h += '<button class="aro-eb-btn" id="aro-eb-report">REPORT</button>';
    h += '<button class="aro-eb-btn' + (provOn ? ' on' : '') + '" id="aro-eb-prov" '
       + 'title="Badge every field as user input, calculated, or selected">PROVENANCE</button>';
    h += '<button class="aro-eb-btn" id="aro-eb-proj-btn">PROJECT</button>';
    /* The whole-workspace reset. Built here rather than appended afterwards:
       this bar replaces its own innerHTML on every module and status change,
       so a control added from outside disappeared a second later and was
       missing exactly when somebody reached for it. */
    h += '<button class="aro-eb-btn" id="aro-eb-sysreset" style="color:#f87171;" '
       + 'title="Clear every design module — and optionally everything stored in this browser">'
       + '\u21ba RESET SYSTEM</button>';
    /* ── The unit lock ────────────────────────────────────────────────
       The unit system is a property of the calculation record, not a view
       setting: change it half way through and every field on every tab is
       re-expressed, which is correct but is also the fastest way to make a
       checked design unrecognisable to the person checking it. Locking it
       does not change any number — it stops the system being changed by
       accident once a design exists. */
    h += '<div class="aro-eb-grp"><span class="aro-eb-k">UNITS</span>'
       + '<button class="aro-eb-btn' + (unitsLocked ? ' on' : '') + '" id="aro-eb-units" '
       + 'title="' + (unitsLocked ? 'Units are locked to ' + esc(unitSystemName()) + ' — click to unlock'
                                  : 'Lock the unit system so it cannot be changed by accident') + '">'
       + (unitsLocked ? '&#128274; ' : '') + esc(shortUnits()) + '</button></div>';
    h += '</div>';

    bar.innerHTML = h;

    bind('aro-eb-status', openStatus);
    bind('aro-eb-basis', openBasis);
    bind('aro-eb-assum', openAssumptions);
    bind('aro-eb-trace', openTrace);
    bind('aro-eb-report', openReport);
    bind('aro-eb-dwg', function () { if (window.ARODWG) window.ARODWG.open(activeModule()); });
    bind('aro-eb-pumpref', function () { if (window.AROPUMPREF) window.AROPUMPREF.open(); });
    bind('aro-eb-lineref', openLineReference);
    bind('aro-eb-hexref', function () {
      if (typeof window.openHeatExchangerReference === 'function') window.openHeatExchangerReference();
      else if (window.AROHEXREF && typeof window.AROHEXREF.open === 'function') window.AROHEXREF.open();
      else window.alert('Heat exchanger reference is still loading. Please retry in a moment.');
    });
    bind('aro-eb-sysreset', function () { if (window.AROSYSRESET) window.AROSYSRESET.open(); });
    bind('aro-eb-prov', toggleProvenance);
    bind('aro-eb-proj-btn', function () {
      /* the workspace store is the fallback; the project tab is the real one */
      var t = document.querySelector('.nav-tab[data-tab="project-tab"]');
      if (t) { t.click(); return; }
      openProject();
    });
    bind('aro-eb-units', toggleUnitLock);
  }
  function bind(id, fn) { var e = $(id); if (e) e.onclick = fn; }

  /* ═══ 2 · MODAL ════════════════════════════════════════════════════ */
  function modal(title, bodyHtml, footer, options) {
    closeModal();
    options = options || {};
    var viewTools = options.traceTools || options.viewTools;
    var toolSubject = options.subject || (options.traceTools ? 'calculation trace' : 'report');
    var traceTools = viewTools
      ? '<span style="display:flex;gap:7px;align-items:center;"><button class="aro-x" id="aro-mod-min" title="Minimize ' + toolSubject + '">&#8722;</button><button class="aro-x" id="aro-mod-full" title="Full screen ' + toolSubject + '">&#9974;</button><button class="aro-x" id="aro-mod-x">&#10005;</button></span>'
      : '<button class="aro-x" id="aro-mod-x">&#10005;</button>';
    var w = document.createElement('div');
    w.className = 'aro-mod';
    w.id = 'aro-mod';
    w.innerHTML = '<div class="aro-mod-box"><div class="aro-mod-h"><span>' + esc(title) + '</span>'
      + traceTools + '</div>'
      + '<div class="aro-mod-b" id="aro-mod-body">' + bodyHtml + '</div>'
      + (footer ? '<div class="aro-mod-f" id="aro-mod-footer">' + footer + '</div>' : '') + '</div>';
    document.body.appendChild(w);
    $('aro-mod-x').onclick = closeModal;
    if (viewTools) {
      var box = w.querySelector('.aro-mod-box'), body = $('aro-mod-body'), foot = $('aro-mod-footer');
      var minimized = false, full = false;
      function applyTraceSize() {
        w.classList.toggle('aro-mod-fullscreen', full);
        w.style.padding = full ? '0' : '24px';
        box.style.width = full ? '100vw' : (minimized ? 'min(560px,calc(100vw - 24px))' : 'min(980px,96vw)');
        box.style.maxWidth = full ? '100vw' : '';
        box.style.height = full ? '100vh' : '';
        box.style.maxHeight = full ? '100vh' : (minimized ? 'none' : '88vh');
        box.style.borderRadius = full ? '0' : '';
        body.style.display = minimized ? 'none' : '';
        if (foot) foot.style.display = minimized ? 'none' : '';
        $('aro-mod-min').innerHTML = minimized ? '&#9633;' : '&#8722;';
        $('aro-mod-min').title = minimized ? 'Restore ' + toolSubject : 'Minimize ' + toolSubject;
        $('aro-mod-full').style.display = minimized ? 'none' : '';
        $('aro-mod-full').innerHTML = full ? '&#9974; MINIMIZE' : '&#9974; FULL SCREEN';
        $('aro-mod-full').title = full ? 'Exit full screen' : 'Full screen ' + toolSubject;
        window.setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 80);
      }
      $('aro-mod-min').onclick = function () { minimized = !minimized; if (minimized) full = false; applyTraceSize(); };
      $('aro-mod-full').onclick = function () { full = !full; minimized = false; applyTraceSize(); };
      applyTraceSize();
    }
    w.addEventListener('mousedown', function (e) { if (e.target === w) closeModal(); });
    return w;
  }
  function closeModal() { var m = $('aro-mod'); if (m) m.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  /* ═══ 3 · DESIGN STATUS ════════════════════════════════════════════ */
  var BADGE = {
    pass: ['PASS', 'aro-eb-c-pass'], warn: ['WARNING', 'aro-eb-c-warn'],
    fail: ['FAIL', 'aro-eb-c-fail'], info: ['NOTE', 'aro-eb-c-pass']
  };
  function checkList(ck) {
    if (!ck.length) return '<div class="aro-note">Nothing has been calculated on this module yet. '
      + 'Run the design and the checks will be listed here.</div>';
    var order = { fail: 0, warn: 1, info: 2, pass: 3 };
    var s = ck.slice().sort(function (a, b) { return order[a.status] - order[b.status]; });
    return s.map(function (c) {
      var b = BADGE[c.status] || BADGE.info;
      return '<div class="aro-ck"><div class="aro-ck-b ' + b[1] + '">' + b[0] + '</div><div>'
        + '<div class="aro-ck-l">' + esc(c.label) + '</div>'
        + (c.detail ? '<div class="aro-ck-d">' + esc(c.detail) + '</div>' : '')
        + (c.clause ? '<div class="aro-ck-c">' + esc(c.clause) + (c.cite ? ' — ' + esc(c.cite) : '') + '</div>' : '')
        + '</div></div>';
    }).join('');
  }
  function openStatus() {
    var id = activeModule(), ck = checksFor(id), t = tally(ck);
    var m = MODULES[id];
    var head = '<div class="aro-sum">'
      + '<div><b class="aro-eb-c-pass">' + t.pass + '</b><span>CHECKS PASSED</span></div>'
      + '<div><b class="aro-eb-c-warn">' + (t.warn || 0) + '</b><span>WARNINGS</span></div>'
      + '<div><b class="aro-eb-c-fail">' + (t.fail || 0) + '</b><span>CRITICAL FAILURES</span></div>'
      + '<div><b>' + (CALCV[id] || 0) + '</b><span>CALCULATION VERSION</span></div>'
      + '</div>';
    var v = verdict(t);
    var verdictLine = v === 'fail'
      ? 'This design does not satisfy every check. The failures below have to be resolved or '
        + 'formally dispositioned before the design is issued.'
      : v === 'warn'
        ? 'Every critical check is satisfied. The warnings below are judgement calls — read them '
          + 'and decide, rather than accepting them by default.'
        : v === 'pass'
          ? 'Every check is satisfied at the current inputs.'
          : 'No verdicts to report yet.';
    modal('DESIGN STATUS — ' + (m ? m.name : ''),
      head + '<div class="aro-note">' + verdictLine + '</div>' + checkList(ck),
      '<button class="aro-eb-btn" onclick="window.AROENG.report()">GENERATE DESIGN REPORT</button>');
  }

  /* ═══ 4 · BASIS / ASSUMPTIONS ══════════════════════════════════════ */
  function basisHtml(id) {
    var b = basisFor(id);
    if (!b) return '<div class="aro-note">No design basis is registered for this module.</div>';
    var h = '<div class="aro-sec"><h4>PURPOSE</h4><div>' + esc(b.purpose) + '</div></div>';
    h += '<div class="aro-sec"><h4>STANDARDS AND METHODS APPLIED</h4><table class="aro-tbl">'
       + '<tr><th style="width:230px;">REFERENCE</th><th>WHAT IT GOVERNS HERE</th></tr>'
       + b.standards.map(function (r) {
           return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>';
         }).join('') + '</table></div>';
    h += '<div class="aro-sec"><h4>UNITS</h4><div>Working units: <b>'
       + esc(unitSystemName()) + '</b>. Every quantity is converted to SI internally, calculated in '
       + 'SI, and converted back for display — so changing the unit system changes the presentation '
       + 'and never the result.</div></div>';

    return h;
  }
  var unitsLocked = false;
  try { unitsLocked = localStorage.getItem('aro_units_locked_v1') === '1'; } catch (e) {}
  var SHORT_UNITS = { 'SI': 'SI', 'US': 'US', 'CGS': 'MIXED', 'SI-KPA': 'SI·kPa' };
  function shortUnits() {
    var sel = $('global-unit-system');
    var v = sel ? sel.value : (window.activeUnitSystem || 'SI');
    return SHORT_UNITS[v] || v;
  }
  function applyUnitLock() {
    var sel = $('global-unit-system');
    if (!sel) return;
    sel.disabled = unitsLocked;
    sel.title = unitsLocked
      ? 'Locked to ' + unitSystemName() + '. Unlock from the UNITS button on the engineering bar.'
      : '';
    sel.style.opacity = unitsLocked ? '0.6' : '';
    sel.style.cursor = unitsLocked ? 'not-allowed' : '';
  }
  function toggleUnitLock() {
    unitsLocked = !unitsLocked;
    try { localStorage.setItem('aro_units_locked_v1', unitsLocked ? '1' : '0'); } catch (e) {}
    applyUnitLock();
    renderBar();
    toast(unitsLocked
      ? 'Units locked to ' + unitSystemName() + '. No number has changed — the system simply cannot '
        + 'be switched now without unlocking it first.'
      : 'Units unlocked. Changing the system re-expresses every field on every tab.');
  }

  function unitSystemName() {
    var sel = $('global-unit-system');
    if (sel && sel.options[sel.selectedIndex]) return sel.options[sel.selectedIndex].text;
    return window.activeUnitSystem || 'SI';
  }
  function openBasis() {
    var id = activeModule();
    modal('ENGINEERING BASIS — ' + (MODULES[id] ? MODULES[id].name : ''), basisHtml(id), null,
      { viewTools: true, subject: 'engineering basis' });
  }
  function openAssumptions() {
    var id = activeModule(), b = basisFor(id);
    if (!b) { modal('DESIGN ASSUMPTIONS', '<div class="aro-note">None registered.</div>', null,
      { viewTools: true, subject: 'design assumptions' }); return; }
    var h = '<div class="aro-note">These are the assumptions the calculation is built on. Where one '
      + 'of them does not hold for your duty, the result is not wrong so much as inapplicable — '
      + 'read them before issuing anything.</div>';
    h += '<div class="aro-sec"><h4>ENGINEERING ASSUMPTIONS</h4><ul>'
       + b.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="aro-sec"><h4>OUT OF SCOPE</h4><ul>'
       + b.limits.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
    modal('DESIGN ASSUMPTIONS — ' + MODULES[id].name, h, null,
      { viewTools: true, subject: 'design assumptions' });
  }

  /* A short, task-oriented companion to the Pump Reference library.  It is
     deliberately on the Line Sizing bar because it describes the method the
     user is about to run, not a second calculator or a hidden set of inputs. */
  function lineReferenceHtml() {
    var phase = {
      'line-liquid': 'Single-phase liquid', 'line-gas': 'Gas', 'line-steam': 'Steam',
      'line-slurry': 'Slurry', 'line-twophase': 'Two-phase'
    }[activeModule()] || 'Line sizing';
    var h = '<div class="aro-note"><b>Why line sizing matters.</b> A line is not selected only by its nominal size. '
      + 'Its bore controls velocity, pressure drop, pump/compressor duty, noise, erosion, vibration, solids deposition and the pressure available at the destination. '
      + 'The selected NPS/schedule is therefore a screening result that must pass the phase-specific checks below before it is issued.</div>';
    h += '<div class="aro-sec"><h4>1 · START WITH THE SERVICE, NOT THE PIPE</h4><table class="aro-tbl"><tr><th>Phase</th><th>What changes the method</th><th>Minimum information before calculation</th><th>Primary checks</th></tr>'
      + '<tr><td><b>Single-phase liquid</b></td><td>Density and viscosity are approximately constant; incompressible Darcy loss is normally valid.</td><td>Flow, density, viscosity, temperature, line length/elevation, material/roughness, fittings and allowable ΔP.</td><td>Velocity, Reynolds number, Darcy–Weisbach loss, fittings, static head, downstream pressure and erosion limit.</td></tr>'
      + '<tr><td><b>Slurry</b></td><td>Solids can settle at low velocity and erode at high velocity; mixture properties replace clean-liquid assumptions.</td><td>Liquid and solids density, solids concentration, particle size/shape, viscosity, route and material/liner.</td><td>Critical deposition velocity, operating margin above deposition, erosion at bends, wear allowance and pumpability.</td></tr>'
      + '<tr><td><b>Gas</b></td><td>Density changes with pressure and temperature; compressibility and Mach number matter.</td><td>Mass flow, molecular weight/Z or density, inlet pressure/temperature, allowable ΔP, length, fittings and roughness.</td><td>Compressible pressure-drop method, Mach number, velocity/noise, choking and downstream pressure.</td></tr>'
      + '<tr><td><b>Steam</b></td><td>Steam is compressible; saturated steam can condense and needs drainage.</td><td>Mass flow, pressure, temperature or steam quality, allowable ΔP, route, insulation and condensate details.</td><td>Compressible ΔP, velocity, dryness/condensate, drip legs, traps, water hammer and noise.</td></tr>'
      + '<tr><td><b>Two-phase</b></td><td>Liquid and vapour have different velocities and flow regimes; a single-phase friction factor is not sufficient.</td><td>Liquid/gas rates, pressures, temperatures, densities, viscosities, quality/void fraction, route and allowable ΔP.</td><td>Flow regime, holdup, acceleration/static/friction losses, slugging, erosion and separator/inlet conditions.</td></tr></table></div>';
    h += '<div class="aro-sec"><h4>2 · COMMON SEQUENCE — ' + esc(phase.toUpperCase()) + '</h4><ol>'
      + '<li><b>Define the operating envelope:</b> normal, minimum, maximum and start-up flow; inlet and required outlet pressure; temperature range; upset cases.</li>'
      + '<li><b>Validate the phase:</b> confirm liquid, slurry, gas, steam or two-phase at the operating pressure and temperature. If flashing, boiling, condensation or solids settling can occur, do not use the liquid-only method.</li>'
      + '<li><b>Select a first bore:</b> use a documented velocity/design criterion and a standard pipe inside diameter—not nominal diameter alone.</li>'
      + '<li><b>Calculate:</b> area → velocity → Reynolds/flow regime → friction factor or phase correlation → straight-pipe, fitting and elevation losses → downstream pressure.</li>'
      + '<li><b>Verify back:</b> compare calculated ΔP, velocity, erosion/noise/settling limit and available downstream pressure with the design limits. Iterate to another NPS/schedule if any check fails.</li>'
      + '<li><b>Issue only after review:</b> confirm material, wall/schedule, corrosion allowance, pressure class, valves/fittings/supports and the vendor/equipment nozzle constraints.</li></ol></div>';
    h += '<div class="aro-sec"><h4>3 · LIQUID METHOD — GOVERNING EQUATIONS AND APPLICABILITY</h4><table class="aro-tbl"><tr><th>Step</th><th>Equation</th><th>Why / when it applies</th></tr>'
      + '<tr><td>Area and velocity</td><td><b>A = πD²/4; v = Q/A</b></td><td>Continuity for a full liquid pipe. Uses inside diameter D and actual volumetric flow Q.</td></tr>'
      + '<tr><td>Flow regime</td><td><b>Re = ρvD/μ</b></td><td>Chooses the laminar or turbulent friction treatment. Use the actual liquid viscosity at operating temperature.</td></tr>'
      + '<tr><td>Friction factor</td><td><b>f = 64/Re</b> (laminar); Colebrook/Swamee–Jain (turbulent)</td><td>Darcy friction factor uses relative roughness ε/D. Do not use the turbulent correlation in laminar flow.</td></tr>'
      + '<tr><td>Straight run</td><td><b>ΔP = f(L/D)(ρv²/2)</b></td><td>Darcy–Weisbach for incompressible single-phase liquid through constant-bore pipe.</td></tr>'
      + '<tr><td>Fittings</td><td><b>ΔP = ΣK(ρv²/2)</b></td><td>Local losses for elbows, valves, reducers, entrances and exits. K values must match the fitting configuration.</td></tr>'
      + '<tr><td>Elevation</td><td><b>ΔP = ρgΔz</b></td><td>Static pressure change; positive elevation consumes pressure, negative elevation recovers it.</td></tr>'
      + '<tr><td>Total and back-check</td><td><b>ΔP_total = ΔP_f + ΔP_K + ρgΔz + ΔP_equipment</b></td><td>Compare against the allowed drop and available destination pressure; then check velocity and erosional screening.</td></tr></table></div>';
    h += '<div class="aro-sec"><h4>Liquid pressure and phase screening</h4><p>P<sub>out,g</sub> = P<sub>in,g</sub> − ΔP<sub>total</sub>; check P<sub>out,g</sub> ≥ P<sub>required,g</sub> and P<sub>in,g</sub> ≤ P<sub>allowable,g</sub>. Pressures and ΔP are in bar, with g denoting gauge pressure. Obtain destination pressure and allowable pressure at design temperature from the project and piping specification; also check local maxima, surge and components.</p><p>For mixed-bore routes, calculate A<sub>i</sub> = πD<sub>i</sub>²/4 and v<sub>i</sub> = Q/A<sub>i</sub> for each leg, then sum f<sub>i</sub>(L<sub>i</sub>/D<sub>i</sub>)ρv<sub>i</sub>²/2 + K<sub>i</sub>ρv<sub>i</sub>²/2 + ρgΔz<sub>i</sub>. Add the endpoint velocity-head change ρ(v<sub>out</sub>² − v<sub>in</sub>²)/2 and equipment loss. Q is m³/s, D and L are m, v is m/s, ρ is kg/m³, g is m/s², f and K are dimensionless; results are Pa (100,000 Pa/bar). Verify reducer K values and matching pressure taps.</p><p>For endpoint flashing screening, min(P<sub>in,g</sub>, P<sub>out,g</sub>) + P<sub>atm</sub> &gt; P<sub>vap,a</sub>; P<sub>atm</sub> = 1.01325 bar(a), P<sub>vap,a</sub> is absolute vapour pressure at operating temperature. This does not check low points in pressure at valves, high elevation or temperature changes. For pump suction, check NPSH available against vendor NPSH required and margin separately.</p></div>';
    h += '<div class="aro-sec"><h4>Liquid route boundary pressure</h4><p>For each drawn leg, P<sub>next,g</sub> = P<sub>previous,g</sub> − ΔP<sub>leg</sub> − ρ(v<sub>next</sub>² − v<sub>previous</sub>²)/2. Use Pa for pressure and kg/m³ for density; divide by 100,000 to convert Pa to bar. The leg change contains friction, fittings and elevation. Compare the lowest calculated boundary pressure plus atmospheric pressure with the absolute vapour pressure at operating temperature. The equipment loss is placed at the outlet because its location is not specified. This is a screening estimate: pressure at a valve throat or inside equipment, transient pressure and fluid temperature changes are not resolved.</p></div>';
    h += '<div class="aro-sec"><h4>Pipe pressure screening</h4><p>Compare P<sub>max,g</sub> = max(P<sub>boundary,g</sub>) with P<sub>allowable,g</sub>, both in bar(g). P<sub>max,g</sub> includes calculated leg inlets and outlets; P<sub>allowable,g</sub> is the project-entered piping limit at design temperature. A downhill segment can make pressure higher than at the inlet. This steady-flow screen does not replace code design, design pressure, surge analysis or individual component ratings.</p></div>';
    h += '<div class="aro-sec"><h4>4 · INDUSTRIAL THUMB RULES — SCREENING, NOT A SUBSTITUTE FOR THE DESIGN BASIS</h4><ul>'
      + '<li>Liquid transfer: choose velocity for acceptable pressure loss, noise and erosion; reduce pump suction velocity where NPSH is sensitive.</li>'
      + '<li>Slurry: operate above deposition velocity and below the erosion/wear limit; use long-radius bends and suitable lining where required.</li>'
      + '<li>Gas/steam: size with a compressible method when pressure changes are material; verify Mach number and noise, not velocity alone.</li>'
      + '<li>Two-phase: establish the flow regime first; homogeneous liquid calculations cannot predict slugging or liquid holdup.</li></ul></div>';
    h += '<div class="aro-sec"><h4>5 · PIPING MATERIAL SPECIFICATION (PMS), SCHEDULE AND ROUGHNESS</h4><p>PMS identifies the permitted material of construction (MOC), pipe class, pressure–temperature rating, corrosion allowance, wall thickness, joints, valves and fittings for each service. NPS is nominal: use the selected schedule’s actual inside diameter D = OD − 2t. Schedule alone does not establish the allowable pressure or a complete piping class.</p><table class="aro-tbl"><tr><th>Choice</th><th>Design implication</th></tr><tr><td>Carbon steel</td><td>Common for compatible water, hydrocarbons and steam; verify corrosion allowance and temperature.</td></tr><tr><td>Stainless steel / alloy</td><td>Selected for chemistry, hygiene or corrosion; chloride, temperature and stress corrosion still matter.</td></tr><tr><td>Lined steel / polymer</td><td>Can reduce corrosion or wear; verify liner, pressure and temperature limits and effective bore.</td></tr><tr><td>Schedule 10, 40, 80, 160</td><td>Illustrative schedule designations: dimensions vary with NPS and material standard. Obtain OD and wall from the applicable B36.10M/B36.19M table and the project PMS.</td></tr></table><p>Absolute hydraulic roughness ε is a length, commonly entered in mm; relative roughness ε/D is dimensionless and requires the same units. New commercial steel is often screened around 0.045 mm, but corrosion, deposits, lining and ageing can change the effective value.</p></div>';
    h += '<div class="aro-sec"><h4>Representative pipe schedule chart — inside diameter, inches</h4><p>Illustrative values from the application’s pipe table. Confirm the applicable material standard and project PMS before selecting a wall or pressure class.</p><table class="aro-tbl"><tr><th>NPS</th><th>OD</th><th>Sch 10 ID</th><th>Sch 40 ID</th><th>Sch 80 ID</th><th>Sch 160 ID</th></tr><tr><td>1</td><td>1.315</td><td>1.097</td><td>1.049</td><td>0.957</td><td>0.815</td></tr><tr><td>2</td><td>2.375</td><td>2.157</td><td>2.067</td><td>1.939</td><td>1.687</td></tr><tr><td>4</td><td>4.500</td><td>4.260</td><td>4.026</td><td>3.826</td><td>3.438</td></tr><tr><td>6</td><td>6.625</td><td>6.357</td><td>6.065</td><td>5.761</td><td>5.187</td></tr><tr><td>8</td><td>8.625</td><td>8.329</td><td>7.981</td><td>7.625</td><td>6.813</td></tr></table><p>1 in = 25.4 mm. Wall thickness = (OD − ID)/2; the permitted thickness and pressure rating require the applicable code and corrosion allowance.</p></div>';
    h += '<div class="aro-sec"><h4>6 · FRICTION, EQUIVALENT LENGTH AND MOMENTUM</h4><p>For a full single-phase pipe, Darcy friction factor f<sub>D</sub> = 64/Re in laminar flow. The Moody chart plots the Darcy factor against Re and ε/D; f<sub>D</sub> = 4f<sub>Fanning</sub>. Transition is uncertain and should be checked rather than treated as a sharp universal boundary.</p><p><b>Colebrook–White (implicit):</b> 1/√f = −2 log₁₀[ε/(3.7D) + 2.51/(Re√f)]. <b>Swamee–Jain (explicit):</b> f = 0.25/[log₁₀(ε/(3.7D) + 5.74/Re⁰·⁹)]². <b>Churchill:</b> f = 8[(8/Re)¹² + (A+B)⁻¹·⁵]¹/¹², A = [2.457 ln(1/((7/Re)⁰·⁹+0.27ε/D))]¹⁶, B = (37530/Re)¹⁶. Colebrook is a common turbulent reference; explicit approximations differ with range and roughness, and none guarantees accuracy outside its domain.</p><p><b>Equivalent length:</b> L<sub>eq</sub> = ΣK D/f; ΔP<sub>friction+fittings</sub> = f[(L + L<sub>eq</sub>)/D]ρv²/2. Use the same Darcy f and actual fitting K basis; add elevation and equipment losses separately. <b>Momentum flux:</b> ρv² (Pa) is a screening quantity: state whether density and velocity describe the liquid, gas, superficial phase or mixture. It is not a universal erosion limit.</p><p><b>Erosional velocity:</b> API RP 14E form v<sub>e</sub> = C/√ρ uses the standard’s prescribed units and service factor C; convert the result before comparing with actual velocity. Confirm applicability to solids, corrosion, flow regime and equipment. A design is acceptable only if all project velocity, pressure-drop, pressure-rating, erosion and destination-pressure criteria pass.</p></div>';
    h += '<div class="aro-sec"><h4>7 · TWO-PHASE PATTERNS — SCHEMATIC CROSS-SECTIONS / PATHS</h4><p>Blue represents liquid and white or bubbles represent gas. These diagrams illustrate possible distributions, not calculated flow-regime maps.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px">'
      + [['Bubbly','◯  •  ◯  •  ◯','Small gas bubbles in continuous liquid; e.g. aerated water.'],['Stratified smooth','━━━━━━<br>~~~~~~~~','Gas above liquid with a smooth interface in a near-horizontal line.'],['Stratified wavy','━━━━━━<br>∿∿∿∿∿∿','Gas shear creates waves at the liquid interface.'],['Plug / elongated bubble','━━ ◖━━━━◗ ━━','Elongated gas pockets separated by liquid in a horizontal line.'],['Slug','██ ◖━━◗ ███','Large gas pockets alternate with liquid slugs; transient loads can be important.'],['Annular','▰ ▱ ▱ ▱ ▰','Liquid film at wall, gas-rich core; entrained droplets may occur.'],['Mist / dispersed droplets','•  ·  •  ·  •','Droplets dispersed in a continuous gas stream.']].map(function(x){return '<div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px;min-width:0"><b>'+x[0]+'</b><div style="font-size:20px;letter-spacing:2px;color:#2563eb;line-height:1.2;margin:8px 0">'+x[1]+'</div><div style="font-size:11px;line-height:1.5">'+x[2]+'</div></div>';}).join('') + '</div><p>Horizontal lines can exhibit gravity-driven stratification; vertical lines commonly exhibit bubbly, slug/churn and annular regimes. A superficial-velocity threshold alone cannot establish the pattern: orientation, densities, surface tension, diameter and flow history matter.</p><p><b>Froude number:</b> Fr = v/√(gD), a measure of inertia relative to gravity. Specify the velocity and diameter used. It helps assess gravity’s influence but does not independently predict a horizontal or vertical multiphase regime. <b>Reynolds number:</b> Re = ρvD/μ compares inertia with viscous effects; for multiphase flow state the phase or mixture basis explicitly.</p></div>';
    h += '<div class="aro-sec"><h4>8 · SERVICES AND FINAL CHECKLIST</h4><p>Oil and gas / petrochemical services may require liquid, gas or multiphase routes depending on phase envelope; steam distribution needs steam/condensate checks; food and textile utilities commonly use liquid water or steam, with sanitary material and cleaning requirements where relevant. Water treatment, ETP and fire-water networks generally start with single-phase liquid methods; solids-bearing ETP streams may require slurry checks. Select the phase and project specification, not the industry label alone.</p><ol><li>Confirm normal, minimum, maximum and design flow, margins, pressure, temperature and fluid phase.</li><li>Check unit conversions, operating density and viscosity at conservative conditions.</li><li>Use the approved PMS, pipe class, schedule, actual bore, corrosion allowance and roughness.</li><li>Include actual route length, elevation and valve/fitting counts from the isometric or 3D model; confirm K or equivalent-length basis.</li><li>Compare actual velocity, erosional screening, Reynolds regime, downstream pressure and total pressure drop with project limits.</li><li>Compare standard sizes economically: small bore increases pumping energy; larger bore increases pipe, valve, fitting and support cost. Verify pump NPSH, water hammer, noise, vibration and maintenance as applicable.</li></ol><p>References: <a href="https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1012-92_VOL3.pdf" target="_blank" rel="noopener">DOE fluid flow handbook</a>; <a href="https://netl.doe.gov/sites/default/files/2018-05/BC15150_Final.pdf" target="_blank" rel="noopener">NETL multiphase flow patterns</a>. Applicable codes and vendor/project specifications govern final selection.</p></div>';
    return h;
  }
  function openLineReference() {
    modal('LINE SIZING REFERENCE — METHODS, INPUTS AND CHECKS', lineReferenceHtml(), null,
      { viewTools: true, subject: 'line sizing reference' });
  }

  /* ═══ 5 · CALCULATION TRACE ════════════════════════════════════════
     A trace is the working: the equation as it is written in the reference,
     the same equation with this design's numbers substituted, and the result.
     Modules that publish a trace supply their own; for the rest it is derived
     here from the data they already publish, which is exactly the same
     arithmetic and avoids nine parallel implementations drifting apart. */
  function num(v, dp) {
    if (v == null || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(3);
    return v.toFixed(dp == null ? 3 : dp);
  }
  function step(title, formula, subst, result, note) {
    return { title: title, formula: formula, subst: subst, result: result, note: note };
  }

  function pumpTrace() {
    var s = window.state && window.state.pump;
    if (!s || !s.calculated) return null;
    var i = s.inputs, r = s.results, T = [];
    var tankMode = (i.tankMode || i.sucSourceType || 'open_flooded');
    if (tankMode === 'atmospheric') tankMode = 'open_flooded';
    if (tankMode === 'pressurized') tankMode = 'closed_tank';
    var isOpenTank = tankMode !== 'closed_tank';
    var tankLabel = tankMode === 'open_lift' ? 'Open tank — suction lift (pump above liquid level)'
      : (tankMode === 'closed_tank' ? 'Closed tank — pressurized or vacuum' : 'Open tank — flooded suction (pump below liquid level)');
    // Match the gravity used by the live pump solver, not a different rounded constant.
    var g = 9.81;
    var tankHeadM = (i.vesselPressA * 100000) / (i.rho * g);
    var suctionLossHeadM = (i.sucDp * 100000) / (i.rho * g);
    var qM3s = r.designVolFlow / 3600;
    var targetSucArea = qM3s / i.targetSucVel;
    var targetDisArea = qM3s / i.targetDisVel;
    var targetSucIdMm = Math.sqrt(4 * targetSucArea / Math.PI) * 1000;
    var targetDisIdMm = Math.sqrt(4 * targetDisArea / Math.PI) * 1000;
    var staticDischM = i.zDisch - i.zPump;
    var staticDischBar = (i.rho * g * staticDischM) / 100000;
    var vpModel = window.AROVP;
    var vpFluid = vpModel && vpModel.fluids && vpModel.fluids[i.fluidKey];
    var vpKey = vpFluid && vpFluid.key;
    /* Water has two Antoine fits; use the same branch as aro-vapour.js. */
    if (vpKey === 'water' && i.tempMaxC > 100) vpKey = 'waterHi';
    var vpAntoine = vpModel && vpModel.antoine && vpKey ? vpModel.antoine[vpKey] : null;
    var vpExponent = vpAntoine ? vpAntoine.A - vpAntoine.B / (vpAntoine.C + i.tempMaxC) : NaN;
    var vpMmHg = isFinite(vpExponent) ? Math.pow(10, vpExponent) : NaN;
    var vpWaterAntoine = vpModel && vpModel.antoine ? (i.tempMaxC > 100 ? vpModel.antoine.waterHi : vpModel.antoine.water) : null;
    var vpWaterExponent = vpWaterAntoine ? vpWaterAntoine.A - vpWaterAntoine.B / (vpWaterAntoine.C + i.tempMaxC) : NaN;
    var vpWaterMmHg = isFinite(vpWaterExponent) ? Math.pow(10, vpWaterExponent) : NaN;
    var vpWorking;
    if (i.vpSource === 'user') {
      vpWorking = 'Selected fluid = ' + (i.fluidVal || i.fluidKey || 'user-defined fluid') + '.\n'
        + 'P_v = ' + num(r.pVapBarA, 5) + ' bar a was entered by the user; the Antoine correlation is not applied to this value.';
    } else if (i.fluidState === 'saturated') {
      vpWorking = 'Saturated liquid: P_v = P_surface = ' + num(r.pVapBarA, 5) + ' bar a.\n'
        + 'At the bubble point, surface pressure and vapour pressure cancel in the free-surface NPSHa form.';
    } else if (vpFluid && vpFluid.kind === 'aqueous' && vpWaterAntoine) {
      vpWorking = 'Selected fluid = ' + (vpFluid.label || i.fluidKey || 'aqueous solution') + '; water activity a_w = ' + num(vpFluid.aw, 4) + '.\n'
        + 'Water Antoine: log₁₀(Pw/mmHg) = A − B/(C + T)\n'
        + 'A = ' + num(vpWaterAntoine.A, 5) + '; B = ' + num(vpWaterAntoine.B, 3) + '; C = ' + num(vpWaterAntoine.C, 3) + '; T = ' + num(i.tempMaxC, 2) + ' °C\n'
        + 'log₁₀(Pw/mmHg) = ' + num(vpWaterAntoine.A, 5) + ' − ' + num(vpWaterAntoine.B, 3) + ' / (' + num(vpWaterAntoine.C, 3) + ' + ' + num(i.tempMaxC, 2) + ') = ' + num(vpWaterExponent, 5) + '\n'
        + 'Pw = 10^' + num(vpWaterExponent, 5) + ' = ' + num(vpWaterMmHg, 3) + ' mmHg; P_v = a_w × Pw × 0.00133322 = ' + num(r.pVapBarA, 5) + ' bar a.';
    } else if (vpAntoine) {
      vpWorking = 'Selected fluid = ' + (vpFluid.label || i.fluidKey || 'fluid') + '.\n'
        + 'Antoine: log₁₀(P_v/mmHg) = A − B/(C + T)\n'
        + 'A = ' + num(vpAntoine.A, 5) + '; B = ' + num(vpAntoine.B, 3) + '; C = ' + num(vpAntoine.C, 3) + '; T = ' + num(i.tempMaxC, 2) + ' °C\n'
        + 'log₁₀(P_v/mmHg) = ' + num(vpAntoine.A, 5) + ' − ' + num(vpAntoine.B, 3) + ' / (' + num(vpAntoine.C, 3) + ' + ' + num(i.tempMaxC, 2) + ') = ' + num(vpExponent, 5) + '\n'
        + 'P_v = 10^' + num(vpExponent, 5) + ' = ' + num(vpMmHg, 3) + ' mmHg\n'
        + 'P_v = ' + num(vpMmHg, 3) + ' × 0.00133322 = ' + num(r.pVapBarA, 5) + ' bar a.';
    } else {
      vpWorking = 'Selected fluid = ' + (i.fluidVal || i.fluidKey || 'user-defined fluid') + '.\n'
        + 'P_v = ' + num(r.pVapBarA, 5) + ' bar a (entered or supplied by the active fluid-property basis).';
    }
    var famSel = window.pumpAdvancedState && window.pumpAdvancedState.familySelection;
    var famId = window.pumpDecisionState && window.pumpDecisionState.override && window.pumpDecisionState.override.family;
    var selectedFamily = famSel && famSel.ready ? (famSel.ranked.filter(function (f) { return f.id === famId; })[0] || famSel.top) : null;
    var isHosePump = selectedFamily && /hose|peristaltic/i.test(selectedFamily.name || '');
    var isCentrifugalFamily = !selectedFamily || !/POSITIVE DISPLACEMENT|piston|plunger|vane|lobe|screw|gear|peristaltic/i.test(
      String(selectedFamily.name || '') + ' ' + String(selectedFamily.category || '') + ' ' + String(selectedFamily.id || ''));
    var powerBoth = function (kw, dp) {
      if (!isFinite(kw)) return '—';
      return num(kw, dp == null ? 3 : dp) + ' kW (' + num(kw * 1.34102209, dp == null ? 3 : dp) + ' HP)';
    };
    T.push(step('1 · Design flow',
      'Q_design = Q_normal × (1 + margin/100)',
      'Q_normal = ' + num(i.volFlowM3hr, 2) + ' m³/h; margin = ' + num(i.margin, 1) + '%; Q_design = ' + num(i.volFlowM3hr, 2) + ' × (1 + ' + num(i.margin, 1) + '/100) m³/h',
      num(r.designVolFlow, 2) + ' m³/h',
      'Flow margin is an entered design assumption; verify the project duty and required rated flow.'));
    /* The selected bore fixes suction velocity, which fixes the velocity
       head used in the Bernoulli suction balance.  Keep this calculation
       immediately after design flow so the dependency is visible. */
    T.push(step('2 · Nozzle sizing — continuity equation',
      'Q = vA; A = Q/v; D = √(4A/π); v_selected = 4Q/(πD_selected²)',
      'Q = ' + num(r.designVolFlow, 3) + ' m³/h / 3600 = ' + num(qM3s, 7) + ' m³/s\n'
        + 'Suction target: A = Q/v = ' + num(qM3s, 7) + ' / ' + num(i.targetSucVel, 2) + ' = ' + num(targetSucArea, 7) + ' m²; D = √(4A/π) = ' + num(targetSucIdMm, 1) + ' mm\n'
        + 'Discharge target: A = Q/v = ' + num(qM3s, 7) + ' / ' + num(i.targetDisVel, 2) + ' = ' + num(targetDisArea, 7) + ' m²; D = √(4A/π) = ' + num(targetDisIdMm, 1) + ' mm\n'
        + 'Selected suction: D = ' + num(r.d_suction_mm, 1) + ' mm; v = 4 × ' + num(qM3s, 7) + ' / (π × ' + num(r.d_suction_mm / 1000, 5) + '²) = ' + num(r.velCheckSuc, 3) + ' m/s\n'
        + 'Selected discharge: D = ' + num(r.d_discharge_mm, 1) + ' mm; v = 4 × ' + num(qM3s, 7) + ' / (π × ' + num(r.d_discharge_mm / 1000, 5) + '²) = ' + num(r.velCheckDis, 3) + ' m/s',
      'Selected suction: NPS ' + (r.checkSucNozzle ? r.checkSucNozzle.nps : (r.sucNozzle ? r.sucNozzle.nps : '—')) + ' · ID ' + num(r.d_suction_mm, 1) + ' mm · ' + num(r.velCheckSuc, 2) + ' m/s\n'
        + 'Selected discharge: NPS ' + (r.checkDisNozzle ? r.checkDisNozzle.nps : (r.disNozzle ? r.disNozzle.nps : '—')) + ' · ID ' + num(r.d_discharge_mm, 1) + ' mm · ' + num(r.velCheckDis, 2) + ' m/s',
      (isHosePump ? 'Selected family uses a hose/tube connection: confirm manufacturer hose ID, pressure rating and end fitting; ASME pipe NPS is not the final hose selection.' : 'The selected suction velocity is used in Step 6 to calculate velocity head. The nozzle suggestion checks suction 0.5–1.5 m/s and discharge 1.5–3.0 m/s as preliminary bands; a standard bore may not meet them at every duty. Confirm targets, final nozzle size, flange rating and allowable nozzle load with the project and pump vendor. Standard-pipe screening uses ASME B36.10M.')));
    T.push(step('3 · Vapour pressure at the suction condition',
      i.vpSource === 'user' ? 'P_v = user-entered vapour pressure' : (i.fluidState === 'saturated' ? 'P_v = P_surface  (saturated liquid)' : 'log₁₀(P_v/mmHg) = A − B/(C + T)  — Antoine'),
      vpWorking + '\nP_v head = P_v/(ρg) = ' + num(r.pVapBarA * 100000, 1) + ' Pa / (' + num(i.rho, 1) + ' × ' + g.toFixed(5) + ') = ' + num(r.pVapM, 3) + ' m.',
      'P_v = ' + num(r.pVapBarA, 5) + ' bar a = ' + num(r.pVapM, 3) + ' m liquid head',
      i.vpBasis));
    T.push(step('4 · Selected tank arrangement',
      tankMode === 'open_lift'
        ? 'Open-tank suction lift: NPSHa = H_atm − H_lift − h_f − H_v'
        : (tankMode === 'closed_tank'
          ? 'Closed tank: NPSHa = P_tank,abs/(ρg) + H_s − h_f − H_v'
          : 'Open-tank flooded suction: NPSHa = H_atm + H_s − h_f − H_v'),
      tankLabel + '; selected surface pressure = ' + num(i.vesselPressA, 4) + ' bar a',
      isOpenTank ? 'Atmospheric boundary condition, P_surface = P_atm' : 'Closed-vessel boundary condition, P_surface = P_atm + P_gauge',
      'H_s is signed: positive when the liquid surface is above the pump centreline and negative for suction lift.'));
    T.push(step('5 · Low liquid level from the vessel geometry',
      'z_LLL = z_vessel base + H_vessel × (LLL % / 100)',
      'z_vessel base = ' + num(i.zVessel, 3) + ' m\nH_vessel = ' + num(i.vesselHeight, 3)
        + ' m\nLLL = ' + num(i.lllPercent, 2) + ' % = ' + num(i.lllPercent / 100, 4),
      'z_LLL = ' + num(i.zVessel, 3) + ' + (' + num(i.vesselHeight, 3) + ' × ' + num(i.lllPercent / 100, 4)
        + ') = ' + num(i.lll, 3) + ' m',
      'All elevations use plant grade as datum. The liquid level is no longer inferred from the vessel base elevation.'));
    T.push(step('6 · Bernoulli suction balance — NPSHa (head basis)',
      'P_surface/(ρg) + z_surface = P_suction/(ρg) + v_s²/(2g) + z_pump + h_f\nNPSHa = P_suction/(ρg) + v_s²/(2g) − P_v/(ρg)',
      'ρ = ' + num(i.rho, 1) + ' kg/m³; g = ' + g.toFixed(5) + ' m/s²\n'
        + 'Surface pressure head = ' + num(i.vesselPressA * 100000, 1) + ' Pa / (' + num(i.rho, 1) + ' × ' + g.toFixed(5) + ') = ' + num(tankHeadM, 3) + ' m\n'
        + 'Static suction head H_s = z_LLL − z_pump = ' + num(i.lll, 3) + ' − ' + num(i.zPump, 3) + ' = ' + num(r.Hs, 3) + ' m\n'
        + 'Suction loss h_f = ΔP_suction/(ρg) = ' + num(i.sucDp * 100000, 1) + ' Pa / (' + num(i.rho, 1) + ' × ' + g.toFixed(5) + ') = ' + num(suctionLossHeadM, 3) + ' m\n'
        + 'Suction velocity head v_s²/(2g) = ' + num(r.velCheckSuc, 3) + '² / (2 × ' + g.toFixed(5) + ') = ' + num(r.sucVelHead, 4) + ' m\n'
        + 'Pressure/head conversion: 1 bar = 10⁵/(ρg) = ' + num(100000 / (i.rho * g), 5) + ' m liquid; 1 m liquid = ' + num((i.rho * g) / 100000, 7) + ' bar\n'
        + 'Flange static pressure P_suction,static = P_surface + ρgH_s/10⁵ − ΔP_suction − ρv_s²/(2×10⁵)\n'
        + '= ' + num(i.vesselPressA, 8) + ' + ' + num((i.rho * g * r.Hs) / 100000, 8) + ' − ' + num(i.sucDp, 8) + ' − ' + num(r.sucVelHeadBar, 8) + ' = ' + num(r.pSucA, 8) + ' bar a\n'
        + '= ' + num(r.pSucA, 8) + ' × 10⁵/(' + num(i.rho, 1) + ' × ' + g.toFixed(5) + ') = ' + num((r.pSucA * 100000) / (i.rho * g), 3) + ' m liquid\n'
        + 'P_suction,total = P_suction,static + ρv_s²/(2×10⁵) = ' + num(r.pSucA, 8) + ' + ' + num(r.sucVelHeadBar, 8) + ' = ' + num(r.pSucTotalA, 8) + ' bar a = ' + num((r.pSucTotalA * 100000) / (i.rho * g), 3) + ' m liquid\n'
        + 'Displayed terms are rounded; the calculation uses the stored values above, so a last-digit difference is not a calculation error.\n'
        + 'The velocity head returns in NPSHa, so NPSHa = H_surface + H_s − h_f − H_v.',
      'NPSHa = ' + num(tankHeadM, 3) + ' + ' + num(r.Hs, 3) + ' − ' + num(suctionLossHeadM, 3)
        + ' − ' + num(r.pVapM, 3) + ' = ' + num(r.npsha, 3) + ' m',
      'The final NPSHa arithmetic is entirely in metres of pumped liquid. H_s is positive for flooded suction and negative for suction lift.'));
    T.push(step('7 · NPSH margin and NPSHr source',
      'margin = NPSHa − NPSHr; preliminary screening threshold = max(1 m, 0.10 × NPSHr)',
      Number.isFinite(r.npshMargin) && Number.isFinite(i.npshr)
        ? num(r.npsha, 3) + ' − ' + num(i.npshr, 3) + ' = ' + num(r.npshMargin, 3) + ' m against a requirement of ' + num(r.npshReq, 3) + ' m'
        : 'NPSH margin cannot be calculated without a valid NPSHa and NPSHr.',
      Number.isFinite(r.npshMargin) && Number.isFinite(i.npshr)
        ? num(r.npshMargin, 3) + ' m — ' + (r.npshCodeOk ? 'screening threshold met' : 'screening threshold not met')
        : 'DATA REQUIRED — NPSH margin and screening threshold cannot be assessed.',
      'This threshold is a software assumption, not a verified standard requirement. NPSHr source: ' + (r.npshrSource || '—') + '. Confirm vendor NPSH3 and project criteria.'));
    T.push(step('7A · Vapour-pressure safety margin',
      'Static flange margin = (P_suction,abs − P_vapour)/(ρg)',
      'P_suction,abs = ' + num(r.pSucA, 5) + ' bar(a); P_vapour = ' + num(r.pVapBarA, 5) + ' bar(a); ρ = ' + num(i.rho, 1) + ' kg/m³',
      '(P_suction,abs − P_vapour) × 100000/(ρ × 9.81) = ' + num(r.vpSafetyMargin, 3) + ' m',
      'Static pressure margin excludes suction velocity head. NPSHa includes it; compare NPSHa with vendor NPSHr separately.'));
    if (r.seriesNetwork) {
      ['suction','discharge'].forEach(function(side) {
        var net=r.seriesNetwork[side];
        if (!net.valid) { T.push(step('Series piping — '+side, 'ΔP = Σ[f(L/D) + K]ρv²/2', net.reason, 'DATA REQUIRED', 'Enter each series segment; elevations are already in the boundary energy balance.')); return; }
        if(net.branches) T.push(step(side+' parallel flow balance', 'ΣQᵢ = Qtotal; ΔPᵢ = ΔPcommon', net.branches.map(function(b){return b.name+': Q = '+num(b.Q,4)+' m³/h, ΔP = '+num(b.dp_bar,5)+' bar';}).join('; '), 'Common ΔP = '+num(net.dp_bar,5)+' bar', 'Common nodes and equal elevations are assumed; add common pipes outside this approximation.'));
        net.segments.forEach(function(s,j){T.push(step(side+' '+(s.branch ? 'branch '+s.branch+' ' : '')+'segment '+(j+1), 'v = Q/A; Re = ρvD/μ; ΔP = [f(L/D)+K]ρv²/2',
          'L = '+num(s.L,2)+' m; ID = '+num(s.D,2)+' mm; ε = '+num(s.eps,4)+' mm; K = '+num(s.K,2)+'; v = '+num(s.v,3)+' m/s; Re = '+num(s.Re,0)+'; Darcy f = '+num(s.f,5),
          'Friction '+num(s.major,5)+' bar; fittings '+num(s.minor,5)+' bar',s.transition ? 'Transition flow: friction estimate is uncertain.' : 'Check K and roughness against the project piping basis.')); });
      });
    }
    T.push(step('8 · Discharge pressure and differential head',
      'P_discharge,total,g = P_destination,g + ρg(z_destination − z_pump)/10⁵ + ΔP_discharge\nP_discharge,static = P_discharge,total − ρv_discharge²/(2×10⁵)\nH = (P_discharge,total,a − P_suction,total,a) × 10⁵/(ρg)',
      'Destination pressure = ' + num(i.destA, 5) + ' bar g\n'
        + 'Static discharge lift = z_destination − z_pump = ' + num(i.zDisch, 3) + ' − ' + num(i.zPump, 3) + ' = ' + num(staticDischM, 3) + ' m\n'
        + 'Static pressure = ρgΔz/10⁵ = ' + num(i.rho, 1) + ' × ' + g.toFixed(5) + ' × ' + num(staticDischM, 3) + ' / 100000 = ' + num(staticDischBar, 5) + ' bar\n'
        + 'Discharge piping + fitting loss = ' + num(i.dischargePipeDp, 5) + ' bar; additional equipment loss = ' + num(i.equipmentDp, 5) + ' bar; total = ' + num(i.dischDp, 5) + ' bar\n'
        + 'P_discharge,total,g = ' + num(i.destA, 5) + ' + ' + num(staticDischBar, 5) + ' + ' + num(i.dischDp, 5) + ' = ' + num(r.pDischG + r.disVelHeadBar, 5) + ' bar g\n'
        + 'Discharge velocity-head pressure = ' + num(r.disVelHeadBar, 6) + ' bar; flange static pressure = ' + num(r.pDischG, 5) + ' bar g\n'
        + 'P_discharge,a = ' + num(r.pDischG, 5) + ' + P_atm ' + num(i.pAtm, 5) + ' = ' + num(r.pDischA, 5) + ' bar a\n'
        + 'P_suction,total = P_suction,static + velocity head = ' + num(r.pSucA, 8) + ' + ' + num(r.sucVelHeadBar, 8) + ' = ' + num(r.pSucTotalA, 8) + ' bar a = ' + num((r.pSucTotalA * 100000) / (i.rho * g), 3) + ' m liquid\n'
        + 'ΔP_pump,total = ' + num(r.pDischTotalA, 5) + ' − ' + num(r.pSucTotalA, 5) + ' = ' + num(r.pumpDp, 5) + ' bar = ' + num(r.diffHeadCal, 3) + ' m liquid',
      'H = ' + num(r.pumpDp * 100000, 1) + ' Pa / (' + num(i.rho, 1) + ' × ' + g.toFixed(5) + ') = ' + num(r.diffHeadCal, 3) + ' m',
      'The destination-pressure input is gauge pressure and its surface velocity is assumed negligible. Discharge loss includes the entered straight-pipe and fitting losses.'));
    T.push(step('8A · Shut-off pressure and shut-off head',
      'ΔP_shut-off = ΔP_design × (1 + shut-off margin/100);  P_shut-off,a = P_suction,total + ΔP_shut-off',
      'Design differential pressure = ' + num(r.pumpDp, 5) + ' bar\nShut-off margin = ' + num(i.shutoffMargin, 1) + ' % = ' + num(i.shutoffMargin / 100, 3) + '\nSuction total pressure = ' + num(r.pSucTotalA, 5) + ' bar a',
      'ΔP_shut-off = ' + num(r.pumpDp, 5) + ' × (1 + ' + num(i.shutoffMargin / 100, 3) + ') = ' + num(r.shutoffDp, 5) + ' bar\nP_shut-off,a = ' + num(r.pSucTotalA, 5) + ' + ' + num(r.shutoffDp, 5) + ' = ' + num(r.shutoffPressA, 5) + ' bar a\nH_shut-off = ΔP_shut-off×10⁵/(ρg) = ' + num(r.shutoffHeadCal, 3) + ' m',
      'Screening estimate at flowing suction pressure, not maximum casing pressure. Verify zero-flow suction conditions and the manufacturer curve.'));
    if (r.vendorAssessment) {
      var va = r.vendorAssessment;
      T.push(step('8B · Entered vendor Q–H screening', 'Hvendor(Q) = Hsystem(Q); interpolate between entered Q–H points',
        va.valid ? 'Entered flow range ' + num(va.min, 2) + '–' + num(va.max, 2) + ' m³/h; ' + va.points.length + ' points.' : 'Invalid input: ' + va.reason,
        va.intersections && va.intersections.length ? va.intersections.map(function(p){return 'Intersection ' + num(p.Q, 3) + ' m³/h at ' + num(p.H, 3) + ' m — ' + p.stability + ' screening';}).join('\n') : (va.reason || 'No supported in-range intersection.'),
        'Head-only points do not establish efficiency, NPSHr or BEP. The system curve is a preliminary square-law estimate; confirm with the vendor and the complete hydraulic network.'));
      if (va.performance) {
        var pv = va.performance;
        T.push(step('8C · Entered vendor performance', 'y(Q) = y₁ + (y₂ − y₁)(Q − Q₁)/(Q₂ − Q₁)',
          pv.valid ? 'Flow range ' + num(pv.min,2) + '–' + num(pv.max,2) + ' m³/h; ' + pv.points.length + ' vendor points.' : 'Invalid input: ' + pv.reason,
          Number.isFinite(pv.efficiency) ? 'At Q = ' + num(pv.flow,3) + ' m³/h: efficiency = ' + num(pv.efficiency,2) + ' %, NPSHr = ' + num(pv.npshr,3) + ' m.' : 'No supported in-range performance result.',
          'Linear interpolation only within entered points. Q is flow; y is efficiency or NPSHr. Values are a separate vendor-data check and do not replace the sizing efficiency or NPSHr input.'));
      }
    }
    T.push(step('9 · Hydraulic power',
      'P_hyd = ρ g Q H / 3.6×10⁶',
      num(i.rho, 1) + ' × ' + g.toFixed(3) + ' × ' + num(r.designVolFlow, 2) + ' × ' + num(r.diffHeadCal, 2),
      powerBoth(r.hydPower, 3)));
    T.push(step('10 · Shaft power',
      'P_shaft = P_hyd / η_pump',
      powerBoth(r.hydPower, 3) + ' / ' + num(r.pumpEffVisc, 1) + ' % (effective pump efficiency)',
      powerBoth(r.bhp, 3),
      (r.visc && r.visc.applies)
        ? 'Preliminary viscosity correction: ' + num(r.pumpEffWater, 1)
          + ' % on water → ' + num(r.pumpEffVisc, 1) + ' % at ' + num(r.nu_cSt, 1) + ' cSt.'
        : 'No viscosity correction applied at ν = ' + num(r.nu_cSt, 1) + ' cSt. Verify the efficiency basis and vendor data.'));
    T.push(step('11 · Motor input power (MHP)',
      'MHP = P_shaft / η_motor',
      powerBoth(r.bhp, 3) + ' / ' + num(r.motorEff, 1) + ' %',
      'MHP = ' + powerBoth(r.mhp, 3),
      'MHP here means motor input power at the motor terminals. It includes the motor-efficiency loss and is therefore higher than shaft power.'));
    var apiFactor = r.apiMarginBand && /([0-9.]+)\s*%/.exec(r.apiMarginBand);
    /* API 610's Table 12 band is printed as the required total driver
       percentage (for example 125 %, meaning factor 1.25), unlike the
       user-entered service-factor margin which is an increment. */
    var apiMarginFactor = apiFactor ? Number(apiFactor[1]) / 100 : NaN;
    var sfFactor = 1 + (Number(r.motorSf) || 0) / 100;
    var iecSeries = [0.06, 0.09, 0.12, 0.18, 0.25, 0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75, 90, 110, 132, 160, 200, 250, 315];
    var selectedIndex = iecSeries.indexOf(r.stdMotorKw);
    if (selectedIndex < 0) selectedIndex = iecSeries.findIndex(function (v) { return v >= r.motorSelKw; });
    var seriesWindow = iecSeries.slice(Math.max(0, selectedIndex - 2), Math.min(iecSeries.length, selectedIndex + 3))
      .map(function (v) { return num(v, v < 10 ? 2 : 0) + ' kW' + (v === r.stdMotorKw ? ' [SELECTED]' : (v < r.motorSelKw ? ' [too small]' : '')); }).join('  |  ');
    T.push(step('12 · Driver rating, service factor and preferred motor selection',
      'P_required = P_shaft × governing sizing margin; select the next preferred motor output rating',
      'Software driver screening factor: ' + (isFinite(apiMarginFactor) ? num(apiMarginFactor * 100, 1) + ' % = factor ' + num(apiMarginFactor, 3) : (r.apiMarginBand || '—')) + '\n'
        + 'Entered motor service factor margin: ' + num(r.motorSf, 1) + ' % = factor ' + num(sfFactor, 3) + '\n'
        + 'Governing factor = max(' + (isFinite(apiMarginFactor) ? num(apiMarginFactor, 3) : '—') + ', ' + num(sfFactor, 3) + ') = ' + num(r.usedMarginFactor, 3) + '\n'
        + 'P_required = ' + powerBoth(r.bhp, 3) + ' shaft power × ' + num(r.usedMarginFactor, 3),
      'Required motor rating = ' + powerBoth(r.motorSelKw, 3) + '\nSelected IEC preferred rating = ' + powerBoth(r.stdMotorKw, 2) + '\nMotor loading = P_shaft / selected motor rating × 100 = ' + powerBoth(r.bhp, 3) + ' / ' + powerBoth(r.stdMotorKw, 2) + ' × 100 = ' + num(r.motorLoading, 1) + ' %',
      'Preferred ratings considered by the software: ' + (seriesWindow || '—') + '. Confirm final driver rating and applicable requirements with the vendor. ' + (r.motorStatus || '')));
    if (isCentrifugalFamily) T.push(step('13 · Specific speed and the suction limit',
      'Ns = N√Q / H^0.75  ·  Nss = N√Q / NPSHr^0.75',
      'Selected family: ' + (selectedFamily ? selectedFamily.name : 'selected pump family') + '\nN = '
        + num(r.pumpSpeedRpm, 0) + ' rpm (the selected driver speed; 2900 rpm is the normal 50 Hz two-pole nominal speed, not a universal requirement).\nStages = ' + num(i.pumpStages || r.pumpStages || 1, 0) + ' (only relevant to a multistage centrifugal pump: total head is divided by stages for the impeller index).\n'
        + 'Q = ' + num(r.designVolFlow, 2) + ' m³/h; H = ' + num(r.diffHeadCal, 2) + ' m; NPSHr = ' + num(i.npshr, 2) + ' m',
      'Ns = ' + num(r.Ns, 0) + ' (' + (r.NsType || '—') + '), Nss = ' + num(r.Nss, 0) + ' (US units)',
      'Ns describes the centrifugal impeller hydraulic shape: low Ns normally means radial/high-head, higher Ns trends toward mixed or axial/high-flow. Nss is a suction-recirculation screening index. The software estimates minimum continuous stable flow from Nss: '
        + num(r.mcsfFlow, 2) + ' m³/h, ' + num((r.mcsfFrac || 0) * 100, 0) + ' % of rated. '
        + 'This calculation applies only to centrifugal / impeller pumps. For a centrifugal selection, confirm final Ns/Nss and NPSH3 from the vendor curve. Positive-displacement pumps use the vendor suction limit and are intentionally not assigned centrifugal Ns/Nss here.'));
    return T;
  }

  function lineTrace(id) {
    /* The line modules hand over their own result object, so the trace is
       the very arithmetic that produced the panel. The legacy
       window.lineReportData is the fallback for the older liquid path. */
    var r = (PUB[id] && PUB[id].values) || null;
    if (id === 'line-twophase') {
      if (!r || !isFinite(r.Vmix)) return null;
      var a = r.A;
      return [
        step('0 · Two-phase basis', 'Homogeneous-mixture screening', 'Liquid: ṁ = ' + num(r.Wl, 3) + ' kg/h, ρ = ' + num(r.rhoL, 2) + ' kg/m³; gas: ṁ = ' + num(r.Wg, 3) + ' kg/h, ρ = ' + num(r.rhoG, 2) + ' kg/m³.', 'Flow regime: ' + (r.regime || '—'), 'Mixture properties and flow regime are approximations; use the appropriate multiphase method for the duty.'),
        step('1 · Bore and flow area', 'A = 0.785D²', 'D = ' + num(r.Dmm, 2) + ' mm = ' + num(r.D, 5) + ' m; A = 0.785 × ' + num(r.D, 5) + '²', 'A = ' + num(a, 7) + ' m²', 'The active workbook approximation uses 0.785 for π/4.'),
        step('2 · Superficial and mixture velocities', 'v_sl = Q_l/(3600A); v_sg = Q_g/(3600A); G = (ṁ_l+ṁ_g)/(3600A); v_m = G/ρ_m', 'Q_l = ' + num(r.Ql, 6) + ' m³/h; Q_g = ' + num(r.Qg, 6) + ' m³/h; A = ' + num(a, 7) + ' m²; G = ' + num(r.G, 3) + ' kg/(m²·s).', 'v_sl = ' + num(r.Vsl, 3) + ' m/s; v_sg = ' + num(r.Vsg, 3) + ' m/s; v_m = ' + num(r.Vmix, 3) + ' m/s'),
        step('3 · Mixture Reynolds number', 'Re_m = ρ_m v_m D/(0.001 μ_m)', 'ρ_m = ' + num(r.rhoMix, 3) + ' kg/m³; μ_m = ' + num(r.muMix, 5) + ' cP = ' + num(r.muMix * 0.001, 7) + ' Pa·s; v_m = ' + num(r.Vmix, 3) + ' m/s; D = ' + num(r.D, 5) + ' m.', 'Re_m = ' + num(r.Re, 0) + '; Darcy f = ' + num(r.f, 5), 'Mixture properties follow the active homogeneous screening model.'),
        step('4 · Pressure losses', 'ΔP_f = f(L/D)ρ_m v_m²/2; ΔP_fit = ΣK ρ_m v_m²/2; ΔP_static = ρ_m g Δz', 'f = ' + num(r.f, 5) + '; L = ' + num(r.L, 2) + ' m; D = ' + num(r.D, 5) + ' m; ΣK = ' + num(r.sumK, 2) + '; Δz = ' + num(r.dz, 2) + ' m.', 'Friction = ' + num(r.dpFricPa / 1000, 3) + ' kPa; fittings = ' + num(r.dpFitPa / 1000, 3) + ' kPa; static = ' + num(r.dpStatPa / 1000, 3) + ' kPa; total = ' + num(r.dpTotal, 5) + ' bar.', '1 bar = 100 kPa. Confirm acceleration and phase-slip effects separately when applicable.')
      ];
    }
    if (r && isFinite(r.V)) {
      if (id === 'line-liquid' && r.route && r.route.length) {
        var rt = r.route.map(function(l) { return step('Route leg ' + l.idx + ' · NPS ' + l.nps + ' sch ' + l.sch,
          'A = πD²/4; v = Q/A; Re = ρvD/μ; ΔP = f(L/D)ρv²/2 + ΣKρv²/2 + ρgΔz',
          'D = ' + num(l.D,5) + ' m; L = ' + num(l.L,3) + ' m; Δz = ' + num(l.dz,3) + ' m; v = ' + num(l.V,3) + ' m/s; Re = ' + num(l.Re,0) + '; f = ' + num(l.f,5) + '; ΣK = ' + num(l.sumK,3),
          'Friction ' + num(l.dpFricPa/1e5,5) + ' bar; fittings ' + num(l.dpFitPa/1e5,5) + ' bar; elevation ' + num(l.dpStatPa/1e5,5) + ' bar',
          'D is inside diameter, L length, v velocity, ρ density, μ dynamic viscosity, f Darcy factor and K fitting coefficient. Confirm fitting geometry and correlation range.'); });
        rt.push(step('Total route pressure change', 'ΔP = Σ(ΔPfriction + ΔPfittings + ρgΔz) + ρ(vout²−vin²)/2 + ΔPequipment',
          'Friction = ' + num(r.dpFricPa/1e5,5) + ' bar; fittings = ' + num(r.dpFitPa/1e5,5) + ' bar; elevation = ' + num(r.dpStatPa/1e5,5) + ' bar; velocity-head change = ' + num(r.dpAccelPa/1e5,5) + ' bar; equipment = ' + num(r.dpEq,5) + ' bar',
          num(r.dpTotal,5) + ' bar; outlet ' + num(r.pDown,4) + ' bar(g)', 'Constant-density, steady, full-pipe screening; verify local pressure minima and fitting losses.'));
        rt.push(step('Route boundary phase screening', 'Pnext,g = Pprevious,g − ΔPleg − ρ(vnext²−vprevious²)/2; Pmin,a = Pmin,g + Patm',
          'Lowest checked pressure = ' + num(r.pMinGauge,5) + ' bar(g) at ' + r.pMinLocation + '; Patm = 1.01325 bar(a); vapour pressure = ' + num(r.pVapour,5) + ' bar(a)',
          'Pmin,a = ' + num(r.pMinGauge+1.01325,5) + ' bar(a)', 'Compare Pmin,a to vapour pressure. Leg-boundary estimates do not resolve valve throats, equipment position, transients or temperature changes.'));
        rt.push(step('Route boundary pressure rating screening', 'Pmax,g = max(Pboundary,g); Pmax,g ≤ Pallowable,g',
          'Highest boundary pressure = ' + num(r.pMaxGauge,5) + ' bar(g) at ' + r.pMaxLocation + '; project allowable = ' + num(r.pRated,5) + ' bar(g)',
          isFinite(r.pRated) ? (r.pMaxGauge <= r.pRated ? 'Within entered limit' : 'Exceeds entered limit') : 'Allowable pressure not supplied', 'Steady pressure screen only; verify code design pressure, surge and each component at design temperature.'));
        return rt;
      }
      var T = [];
      var phaseName = ({ 'line-liquid': 'single-phase liquid', 'line-gas': 'gas', 'line-steam': 'steam', 'line-slurry': 'slurry', 'line-twophase': 'two-phase' })[id] || 'line';
      var liquidOnly = id === 'line-liquid';
      T.push(step('0 · Design basis and method gate',
        liquidOnly
          ? 'Single-phase, incompressible liquid route: continuity + Darcy–Weisbach + minor-loss method'
          : 'Phase-specific line route: select the active correlation before applying the pressure-drop result',
        'Service = ' + (r.svc || phaseName) + '\nFlow = ' + num(r.Q, 5) + ' m³/h = ' + num(r.Q / 3600, 7) + ' m³/s; mass flow = ' + num(r.W, 3) + ' kg/h\n'
          + 'ρ = ' + num(r.rho, 2) + ' kg/m³; μ = ' + num(r.mu, 6) + ' cP = ' + num(r.mu * 0.001, 8) + ' Pa·s; route length = ' + num(r.L, 2) + ' m; elevation change = ' + num(r.dz, 2) + ' m',
        liquidOnly ? 'Method applicable only while the line remains full of one liquid phase.' : 'Current module uses the ' + phaseName + ' design basis and its own phase checks.',
        liquidOnly
          ? 'Before accepting this result, confirm no flashing, boiling, entrained gas, significant solids or large density change occurs anywhere in the route. If it does, transfer the duty to the relevant phase module.'
          : 'Do not copy a liquid friction-factor result into another phase: compressibility, solids deposition or two-phase flow regime can change the governing correlation.'));
      T.push(step('1 · Bore and flow area',
        'A = π D² / 4',
        'NPS ' + r.nps + '" sch ' + r.sch + ' → ID = ' + num(r.Dmm, 2) + ' mm = ' + num(r.D, 5) + ' m in ' + (r.matName || 'CS') + '; A = π × (' + num(r.D, 5) + ' m)² / 4',
        'A = ' + num(Math.PI * r.D * r.D / 4, 6) + ' m²',
        'Bore from ASME B36.10M. Use the actual inside diameter, not the nominal NPS, because velocity and ΔP scale directly with bore.'));
      T.push(step('2 · Velocity',
        'v = Q / A',
        'Q = ' + num(r.Q, 5) + ' m³/h / 3600 = ' + num(r.Q / 3600, 7) + ' m³/s; A = ' + num(Math.PI * r.D * r.D / 4, 6) + ' m²; v = ' + num(r.Q / 3600, 7) + ' / ' + num(Math.PI * r.D * r.D / 4, 6) + ' m/s; ṁ = ' + num(r.W, 3) + ' kg/h',
        num(r.V, 3) + ' m/s',
        'Service band ' + num(r.vMin, 2) + '–' + num(r.vMax, 2) + ' m/s for ' + (r.svc || 'this service') + '. This is the first size selection screen; pressure drop and erosion must still pass.'));
      T.push(step('3 · Reynolds number and flow regime',
        'Re = ρ v D / μ',
        num(r.rho, 2) + ' kg/m³ × ' + num(r.V, 3) + ' m/s × ' + num(r.D, 5) + ' m / (' + num(r.mu, 6) + ' cP × 0.001 Pa·s/cP)',
        'Re = ' + num(r.Re, 0) + ' — ' + (r.flow || ''),
        'Reynolds number determines whether the laminar relation f = 64/Re or a turbulent rough-pipe correlation is applicable.'));
      T.push(step('4 · Friction factor',
        r.Re < 2100 ? 'f_D = 64/Re — laminar Darcy factor' : 'f_D = 0.25/[log₁₀(ε/(3.7D) + 5.74/Re^0.9)]² — Swamee–Jain',
        'ε = ' + num(r.eps, 4) + ' mm, ε/D = ' + num(r.relRough, 6)
          + (r.Re < 2100 ? ' — laminar, so f = 64/Re' : ''),
        'f = ' + num(r.f, 5),
        r.Re < 2100 ? 'Laminar flow: Darcy f = 64/Re.' : 'Turbulent/transitional screening: Swamee–Jain is an explicit Colebrook–White approximation; roughness must match the selected material.'));
      T.push(step('5 · Straight-run friction loss',
        'ΔP = f (L/D) (ρ v² / 2)   — Darcy–Weisbach',
        'f = ' + num(r.f, 5) + '; L = ' + num(r.L, 2) + ' m; D = ' + num(r.D, 5) + ' m; ρ = ' + num(r.rho, 2) + ' kg/m³; v = ' + num(r.V, 3) + ' m/s\nΔP = ' + num(r.f, 5) + ' × (' + num(r.L, 2) + '/' + num(r.D, 5) + ') × (' + num(r.rho, 2) + ' × ' + num(r.V, 3) + '²/2) Pa; 1 bar = 100,000 Pa',
        num(r.dpFricPa / 1e5, 5) + ' bar  (head loss ' + num(r.headLoss, 3) + ' m)',
        liquidOnly ? 'Darcy–Weisbach applies to a full, constant-bore, single-phase liquid line. It is not the final model for gas expansion, flashing or a solids suspension.' : 'This is the straight-run component; the active module adds its phase-specific limitations separately.'));
      T.push(step('6 · Fittings and static head',
        'ΔP_fit = ΣK (ρ v² / 2)   ·   ΔP_static = ρ g Δz',
        'ΣK = ' + num(r.sumK, 2) + ' over ' + ((r.fitList && r.fitList.length) || 0)
          + ' fitting types, Δz = ' + num(r.dz, 2) + ' m',
        'fittings ' + num(r.dpFitPa / 1e5, 5) + ' bar, static ' + num(r.dpStatPa / 1e5, 5) + ' bar',
        'Fitting K values are only valid for the matching valve/elbow/reducer geometry and the local pipe bore. Equipment pressure loss is kept separate.'));
      T.push(step('7 · Total drop and what is left downstream',
        'ΔP_total = ΔP_friction + ΔP_fittings + ΔP_static + ΔP_equipment',
        'upstream ' + num(r.pUp, 3) + ' bar'
          + (isFinite(r.dpAllow) ? ', ' + (r.dpRateBasis ? 'straight-pipe friction guideline' : 'total-drop allowance') + ' ' + num(r.dpAllow, 4) + ' bar' : ', no stated allowance'),
        num(r.dpTotal, 5) + ' bar total; ' + num(r.pDown, 4) + ' bar remains at the far end',
        'Back-check: the far-end pressure must meet the equipment/process requirement at every stated operating case, not only normal flow.'));
      if (liquidOnly) T.push(step('7A · Destination, rating and phase screening',
        'Pout,g = Pin,g − ΔPtotal; Pout,g ≥ Pmin,g; max(Pin,g, Pout,g) ≤ Prated,g; min(Pin,g, Pout,g) + Patm > Pvap,a',
        'Pin = ' + num(r.pUp, 4) + ' bar(g); Pout = ' + num(r.pDown, 4) + ' bar(g); required outlet = ' + num(r.pRequired, 4) + ' bar(g); allowable pipe pressure = ' + num(r.pRated, 4) + ' bar(g); Pvap = ' + num(r.pVapour, 4) + ' bar(a); Patm = 1.01325 bar(a)',
        'Missing inputs remain unverified; see design validation for each result.',
        'P is pressure, ΔP total pressure change and Pvap vapour pressure at operating temperature. Endpoint screening does not evaluate local pressure minima, transients or component ratings. For pump suction, separately calculate NPSHa and compare with vendor NPSHr and required margin.'));
      T.push(step('8 · Erosional velocity',
        'v_e = C / √ρ   — API RP 14E',
        'C = ' + num(r.C, 1) + ' (' + num(r.pct, 0) + ' % of v_e taken as the design allowable), ρ = '
          + num(r.rho, 2) + ' kg/m³',
        'v_e = ' + num(r.Ve, 3) + ' m/s, allowable ' + num(r.Vallow, 3) + ' m/s against '
          + num(r.V, 3) + ' m/s — ' + (r.eroOk ? 'within limit' : 'EXCEEDED')));
      if (r.mom && isFinite(r.mom.momentumFlux)) {
        T.push(step('9 · Momentum flux',
          'ρv² — erosion and noise screening',
          'ρ = ' + num(r.rho, 2) + ' kg/m³ at v = ' + num(r.V, 3) + ' m/s',
          num(r.mom.momentumFlux / 1000, 2) + ' kPa against a limit of '
            + num((r.mom.limitPa || 0) / 1000, 2) + ' kPa',
          r.mom.basis || ''));
      }
      return T;
    }
    var d = window.lineReportData;
    if (!d) return null;
    return [
      step('1 · Velocity', 'v = Q / A',
        'NPS ' + d.nps + '" sch ' + d.schedule + ', ID ' + num(d.id_mm, 2) + ' mm, ρ = ' + num(d.density, 2) + ' kg/m³',
        num(d.velocity, 3) + ' m/s'),
      step('2 · Reynolds number', 'Re = ρ v D / μ',
        'μ = ' + num(d.viscosity, 6) + ' Pa·s', 'Re = ' + num(d.re, 0) + ' — ' + (d.regime || '')),
      step('3 · Friction loss', 'ΔP = f (L/D) (ρ v² / 2)',
        'f = ' + num(d.f, 5) + ', L = ' + num(d.length, 2) + ' m', num(d.dpMajor / 1e5, 5) + ' bar'),
      step('4 · Total drop', 'ΔP_total = friction + fittings + static',
        'ΣK = ' + num(d.sumK, 2) + ', Δz = ' + num(d.elevation, 2) + ' m',
        num(d.dpTotal / 1e5, 5) + ' bar'),
      step('5 · Erosional velocity', 'v_e = C / √ρ  — API RP 14E',
        'ρ = ' + num(d.density, 2) + ' kg/m³',
        'allowable ' + num(d.vErosion, 3) + ' m/s — ' + (d.erosionStatus || ''))
    ];
  }

  function dpheTrace() {
    var d = window.dpheReportData;
    if (!d) return null;
    var T = [];
    var coldPhase = /^(?:V\/L|L\/V|Vapor\/Liquid|Liquid\/Vapor)$/i.test(String(d.coldPhaseMode || ''));
    T.push(step('1 · Duty',
      coldPhase ? 'Q = ṁ[λ + c_p |ΔT|]' : 'Q = ṁ c_p |ΔT|',
      'cold side: ' + num(d.mc, 3) + ' kg/s × [' + (coldPhase ? num(d.lambdaCold, 3) + ' kJ/kg + ' : '') + num(d.Cpc, 3) + ' kJ/kg·K × |'
        + num(d.Tco, 2) + ' − ' + num(d.Tci, 2) + '| K]',
      num(d.Q, 3) + ' kW',
      'The hot-side duty is taken as equal — no loss to ambient is modelled.'));
    T.push(step('2 · Log mean temperature difference',
      'LMTD = (ΔT₁ − ΔT₂) / ln(ΔT₁/ΔT₂)',
      'counter-current: ΔT₁ = ' + num(d.Thi - d.Tco, 2) + ' K, ΔT₂ = ' + num(d.Tho - d.Tci, 2) + ' K',
      num(d.LMTD, 3) + ' K'));
    T.push(step('3 · Tube-side film coefficient',
      'Nu = 0.023 Re^0.8 Pr^0.33 — current screening correlation',
      'Re = ' + num(d.Re_t, 0) + ', Pr = ' + num(d.Pr_h, 3),
      'Nu = ' + num(d.Nu_h, 2) + ' → h_io = ' + num(d.hio, 1) + ' W/m²·K',
      'Referred to the outside area of the inner pipe.'));
    T.push(step('4 · Annulus film coefficient',
      'Nu = 0.023 Re^0.8 Pr^0.33, on the equivalent diameter D_e',
      'D_e = ' + num(d.De, 5) + ' m, Re = ' + num(d.Re_a, 0) + ', Pr = ' + num(d.Pr_c, 3),
      'Nu = ' + num(d.Nu_c, 2) + ' → h_o = ' + num(d.ho, 1) + ' W/m²·K',
      'The heat-transfer equivalent diameter is used for h and the hydraulic one for ΔP — they '
        + 'are different numbers and using one for both is a common error.'));
    T.push(step('4A · Annulus equivalent diameters and flow area',
      'A_ann = π(D₂²−Dₒ²)/4; D_e = 4A_ann/(πDₒ) = (D₂²−Dₒ²)/Dₒ; D_h = 4A_ann/[π(D₂+Dₒ)] = D₂−Dₒ',
      'D₂ = ' + num(d.D2, 5) + ' m (outer-pipe inside diameter); Dₒ = ' + num(d.Do, 5) + ' m (inner-pipe outside diameter). A_ann = π(' + num(d.D2, 5) + '² − ' + num(d.Do, 5) + '²)/4 = ' + num(Math.PI * (d.D2*d.D2-d.Do*d.Do)/4, 7) + ' m².',
      'D_e = (' + num(d.D2, 5) + '² − ' + num(d.Do, 5) + '²)/' + num(d.Do, 5) + ' = ' + num(d.De, 5) + ' m; D_h = ' + num(d.D2, 5) + ' − ' + num(d.Do, 5) + ' = ' + num(d.De_h, 5) + ' m.',
      'The heat-transfer equivalent diameter uses the heated inner perimeter; the hydraulic diameter uses both wetted walls. The applicable correlation determines its diameter basis.'));
    T.push(step('5 · Overall coefficient',
      '1/U_d = 1/h_io + 1/h_o + R_di + R_do + wall',
      'R_di = ' + num(d.Rdi, 5) + ', R_do = ' + num(d.Rdo, 5) + ' m²·K/W, k_wall = ' + num(d.kw, 2) + ' W/m·K',
      'U_c = ' + num(d.Uc, 1) + ' clean, U_d = ' + num(d.Ud, 1) + ' W/m²·K dirty'));
    T.push(step('6 · Surface required against surface provided',
      'A_req = Q / (U_d × LMTD)',
      '(' + num(d.Q, 3) + ' kW × 1000 W/kW) / (' + num(d.Ud, 1) + ' W/m²·K × ' + num(d.LMTD, 2) + ' K)',
      'A_req = ' + num(d.Areq, 4) + ' m², provided ' + num(d.Aavail, 4) + ' m² in ' + d.nHp
        + ' hairpins — excess ' + num(d.excessArea, 1) + ' %'));
    T.push(step('6A · Hairpin count and installed area',
      'A_hairpin = πDₒ(2L); N_raw = A_req/A_hairpin; N_min = max(1, ceil(N_raw)); A_available = N_selected A_hairpin',
      'Dₒ = ' + num(d.Do, 5) + ' m; L = ' + num(d.L, 3) + ' m per leg; A_hairpin = π × ' + num(d.Do, 5) + ' × 2 × ' + num(d.L, 3) + ' = ' + num(Math.PI*d.Do*2*d.L, 5) + ' m².',
      'N_raw = ' + num(d.Areq, 4) + '/' + num(Math.PI*d.Do*2*d.L, 5) + ' = ' + num(d.hairpinsCalc, 3) + '; minimum = ' + Math.max(1, Math.ceil(d.hairpinsCalc)) + '; selected = ' + d.nHp + '; A_available = ' + num(d.Aavail, 4) + ' m².',
      'ceil rounds upward to a whole hairpin. A larger user-selected count is retained. Each hairpin has two straight heat-transfer legs; bends are excluded.'));
    T.push(step('7 · Pressure drop',
      'ΔP = 4f (L/D) (ρ v² / 2) + return-bend losses',
      'tube f = ' + num(d.f_t, 5) + ' at v = ' + num(d.velTube, 3) + ' m/s; annulus f = '
        + num(d.f_a, 5) + ' at v = ' + num(d.velAnn, 3) + ' m/s',
      'tube ' + num(d.dP_inner, 3) + ' kPa, annulus ' + num(d.dP_annulus, 3) + ' kPa'));
    return T;
  }

  function stheTrace() {
    var s = window.state && window.state.sthe;
    if (!s || !s.results) return null;
    var r = s.results, i = s.inputs || {};
    var shells = Math.max(1, Number(i.shellPasses) || 1);
    var tubePasses = Math.max(1, Number(i.Np) || 1);
    function stheField(id, fallback) {
      var el = document.getElementById(id), v = el ? parseFloat(el.value) : NaN;
      return isFinite(v) ? v : fallback;
    }
    var tubeOd = stheField('sthe-tube-od', NaN);
    var pitchRatio = stheField('sthe-pitch-ratio', NaN);
    var baffleSpacing = stheField('sthe-baffle-space', NaN);
    var clearance = (isFinite(r.Ds_used_mm) && isFinite(r.Db_mm)) ? r.Ds_used_mm - r.Db_mm : NaN;
    return [
      step('0 · Canonical TEMA configuration',
        'One calculated configuration record governs 3D, 2D and both reports.',
        'TEMA ' + (i.temaDesignation || r.temaDesignation || '—') + '; ' + shells + ' shell pass' + (shells > 1 ? 'es' : '') + '; ' + tubePasses + ' tube pass' + (tubePasses > 1 ? 'es' : ''),
        'The detailed STHE trace is the authoritative substituted calculation sequence.'),
      step('1 · Duty', 'Q = ṁ c_p ΔT',
        'shell side ' + num(i.m_shell, 3) + ' kg/s × ' + num(i.Cp_shell, 3) + ' kJ/kg·K across '
          + num(Math.abs((i.Tin_shell || 0) - (i.Tout_shell || 0)), 2) + ' K',
        num(r.Q_kW, 3) + ' kW',
        'Both duties are taken as equal — no loss to ambient is modelled.'),
      step('2 · Corrected mean temperature difference',
        'ΔT_m = F × LMTD',
        (i.flowArrangement || 'counter-current') + ', ' + shells + ' shell pass' + (shells > 1 ? 'es' : '') + ', ' + tubePasses + ' tube pass' + (tubePasses > 1 ? 'es' : ''),
        'Ft = ' + num(r.ft, 3) + '; ΔT_m = ' + num(r.dT_lm, 3) + ' K',
        'Ft is a calculated R/P correction for the selected path. It must not be forced to 1.000; Ft below 0.75 is a redesign screening flag.'),
      step('3 · Tube layout, bundle, shell ID and baffles',
        'P_t = ratio × d_o; D_b = d_o(N_t/K_1)^(1/n_1); D_s = D_b + C_d; N_b ≈ ceil(L/B)−1',
        'tube OD ' + num(tubeOd, 2) + ' mm × pitch ratio ' + num(pitchRatio, 3) + ' = pitch '
          + num(tubeOd * pitchRatio, 2) + ' mm; Np = ' + tubePasses + '; B = ' + num(baffleSpacing, 1) + ' mm',
        'Nt = ' + num(r.Nt, 0) + '; Db = ' + num(r.Db_mm, 1) + ' mm; Ds = ' + num(r.Ds_used_mm, 1)
          + ' mm; diametral clearance = ' + num(clearance, 1) + ' mm',
        'The same exact Nt/pitch/pass-lane lattice is used for the tubesheet and baffle drilling views.'),
      step('4 · Film coefficients',
        'tube side Sieder–Tate · shell side Kern',
        'h_i = ' + num(r.hi, 1) + ' W/m²·K, h_o = ' + num(r.ho, 1) + ' W/m²·K',
        'U calculated = ' + num(r.U_calc, 1) + ' W/m²·K against ' + num(r.U_assumed, 1) + ' assumed',
        'Kern is a screening method: it does not resolve leakage and bypass streams the way '
          + 'Bell–Delaware does.'),
      step('5 · Surface required against surface provided',
        'A_req = Q / (U × ΔT_m)',
        num(r.Q_kW, 3) + ' kW / (' + num(r.U_calc, 1) + ' × ' + num(r.dT_lm, 2) + ')',
        'A_req = ' + num(r.Ar, 3) + ' m², provided ' + num(r.Aa, 3) + ' m² — excess '
          + num(r.excessArea, 1) + ' % (' + (r.areaStatus || '') + ')'),
      step('6 · Bundle and shell',
        'N_t from the tube count correlation at the chosen layout and pitch',
        (i.layout || '') + ' layout, TEMA ' + (r.temaDesignation || ''),
        r.Nt + ' tubes in a ' + num(r.Db_mm, 1) + ' mm bundle, ' + num(r.Ds_used_mm, 1) + ' mm shell'),
      step('7 · Pressure drop',
        'tube side: 4f(L/D)(ρv²/2) + 4 passes × ρv²/2  ·  shell side: Kern crossflow',
        'nozzles: tube NPS ' + (r.noz_tube_nps || '—') + ', shell NPS ' + (r.noz_shell_nps || '—'),
        'tube ' + num(r.dp_tube_kPa, 2) + ' kPa, shell ' + num(r.dp_shell_kPa, 2) + ' kPa')
    ];
  }

  function pheTrace(id) {
    var r = PUB[id] && PUB[id].values;
    if (!r || !isFinite(r.Q)) return null;
    return [
      step('1 · Duty and energy balance', 'Q = ṁ c_p ΔT, both sides',
        'Qh/Qc = ' + num(r.Qbal, 4),
        num(r.Q / 1000, 3) + ' kW',
        'A closure worse than ±5 % means the two duties as entered describe different exchangers.'),
      step('2 · Corrected mean temperature difference', 'ΔT_m = F × LMTD',
        'LMTD = ' + num(r.lmtd, 3) + ' K, F = ' + num(r.F, 3) + ' ('
          + (r.counter ? 'counter-current' : 'co-current') + ')',
        num(r.dTm, 3) + ' K'),
      step('3 · Effectiveness and NTU', 'C_h = ṁ_h C_p,h; C_c = ṁ_c C_p,c; C_r = C_min/C_max; NTU = U_d A_available/C_min; ε = Q/[C_min(T_h,in−T_c,in)]',
        'C_min = ' + num(r.Cmin, 2) + ' W/K; C_max = ' + num(r.Cmax, 2) + ' W/K; C_r = ' + num(r.Cmin, 2) + '/' + num(r.Cmax, 2) + ' = ' + num(r.Cr, 3) + '; NTU = ' + num(r.Ud, 2) + ' W/(m²·K) × ' + num(r.Aprov, 3) + ' m² / ' + num(r.Cmin, 2) + ' W/K = ' + num(r.NTU, 3),
        'ε = ' + num(r.eff * 100, 1) + ' %'),
      step('3A · Plate channel Reynolds and Prandtl numbers', 'D_h = 2b/φ; Re = GD_h/μ; Pr = C_p μ/k; G = ṁ/(N_channel A_channel)',
        'D_h = 2 × ' + num(r.b, 5) + ' m / ' + num(r.phi, 3) + ' = ' + num(r.Dh, 5) + ' m; hot G = ' + num((r.H || {}).G, 2) + ' kg/(m²·s), μ = ' + num((r.hot || {}).mu, 6) + ' Pa·s, Cp = ' + num((r.hot || {}).cp, 1) + ' J/(kg·K), k = ' + num((r.hot || {}).k, 4) + ' W/(m·K); cold G = ' + num((r.C || {}).G, 2) + ' kg/(m²·s), μ = ' + num((r.cold || {}).mu, 6) + ' Pa·s, Cp = ' + num((r.cold || {}).cp, 1) + ' J/(kg·K), k = ' + num((r.cold || {}).k, 4) + ' W/(m·K).',
        'Hot Re = ' + num((r.H || {}).Re, 0) + ', Pr = ' + num((r.H || {}).Pr, 3) + '; cold Re = ' + num((r.C || {}).Re, 0) + ', Pr = ' + num((r.C || {}).Pr, 3) + '.',
        'D_h is channel hydraulic diameter; b is gap, φ enlargement factor, μ viscosity in Pa·s, k conductivity and Cp in J/(kg·K).'),
      step('4 · Overall coefficient', '1/U_d = 1/h_h + 1/h_c + R_f + plate wall',
        '1/U_d = 1/' + num((r.H || {}).h, 2) + ' + 1/' + num((r.C || {}).h, 2) + ' + ' + num((r.hot || {}).rf, 7) + ' + ' + num((r.cold || {}).rf, 7) + ' + ' + num(r.t, 6) + '/' + num(r.kw, 2) + ' m²·K/W. h_h and h_c are hot/cold film coefficients in W/(m²·K); t is plate thickness in m; k is wall conductivity in W/(m·K). Clean U = ' + num(r.Uclean, 1) + ' W/(m²·K).',
        'dirty U = ' + num(r.Ud, 0) + ' W/m²·K — ' + (r.uInBand ? 'inside' : 'OUTSIDE')
          + ' the band a plate exchanger achieves'),
      step('5 · Surface', 'A_req = [Q/(U_design × ΔT_m)] × margin; A_available = (N−1)A_plate',
        'Q = ' + num(r.Q, 2) + ' W; U_design = ' + num(r.Udesign, 2) + ' W/(m²·K); ΔT_m = ' + num(r.dTm, 3) + ' K; margin factor = ' + num(r.Areq * r.Udesign * r.dTm / r.Q, 3) + '. A_req = [' + num(r.Q, 2) + '/(' + num(r.Udesign, 2) + ' × ' + num(r.dTm, 3) + ')] × margin = ' + num(r.Areq, 3) + ' m². A_available = (' + num(r.N, 0) + ' − 1) × ' + num(r.Ap, 4) + ' = ' + num(r.Aprov, 3) + ' m².',
        num(r.N, 0) + ' plates; ' + num(r.npass, 0) + ' pass(es); over-surface = (' + num(r.Aprov, 3) + '/' + num(r.Areq, 3) + ' − 1) × 100 = ' + num(r.overSurf, 1) + ' %', 'A_req is required area including the selected margin; A_available is the modelled plate area. U_design may be user-specified rather than the calculated dirty U.'),
      step('6 · Pressure drop — channel friction and ports', 'ΔP_ch = 4f_F(L_p N_p/D_h) G²/(2ρ); ΔP_port = 1.4N_p G_p²/(2ρ); ΔP_total = ΔP_ch + ΔP_port',
        'L_p = ' + num(r.Lp, 3) + ' m; N_p = ' + num(r.npass, 0) + '; D_h = ' + num(r.Dh, 5) + ' m. Hot: f_F = ' + num((r.H || {}).f, 5) + ', G = ' + num((r.H || {}).G, 2) + ', G_p = ' + num(r.dpH.Gport, 2) + ' kg/(m²·s), ρ = ' + num((r.hot || {}).rho, 1) + ' kg/m³. Cold: f_F = ' + num((r.C || {}).f, 5) + ', G = ' + num((r.C || {}).G, 2) + ', G_p = ' + num(r.dpC.Gport, 2) + ' kg/(m²·s), ρ = ' + num((r.cold || {}).rho, 1) + ' kg/m³. 1 kPa = 1000 Pa. Hot: 4 × ' + num((r.H || {}).f, 5) + ' × (' + num(r.Lp, 3) + ' × ' + num(r.npass, 0) + '/' + num(r.Dh, 5) + ') × ' + num((r.H || {}).G, 2) + '²/(2 × ' + num((r.hot || {}).rho, 1) + ') / 1000 = ' + num(r.dpH.ch, 2) + ' kPa; port = 1.4 × ' + num(r.npass, 0) + ' × ' + num(r.dpH.Gport, 2) + '²/(2 × ' + num((r.hot || {}).rho, 1) + ') / 1000 = ' + num(r.dpH.port, 2) + ' kPa. Hot total ' + num(r.dpH.dp, 1) + ' kPa against ' + num(r.dpHa, 1) + ' allowable; cold '
          + num(r.dpC.dp, 1) + ' kPa against ' + num(r.dpCa, 1) + ' kPa. Cold channel = 4 × ' + num((r.C || {}).f, 5) + ' × (' + num(r.Lp, 3) + ' × ' + num(r.npass, 0) + '/' + num(r.Dh, 5) + ') × ' + num((r.C || {}).G, 2) + '²/(2 × ' + num((r.cold || {}).rho, 1) + ') / 1000 = ' + num(r.dpC.ch, 2) + ' kPa; cold port = 1.4 × ' + num(r.npass, 0) + ' × ' + num(r.dpC.Gport, 2) + '²/(2 × ' + num((r.cold || {}).rho, 1) + ') / 1000 = ' + num(r.dpC.port, 2) + ' kPa.',
        (r.dpH.dp <= r.dpHa && r.dpC.dp <= r.dpCa) ? 'both sides within allowance' : 'ALLOWANCE EXCEEDED')
    ];
  }

  function tankTrace(id) {
    var r = PUB[id] && PUB[id].values;
    if (!r || !isFinite(r.Dm)) return null;
    return [
      step('1 · Geometry', 'V = π D² H / 4',
        'D = ' + num(r.Dm, 3) + ' m, H = ' + num(r.Hm, 3) + ' m, L/D = ' + num(r.LD, 2),
        num(r.geoCap, 2) + ' m³ geometric'),
      step('2 · Working capacity', 'between low and high liquid level, less freeboard',
        'freeboard ' + num(r.freeboard / 1000, 3) + ' m above HLL',
        num(r.workCap, 2) + ' m³ working against ' + num(r.reqCap, 2) + ' m³ required'),
      step('3 · Shell thickness', 't = 4.9 D (H − 0.3) G / S_d + CA   — API 650 one-foot method',
        'product SG ' + num(r.G, 3) + ', corrosion allowance ' + num(r.CA, 1) + ' mm, joint efficiency ' + num(r.E, 2) + ',',
        num(r.t, 2) + ' mm selected',
        'The one-foot method applies up to 60 m diameter; above that the variable-design-point '
          + 'method governs and this is a screening figure.'),
      step('4 · Weights', 'shell + roof + bottom, at the plate density',
        'roof type ' + (r.roof || '—'),
        num(r.wEmpty, 0) + ' kg erection weight')
    ];
  }

  function traceFor(id) {
    var p = PUB[id];
    if (p && p.trace && p.trace.length) return p.trace;
    if (id === 'pump') return pumpTrace();
    if (/^line-/.test(id)) return lineTrace(id);
    if (id === 'dphe') return dpheTrace();
    if (id === 'sthe') return stheTrace();
    if (id === 'phe') return pheTrace(id);
    if (id === 'tank') return tankTrace(id);
    return null;
  }

  /* ── PERFORMANCE GRAPHS AND MANUFACTURING DETAIL ────────────────────────
     These two sections existed only in each module's OWN separate "VIEW
     REPORT" button before — this report and that one were two different
     documents describing the same design. Rather than a second copy of the
     chart-drawing or TEMA-detail logic living here too (which would drift
     the moment one side changed), both pull from the exact functions the
     module's own report already used, so there is exactly one place each
     kind of content is built, however many places display it. */
  function canvasImgs(specs) {
    var out = '';
    specs.forEach(function (s) {
      try {
        var cnv = document.getElementById(s[0]);
        if (cnv && cnv.width) {
          var ctx = cnv.getContext('2d'), pixels = ctx && ctx.getImageData(0,0,cnv.width,cnv.height).data, ink = false;
          if (pixels) for (var k=3;k<pixels.length;k+=4) { if (pixels[k]) { ink=true; break; } }
          if (!ink) {
            out += '<div style="margin:0 0 10px;font-size:11px;color:#92400e;">' + esc(s[1]) + ': chart unavailable at capture; review the live chart.</div>';
            return;
          }
          out += '<div style="margin:0 0 10px;"><div style="font-size:11px;font-weight:700;color:#4b5563;margin-bottom:3px;">'
            + esc(s[1]) + '</div><img src="' + cnv.toDataURL('image/png')
            + '" style="width:100%;border:1px solid #d1d5db;border-radius:3px;background:#fff;" alt=""></div>';
        }
      } catch (e) {}
    });
    return out;
  }
  function graphsFor(id) {
    if (id === 'sthe') {
      return canvasImgs([
        ['sthe-temp-chart', 'Temperature profile along exchanger'],
        ['sthe-u-chart', 'Overall HTC — U comparison'],
        ['sthe-u0-chart', 'Estimated overall coefficient U₀'],
        ['sthe-clearance-chart', 'Shell−bundle clearance vs bundle diameter'],
        ['sthe-ft-chart', 'LMTD correction factor Fᵗ feasibility'],
        ['sthe-phase-chart', 'Phase-change behaviour']
      ]);
    }
    if (id === 'dphe') {
      return canvasImgs([
        ['dphe-u-chart', 'U₀ assumed vs calculated'],
        ['dphe-envelope-chart', 'Operating envelope — safety margin vs flow'],
        ['dphe-u0-band-chart', 'Estimated U₀ band by service fluid'],
        ['dphe-phase-chart', 'Phase-change behaviour']
      ]);
    }
    if (id === 'phe') {
      try {
        if (window.buildGraphs && window.pheLastResult) {
          var r = window.pheLastResult();
          if (r) return '<div style="background:#fff;">' + window.buildGraphs(r) + '</div>';
        }
      } catch (e) {}
    }
    if (id === 'pump') {
      /* This used to be only the four Chart.js canvases - the family
         selection map, the MOC pressure/temperature envelope, the affinity
         curve, the flow-visualization diagram and both 3D viewers are
         genuinely calculated/drawn results too, and were visible on the
         live panel while never once appearing in the exported report. The
         3D viewers run their own requestAnimationFrame loop, so an
         explicit render right before capture (if app.js exposed one)
         makes the snapshot deterministic instead of depending on whatever
         frame the loop last happened to leave in the buffer. */
      try { if (window.pumpPrepare3DForReportCapture) window.pumpPrepare3DForReportCapture(); } catch (e) {}
      return canvasImgs([
        ['chart-flow-head', 'Pump & system curve — flow vs head'],
        ['chart-suc-nozzle', 'Suction nozzle — velocity by size'],
        ['chart-dis-nozzle', 'Discharge nozzle — velocity by size'],
        ['chart-pump-curve', 'Predicted pump curve — head, efficiency, NPSHr'],
        ['chart-pump-pressure-profile', 'Calculated static pressures — surface and pump flanges'],
        ['chart-pump-npsh-capacity', 'NPSHa and NPSHr vs capacity'],
        ['pump-flowviz-canvas', 'Internal flow visualization — velocity by station (schematic, not CFD)']
      ]);
    }
    return '';
  }
  /* Pump results page (Sections 10, 11, 24, 26 only — everything else was
     removed from this page and now lives in the PUMP REFERENCE library):
     family comparison, configuration and internal flow visualization,
     whichever of those the calculation actually produced for this duty —
     built in app.js (window.pumpAdvancedPhasesHTML) from results already
     computed there, not recomputed here. Empty string, and no section,
     for every module other than 'pump', or if that calculation hasn't
     run. */
  function pumpAdvancedDetailFor(id) {
    if (id !== 'pump' || typeof window.pumpAdvancedPhasesHTML !== 'function') return '';
    try { return window.pumpAdvancedPhasesHTML() || ''; } catch (e) { return ''; }
  }
  function mfgDetailFor(id) {
    try {
      if (id === 'sthe') {
        var g = function (elId) { var e = document.getElementById(elId); return e ? e.value : ''; };
        var front = g('sthe-front-head') || 'B', shellT = g('sthe-shell-type') || 'E', rearKey = g('sthe-rear-head') || 'fixed';
        var out = '';
        if (window.buildStheTemaComponentsHTML) out += window.buildStheTemaComponentsHTML(front, shellT, rearKey);
        if (window.buildStheTemaComparisonHTML) out += window.buildStheTemaComparisonHTML(front, shellT, rearKey);
        return out;
      }
      if (id === 'dphe') {
        var d = window.dpheReportData;
        if (d && window.buildDPHESVGDiagram && isFinite(d.Di)) {
          var svg = window.buildDPHESVGDiagram(d.Di, d.Do, d.D2, d.L, d.nHp, d.mc, d.mh, d.Tci, d.Tco, d.Thi, d.Tho, d.Q, d.Ud, d.LMTD,
            { excess: d.excessArea, hotInTube: d.hotInTube, fluidHot: d.fluidHot, fluidCold: d.fluidCold });
          return '<div style="border:1px solid #d1d5db;padding:6px;background:#fff;">' + svg + '</div>'
            + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">System schematic — hairpin stack, flow direction and duty, drawn from this calculation.</div>';
        }
      }
      if (id === 'phe' && window.pheMechanicalHTML && window.pheLastResult) {
        var pr = window.pheLastResult();
        if (pr) return window.pheMechanicalHTML(pr);
      }
      if (id === 'pump') {
        var pumpState = window.state && window.state.pump;
        if (pumpState && pumpState.inputs && pumpState.results && typeof window.buildPumpSVGDiagram === 'function') {
          return '<div style="text-align:center;border:1px solid #d1d5db;padding:8px;background:#fff;">'
            + window.buildPumpSVGDiagram(pumpState.inputs, pumpState.results) + '</div>'
            + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">Elevation and NPSH schematic — vessel, piping, pressures, fittings, nozzles and cavitation status are drawn from this calculation.</div>';
        }
        return '';
      }
      /* Line sizing (all 5 services): the auto-generated dimensioned spool
         drawing (window.ARODWG) is always available once the calculation
         has run — it doesn't depend on the engineer having sketched
         anything. On top of it, a manual P&ID sketch (MANUAL mode in the
         workbench) is additive when present, same as before. */
      if (/^line-/.test(id)) {
        var outLine = '';
        try {
          var svgLine = window.ARODWG ? window.ARODWG.svgFor(id) : null;
          if (svgLine) outLine += '<div style="text-align:center;border:1px solid #d1d5db;padding:6px;background:#fff;">' + svgLine + '</div>'
            + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">Piping spool — dimensioned run, fittings and supports, drawn from this calculation.</div>';
        } catch (eDwg) {}
        if (window.AROPID) {
          var i2p = null, i3p = null;
          try { i2p = window.AROPID.image2D(); } catch (ePid) {}
          try { i3p = window.AROPID.image3D(); } catch (ePid2) {}
          if (i2p) outLine += '<div style="text-align:center;margin:8px 0;"><img src="' + i2p + '" style="max-width:100%;border:1px solid #cbd5e1;border-radius:4px;"/>'
            + '<div style="font-size:11px;color:#4b5563;margin-top:3px;">2D P&amp;ID as drawn — leg lengths, sizes, tags and components</div></div>';
          if (i3p) outLine += '<div style="text-align:center;margin:8px 0;"><img src="' + i3p + '" style="max-width:100%;border:1px solid #cbd5e1;border-radius:4px;"/>'
            + '<div style="font-size:11px;color:#4b5563;margin-top:3px;">3D model of the same route — bore, run length and components follow the sketch</div></div>';
        }
        if (outLine) return outLine;
      }
      if (id === 'tank') {
        var svgTank = window.ARODWG ? window.ARODWG.svgFor('tank') : null;
        if (svgTank) return '<div style="text-align:center;border:1px solid #d1d5db;padding:6px;background:#fff;">' + svgTank + '</div>'
          + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">General arrangement — shell, heads, nozzles and levels, drawn from this calculation.</div>';
      }
    } catch (e) {}
    return '';
  }

  function openTrace() {
    var id = activeModule();
    /* STHE owns one detailed, calculated trace in app.js.  Do not retain a
       second abbreviated STHE renderer here: it was the source of a report
       showing different steps and an out-of-date Ft explanation. */
    if (id === 'sthe') {
      if (typeof window.openStheCalculationTrace === 'function') window.openStheCalculationTrace();
      else if (typeof window.showStheCalculationTrace === 'function') window.showStheCalculationTrace();
      else window.alert('STHE calculation trace is still loading. Please retry in a moment.');
      return;
    }
    var T = traceFor(id);
    var name = MODULES[id] ? MODULES[id].name : '';
    if (!T || !T.length) {
      modal('CALCULATION — ' + name,
        '<div class="aro-note">There is no calculation to show yet. Run the design first — the '
        + 'trace is built from the result, not from the inputs.</div>'
        + '<div class="aro-sec"><h4>WHAT THIS PANEL SHOWS</h4><div>Each step gives the equation as '
        + 'the reference states it, the same equation with this design&rsquo;s numbers substituted, '
        + 'and the result — so a reviewer can follow the arithmetic without opening the source.</div></div>');
      return;
    }
    var h = '<div class="aro-note">Every step below is the working behind a number on the results '
      + 'panel. Units are SI throughout; the panel converts for display only.</div>';
    h += T.map(function (s) {
      return '<div class="aro-step"><div class="s1">' + esc(s.title) + '</div>'
        + '<div class="s2">' + esc(s.formula) + '</div>'
        + '<div class="s3">' + esc(s.subst) + '</div>'
        + '<div class="s4">= ' + esc(s.result) + '</div>'
        + (s.note ? '<div class="aro-ck-d" style="margin-top:5px;">' + esc(s.note) + '</div>' : '')
        + '</div>';
    }).join('');
    modal('CALCULATION TRACE — ' + name, h,
      '<button class="aro-eb-btn" onclick="window.AROENG.basis()">SHOW ENGINEERING BASIS</button>',
      { traceTools: true });
  }

  /* ═══ 6 · PROVENANCE ═══════════════════════════════════════════════
     Three questions about any field on the screen: did I type this, did the
     software work it out, or did the software pick it from a standard list?
     A design review that cannot tell those apart is not a review. */
  var provOn = false;
  try { provOn = localStorage.getItem(LS_PROV) === '1'; } catch (e) {}

  document.addEventListener('input', function (e) {
    var t = e.target;
    if(t && /^pump-3d-(flowsim|cutaway)$/.test(t.id))return;
    if (!t || !t.id) return;
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') {
      t.setAttribute('data-aro-touched', '1');
      markStale();
      if (provOn) paintProvenance();
    }
  }, true);
  document.addEventListener('change', function (e) {
    var t = e.target;
    if(t && /^pump-3d-(flowsim|cutaway)$/.test(t.id))return;
    if (t && t.id && (t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'radio')) {
      t.setAttribute('data-aro-touched', '1');
      markStale();
      if (provOn) paintProvenance();
    }
  }, true);

  function markStale() {
    var id = activeModule();
    if (PUB[id] && PUB[id].at) { STALE[id] = true; PROJECT.dirty = true; renderBar(); }
  }

  function provClass(el) {
    if (el.readOnly || el.disabled || el.getAttribute('aria-readonly') === 'true')
      return ['CALCULATED', 'aro-prov-calc'];
    if (el.tagName === 'SELECT') return ['SELECTED', 'aro-prov-sel'];
    if (el.getAttribute('data-aro-touched') === '1') return ['INPUT', 'aro-prov-input'];
    return ['DEFAULT', 'aro-prov-def'];
  }
  function clearProvenance() {
    var c = document.querySelectorAll('.aro-prov-chip');
    for (var i = 0; i < c.length; i++) c[i].remove();
  }
  function paintProvenance() {
    clearProvenance();
    if (!provOn) return;
    var root = $(activeTab());
    if (!root) return;
    var f = root.querySelectorAll('input, select, textarea');
    for (var i = 0; i < f.length; i++) {
      var el = f[i];
      if (el.type === 'hidden' || el.type === 'button' || el.type === 'submit') continue;
      if (el.offsetParent === null) continue;
      /* the chip goes on the label, because a chip inside a numeric field
         would cover the number it is describing */
      var host = null;
      if (el.id) host = root.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (!host) {
        var p = el.closest('label');
        if (p) host = p;
      }
      if (!host) {
        var grp = el.closest('.form-group, .aln-field, .tk-field, .wb-field, .input-row');
        if (grp) host = grp.querySelector('label, .form-label, .aln-lab, .tk-lab');
      }
      if (!host || host.querySelector('.aro-prov-chip')) continue;
      var pc = provClass(el);
      var chip = document.createElement('span');
      chip.className = 'aro-prov-chip ' + pc[1];
      chip.textContent = pc[0];
      host.appendChild(chip);
    }
  }
  function toggleProvenance() {
    provOn = !provOn;
    try { localStorage.setItem(LS_PROV, provOn ? '1' : '0'); } catch (e) {}
    paintProvenance();
    renderBar();
  }

  /* ═══ 7 · THE DESIGN REPORT ════════════════════════════════════════
     One document, the same content whether it leaves as PDF or as a
     spreadsheet: who, what, on what basis, with what assumptions, the
     working, the checks, and the revision it belongs to. */
  function fieldSnapshot(tab) {
    var root = $(tab);
    if (!root) return [];
    var out = [], f = root.querySelectorAll('input, select, textarea');
    for (var i = 0; i < f.length; i++) {
      var el = f[i];
      if (!el.id || el.type === 'hidden' || el.type === 'button') continue;
      if (el.offsetParent === null) continue;
      if (el.type === 'checkbox' || el.type === 'radio') { if (!el.checked) continue; }
      var v = (el.tagName === 'SELECT' && el.options[el.selectedIndex])
        ? el.options[el.selectedIndex].text : el.value;
      if (v === '' || v == null) continue;
      var lab = null;
      try { lab = root.querySelector('label[for="' + CSS.escape(el.id) + '"]'); } catch (e) {}
      if (!lab) { var pl = el.closest('label'); if (pl) lab = pl; }
      var labelCopy = lab ? lab.cloneNode(true) : null;
      if (labelCopy) labelCopy.querySelectorAll('input,select,textarea,button,.aro-prov-chip').forEach(function(node){node.remove();});
      var name = labelCopy ? (labelCopy.textContent || '').replace(/\s+/g, ' ').trim() : el.id;
      var pc = provClass(el);
      out.push({ id: el.id, name: name.slice(0, 70), value: String(v).slice(0, 60), prov: pc[0] });
    }
    return out;
  }

  function reportSections(id) {
    var m = MODULES[id] || {}, b = basisFor(id) || { standards: [], assumptions: [], limits: [], purpose: '' };
    var ck = checksFor(id), t = tally(ck), T = traceFor(id) || [];
    var fields = fieldSnapshot(m.tab || activeTab());
    /* The report's input table is harvested from the visible form. Add the
       derived liquid level explicitly: it is used by the NPSH calculation
       and the 3D scene, but it is not itself an editable form field. */
    if (id === 'pump' && window.state && window.state.pump && window.state.pump.calculated) {
      var pi = window.state.pump.inputs || {}, pr = window.state.pump.results || {};
      fields.push({ id: 'pump-calculated-lll', name: 'Calculated low liquid level, z_LLL',
        value: num(pi.lll, 3) + ' m (plant-grade datum)', prov: 'Calculated' });
      fields.push({ id: 'pump-calculated-static-head', name: 'Static suction head, H_s',
        value: num(pr.Hs, 3) + ' m', prov: 'Calculated' });
      fields.push({ id: 'pump-calculated-npsha', name: 'NPSH available, NPSHa',
        value: num(pr.npsha, 3) + ' m', prov: 'Calculated' });
    }
    var d = now();
    return {
      title: 'DESIGN REPORT — ' + (m.name || ''),
      meta: [
        ['Project', PROJECT.name], ['Client', PROJECT.client || '—'],
        ['Module', m.name || ''], ['Revision', PROJECT.rev],
        ['Calculation version', 'v' + (CALCV[id] || 0)],
        ['Date', isoDate(d) + ' ' + hhmmss(d)],
        ['Engineer', PROJECT.engineer || '—'],
        ['Unit system', unitSystemName()],
        ['Software', 'AROGARA — engine v' + ENGINE_VERSION],
        ['Status', id === 'pump' ? (t.fail ? 'SCREENING FAIL — ' + t.fail + ' critical failure(s)'
                 : (t.warn ? 'SCREENING REVIEW — ' + t.warn + ' warning(s)'
                 : (t.pass ? 'SCREENING CHECKS PASSED — NOT DESIGN APPROVAL' : 'NOT CALCULATED')))
                 : (t.fail ? 'NOT ACCEPTED — ' + t.fail + ' critical failure(s)'
                 : (t.warn ? 'ACCEPTED WITH ' + t.warn + ' WARNING(S)'
                 : (t.pass ? 'ACCEPTED — all ' + t.pass + ' checks passed' : 'NOT CALCULATED')))]
      ],
      purpose: b.purpose, standards: b.standards, assumptions: b.assumptions, limits: b.limits,
      fields: fields, checks: ck, tally: t, trace: T
    };
  }

  function reportHtml(id) {
    var R = reportSections(id);
    var h = '<div style="font-family:Arial,Helvetica,sans-serif;color:#111827;background:#fff;padding:18px;">';
    h += '<div style="border-bottom:3px solid #d96b16;padding-bottom:9px;margin-bottom:14px;text-align:center;">'
      + '<img src="icon-512.png" alt="AROGARA" style="width:64px;height:64px;border-radius:10px;margin-bottom:6px;">'
      + '<div style="font-size:19px;font-weight:800;letter-spacing:.04em;">AROGARA</div>'
      + '<div style="font-size:13px;color:#374151;">' + esc(R.title) + '</div></div>';

    h += '<table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:16px;">';
    for (var i = 0; i < R.meta.length; i += 2) {
      h += '<tr>';
      for (var j = i; j < i + 2 && j < R.meta.length; j++) {
        h += '<th style="text-align:left;background:#f3f4f6;border:1px solid #d1d5db;padding:4px 7px;width:130px;">'
          + esc(R.meta[j][0]) + '</th><td style="border:1px solid #d1d5db;padding:4px 7px;">'
          + esc(R.meta[j][1]) + '</td>';
      }
      h += '</tr>';
    }
    h += '</table>';

    function sec(title, inner, wrapId) {
      return '<div' + (wrapId ? ' id="' + wrapId + '"' : '') + ' style="margin-bottom:16px;">'
        + '<div style="font-size:11px;font-weight:800;'
        + 'letter-spacing:.09em;color:#a8500c;border-bottom:1px solid #d1d5db;padding-bottom:4px;'
        + 'margin-bottom:8px;">' + esc(title) + '</div>' + inner + '</div>';
    }
    h += sec('1 · PURPOSE AND SCOPE', '<div style="font-size:10px;line-height:1.6;">' + esc(R.purpose) + '</div>');

    h += sec('2 · DESIGN BASIS — STANDARDS AND METHODS',
      '<table style="width:100%;border-collapse:collapse;font-size:10px;">'
      + R.standards.map(function (s) {
          return '<tr><td style="border:1px solid #d1d5db;padding:4px 7px;width:210px;"><b>'
            + esc(s[0]) + '</b></td><td style="border:1px solid #d1d5db;padding:4px 7px;">'
            + esc(s[1]) + '</td></tr>';
        }).join('') + '</table>');

    h += sec('3 · DESIGN INPUTS',
      '<table style="width:100%;border-collapse:collapse;font-size:11px;">'
      + '<tr><th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;">PARAMETER</th>'
      + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;">VALUE</th>'
      + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;">SOURCE</th></tr>'
      + R.fields.map(function (f) {
          return '<tr><td style="border:1px solid #d1d5db;padding:3px 6px;">' + esc(f.name)
            + '</td><td style="border:1px solid #d1d5db;padding:3px 6px;">' + esc(f.value)
            + '</td><td style="border:1px solid #d1d5db;padding:3px 6px;color:#4b5563;">' + esc(f.prov) + '</td></tr>';
        }).join('') + '</table>');

    h += sec('4 · ENGINEERING ASSUMPTIONS',
      '<ol style="font-size:10px;line-height:1.6;margin:0;padding-left:18px;">'
      + R.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ol>');

    h += sec('5 · OUT OF SCOPE',
      '<ol style="font-size:10px;line-height:1.6;margin:0;padding-left:18px;">'
      + R.limits.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ol>');

    /* ── The drawing belongs in the report ──────────────────────────────
       A report that is only a table of numbers makes the reader rebuild the
       arrangement in their head. The sheet is generated from the same
       result as the tables beside it — it cannot show a different design —
       and it carries a figure number and a caption like any other engineering
       document. */
    /* The Pump report uses the selected-pump 3D simulation below. Its old
       engineering/piping figures describe a broader plant route and are
       deliberately excluded from this equipment-focused report. */
    var dwg = id === 'pump' ? null : ((window.ARODWG && window.ARODWG.has(id)) ? window.ARODWG.svgFor(id) : null);
    if (dwg) {
      h += sec('6 · ENGINEERING DRAWING',
        '<div style="border:1px solid #d1d5db;padding:6px;background:#fff;">' + dwg + '</div>'
        + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">'
        + 'Figure 1. ' + esc((MODULES[id] || {}).name || '') + ' — engineering design drawing, generated from this '
        + 'calculation. Not for fabrication.</div>', 'aro-rep-sec-dwg');
    }

    /* ── and so does the model ──────────────────────────────────────────
       The drawing gives the dimensions; the 3D view gives the arrangement.
       The layer refuses to hand over a still unless the module is calculated
       and current, so this figure cannot show a superseded design. */
    var shot = null, shotTitle = 'INDUSTRIAL 3D MODEL', shotCaption = null;
    try {
      if (id === 'pump') {
        var pumpCanvas = document.querySelector('#pump-livepanel-3d canvas');
        if (pumpCanvas && pumpCanvas.width) {
          shot = pumpCanvas.toDataURL('image/png');
          shotTitle = 'SELECTED PUMP — 3D SIMULATION';
          shotCaption = 'Selected pump, motor, impeller/rotor, bolted ports and calculated MOC/connection labels.';
        }
      }
      if (!shot) shot = window.ARO3DI ? window.ARO3DI.snapshot(id) : null;
    } catch (e) {}
    if (shot) {
      h += sec((dwg ? '7' : '6') + ' · ' + shotTitle,
        '<div style="border:1px solid #d1d5db;padding:6px;background:#fff;text-align:center;">'
        + '<img src="' + shot + '" style="max-width:100%;height:auto;" alt="">' + '</div>'
        + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">'
        + 'Figure ' + (dwg ? '2' : '1') + '. ' + esc((MODULES[id] || {}).name || '')
        + ' — ' + esc(shotCaption || 'industrial 3D model, built from this calculation.') + '</div>', 'aro-rep-sec-3d');
    }
    /* ── the isometric, projected from the same 3D route ────────────────── */
    var iso = null;
    try { iso = id === 'pump' ? null : (window.ARO3DI ? window.ARO3DI.isometric(id) : null); } catch (e) {}
    var nSec = (dwg ? 1 : 0) + (shot ? 1 : 0);
    if (iso) {
      nSec += 1;
      h += sec((5 + nSec) + ' · PIPING ISOMETRIC',
        '<div style="border:1px solid #d1d5db;padding:6px;background:#fff;">' + iso + '</div>'
        + '<div style="font-size:11px;color:#4b5563;margin-top:5px;text-align:center;">'
        + 'Figure ' + nSec + '. ' + esc((MODULES[id] || {}).name || '')
        + ' — piping isometric, projected from the 3D route on standard isometric axes.</div>', 'aro-rep-sec-iso');
    }

    /* ── bill of material, taken off the assembled model ─────────────────── */
    var bom = null;
    try { bom = window.ARO3DI ? window.ARO3DI.bom(id) : null; } catch (e) {}
    if (bom && bom.length) {
      nSec += 1;
      h += sec((5 + nSec) + ' · BILL OF MATERIAL',
        '<div style="font-size:11px;color:#4b5563;margin-bottom:6px;">Taken from the assembled 3D '
        + 'model — every quantity is counted from a component that is actually in it.</div>'
        + '<table style="width:100%;border-collapse:collapse;font-size:11px;">'
        + '<tr><th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;width:34px;">ITEM</th>'
        + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;">DESCRIPTION</th>'
        + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;width:110px;">SIZE</th>'
        + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:right;width:70px;">QTY</th>'
        + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;width:150px;">MATERIAL</th></tr>'
        + bom.map(function (r, i) {
            return '<tr><td style="border:1px solid #d1d5db;padding:3px 6px;">'
              + (i + 1 < 10 ? '0' : '') + (i + 1) + '</td>'
              + '<td style="border:1px solid #d1d5db;padding:3px 6px;"><b>' + esc(r.label) + '</b>'
              + (r.rating ? ' <i style="color:#6b7280;">' + esc(r.rating) + '</i>' : '')
              + (r.detail ? '<br><span style="color:#6b7280;">' + esc(r.detail) + '</span>' : '')
              + '</td><td style="border:1px solid #d1d5db;padding:3px 6px;">' + esc(r.size) + '</td>'
              + '<td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;font-weight:800;">'
              + (r.unit === 'm' ? Number(r.qty).toFixed(2) + ' m' : Math.round(r.qty) + ' ' + esc(r.unit))
              + '</td><td style="border:1px solid #d1d5db;padding:3px 6px;">' + esc(r.material) + '</td></tr>';
          }).join('')
        + '</table>');
    }

    var graphs = graphsFor(id);
    if (graphs) {
      nSec += 1;
      h += sec((5 + nSec) + ' · PERFORMANCE GRAPHS',
        '<div style="font-size:11px;color:#4b5563;margin-bottom:6px;">The same charts the module\'s own '
        + 'results panel plots from this calculation.</div>' + graphs, 'aro-rep-sec-graphs');
    }

    var mfgDetail = mfgDetailFor(id);
    if (mfgDetail) {
      nSec += 1;
      h += sec((5 + nSec) + (id === 'pump' ? ' · ELEVATION & NPSH SCHEMATIC' : ' · MANUFACTURING / FABRICATION DETAIL'), mfgDetail, 'aro-rep-sec-mfg');
    }

    /* module-contributed sections, in the order the module listed them */
    var modSections = (PUB[id] && PUB[id].sections) || null;
    if (modSections) {
      modSections.forEach(function (ms, mi) {
        if (!ms || !ms.html) return;
        nSec += 1;
        h += sec((5 + nSec) + ' · ' + (ms.title || 'DETAIL'), ms.html, 'aro-rep-sec-mod' + mi);
      });
    }

    var pumpAdvDetail = pumpAdvancedDetailFor(id);
    if (pumpAdvDetail) {
      nSec += 1;
      h += sec((5 + nSec) + ' · PUMP HYDRAULICS ADVANCED UPGRADE', pumpAdvDetail, 'aro-rep-sec-pumpadv');
    }

    if (R.trace.length) {
      h += sec((6 + nSec) + ' · CALCULATION',
        R.trace.map(function (s) {
          return '<div style="border:1px solid #d1d5db;border-radius:3px;padding:7px 9px;margin-bottom:6px;font-size:10px;">'
            + '<div style="font-weight:800;color:#374151;">' + esc(s.title) + '</div>'
            + '<div style="color:#a8500c;font-family:monospace;margin:3px 0;">' + esc(s.formula) + '</div>'
            + '<div style="font-family:monospace;color:#4b5563;line-height:1.55;white-space:normal;">' + esc(s.subst).replace(/\n/g, '<br>') + '</div>'
            + '<div style="font-family:monospace;font-weight:800;">= ' + esc(s.result) + '</div>'
            + (s.note ? '<div style="color:#6b7280;margin-top:3px;">' + esc(s.note) + '</div>' : '')
            + '</div>';
        }).join(''));
    }

    h += sec((7 + nSec) + ' · DESIGN VALIDATION',
      '<div style="font-size:10px;margin-bottom:8px;"><b>' + R.tally.pass + '</b> passed &nbsp;·&nbsp; <b>'
      + (R.tally.warn || 0) + '</b> warnings &nbsp;·&nbsp; <b>' + (R.tally.fail || 0) + '</b> critical failures</div>'
      + '<table style="width:100%;border-collapse:collapse;font-size:11px;">'
      + '<tr><th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;width:70px;">RESULT</th>'
      + '<th style="border:1px solid #d1d5db;padding:3px 6px;background:#f3f4f6;text-align:left;">CHECK</th></tr>'
      + (R.checks.length ? R.checks.map(function (c) {
          var col = c.status === 'fail' ? '#b02b2b' : (c.status === 'warn' ? '#8a5a0f' : '#126b4a');
          return '<tr><td style="border:1px solid #d1d5db;padding:3px 6px;color:' + col + ';font-weight:800;">'
            + (BADGE[c.status] || BADGE.info)[0] + '</td><td style="border:1px solid #d1d5db;padding:3px 6px;">'
            + '<b>' + esc(c.label) + '</b>' + (c.clause ? ' <i style="color:#6b7280;">(' + esc(c.clause) + ')</i>' : '')
            + (c.detail ? '<br>' + esc(c.detail) : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="2" style="border:1px solid #d1d5db;padding:5px;">Not calculated.</td></tr>')
      + '</table>');

    h += '<div style="margin-top:20px;border-top:1px solid #d1d5db;padding-top:8px;font-size:11px;color:#6b7280;">'
      + 'This report is a calculation record produced by AROGARA engine v' + ENGINE_VERSION
      + '. Results are only as good as the inputs and the assumptions listed in section 4; the '
      + 'issuing engineer remains responsible for the design.</div></div>';
    return h;
  }

  function openReport() {
    var id = activeModule();
    /* ── A report must not be issued from superseded results ────────────
       The report is the artefact that leaves the building. Generating one
       from a calculation the inputs have already moved away from produces a
       document that looks issued, carries a revision, and describes a design
       nobody computed. The block is on the REPORT, not on the screen: the
       results stay visible, marked outdated, so the engineer can still see
       what the last run said. */
    var st = window.AROSTATE;
    if (st) {
      var sState = st.state(id), label = st.label ? st.label(id) : id;
      if (sState === 'OUTDATED') {
        modal('REPORT BLOCKED — RESULTS ARE OUT OF DATE',
          '<div class="aro-note">The design inputs for ' + esc(label) + ' have changed since the last '
          + 'calculation, so the results on screen no longer describe the design as it now stands. '
          + 'A report generated from them would carry a revision and a date against numbers nobody '
          + 'calculated.</div>'
          + '<div class="aro-sec"><h4>WHAT TO DO</h4><div>Press RUN CALCULATION on the module, then '
          + 'generate the report. Nothing has been lost — the previous results are still on screen, '
          + 'marked as superseded.</div></div>',
          '<button class="aro-eb-btn" id="aro-rep-run">RUN CALCULATION</button>');
        bind('aro-rep-run', function () {
          closeModal();
          var strip = document.querySelector('[data-aro-run="' + id + '"]');
          if (strip) strip.click();
        });
        return;
      }
      if (sState === 'NOT_CALCULATED' || sState === 'ERROR') {
        modal('NOTHING TO REPORT',
          '<div class="aro-note">' + esc(label) + ' has not been calculated. A design report is a record '
          + 'of a calculation; there is nothing yet to record.</div>'
          + '<div class="aro-sec"><h4>WHAT TO DO</h4><div>Enter the design inputs and press RUN '
          + 'CALCULATION, then generate the report.</div></div>');
        return;
      }
    }
    var body = '<div id="aro-rep-body" style="background:#fff;">' + reportHtml(id) + '</div>';
    modal('DESIGN REPORT — ' + (MODULES[id] ? MODULES[id].name : ''),
      reportToggleRow(body) + body,
      '<button class="aro-eb-btn" id="aro-rep-pdf">DOWNLOAD PDF</button>'
      + '<button class="aro-eb-btn" id="aro-rep-xls">DOWNLOAD EXCEL</button>'
      + '<button class="aro-eb-btn" id="aro-rep-print">PRINT</button>', { viewTools: true });
    bind('aro-rep-pdf', function () { reportPdf(id); });
    bind('aro-rep-xls', function () { reportExcel(id); });
    bind('aro-rep-print', function () { window.print(); });
    wireReportToggles();
  }

  /* ── WHICH FIGURES GO IN THE REPORT ────────────────────────────────────
     "if user want they can add the 3d simulation image in report side
      other wise remove it. same case for all the graphs, 3d view,
      images report side."

     The three figure sections a report can carry — the engineering
     drawing, the industrial 3D model, the piping isometric — are each
     wrapped with a stable id by sec() above. This row shows or hides
     those wrappers directly: nothing is rebuilt, no second copy of the
     report is generated, so DOWNLOAD PDF and PRINT — which both read the
     same #aro-rep-body the checkboxes act on — see exactly what the
     screen shows. DOWNLOAD EXCEL is untouched: it was never carrying
     these figures, only the numeric tables, so there is nothing in it
     for this control to remove.

     The choice is remembered per browser, not per report, since asking
     an engineer to hide the same section every time they open a report
     is the failure this exists to fix. On first use every figure is
     shown — the report is not quietly thinner than it used to be until
     someone decides to make it that way. */
  var REPORT_TOGGLES = [
    { id: 'aro-rep-sec-3d', key: '3d', label: '3D model' },
    { id: 'aro-rep-sec-iso', key: 'iso', label: 'Piping isometric' },
    { id: 'aro-rep-sec-dwg', key: 'dwg', label: 'Engineering drawing' },
    { id: 'aro-rep-sec-graphs', key: 'graphs', label: 'Performance graphs' },
    { id: 'aro-rep-sec-mfg', key: 'mfg', label: 'Manufacturing detail' },
    /* Pump Hydraulics only — family comparison, configuration and internal
       flow visualization, folded into one block by pumpAdvancedPhasesHTML().
       A no-op checkbox on every other module's report, exactly like the
       five above already are for a module that has no such section. */
    { id: 'aro-rep-sec-pumpadv', key: 'pumpadv', label: 'Pump advanced upgrade sections' }
  ];
  function reportPrefs() {
    try { return JSON.parse(localStorage.getItem('aro_report_figs_v1') || '{}'); }
    catch (e) { return {}; }
  }
  function setReportPref(key, on) {
    var p = reportPrefs(); p[key] = on;
    try { localStorage.setItem('aro_report_figs_v1', JSON.stringify(p)); } catch (e) {}
  }
  function reportToggleRow(bodyHtml) {
    var prefs = reportPrefs();
    /* Only offer a checkbox for a section this module's report actually
       contains — reportHtml() already builds each of these sections
       conditionally (a piping isometric with no route, pump-advanced
       detail on anything but 'pump', etc. are never written into the
       body at all), so a checkbox with no matching section id in the
       body controls nothing and only implies content that isn't there.
       Checking for the wrapper id inside the already-built body is exact
       by construction: it can never disagree with what PRINT/PDF see,
       because it is reading the same markup they read. */
    var present = REPORT_TOGGLES.filter(function (t) {
      return !bodyHtml || bodyHtml.indexOf('id="' + t.id + '"') !== -1;
    });
    var boxes = present.map(function (t) {
      var on = prefs[t.key] !== false;   /* shown unless explicitly turned off */
      return '<label style="display:inline-flex;align-items:center;gap:5px;margin-right:16px;'
        + 'font-size:11px;color:#374151;cursor:pointer;">'
        + '<input type="checkbox" class="aro-rep-tog" data-id="' + t.id + '" data-key="' + t.key + '"'
        + (on ? ' checked' : '') + '> ' + esc(t.label) + '</label>';
    }).join('');
    var fmt = (window.AROPDF_FORMAT ? window.AROPDF_FORMAT.get() : 'a4');
    var sizeBtns = ['a4', 'a3'].map(function (f) {
      var on = fmt === f;
      return '<button type="button" class="aro-rep-size" data-fmt="' + f + '" style="font-family:inherit;'
        + 'font-size:10.5px;font-weight:800;letter-spacing:.03em;padding:3px 12px;border-radius:3px;cursor:pointer;'
        + 'border:1px solid ' + (on ? '#a8500c' : '#d1d5db') + ';background:' + (on ? '#a8500c' : '#fff')
        + ';color:' + (on ? '#fff' : '#374151') + ';">' + f.toUpperCase() + '</button>';
    }).join('');
    return '<div class="aro-no-print" style="background:#f8fafc;border:1px solid #d1d5db;border-radius:4px;'
      + 'padding:8px 12px;margin-bottom:12px;font-family:Arial,Helvetica,sans-serif;'
      + 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;">'
      + '<span style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#a8500c;">REPORT CONTENTS</span>' + boxes
      + '<span style="flex:1 1 auto;"></span>'
      + '<span style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#a8500c;">PAGE SIZE</span>'
      + '<span id="aro-rep-size-row" style="display:inline-flex;gap:4px;">' + sizeBtns + '</span>'
      + '</div>'
      + '<style>@media print{.aro-no-print{display:none !important;}}</style>';
  }
  function applyReportToggles() {
    var prefs = reportPrefs();
    REPORT_TOGGLES.forEach(function (t) {
      var sec2 = document.getElementById(t.id);
      if (sec2) sec2.style.display = (prefs[t.key] === false) ? 'none' : '';
    });
  }
  function wireReportToggles() {
    applyReportToggles();
    var boxes = document.querySelectorAll('.aro-rep-tog');
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].addEventListener('change', function (e) {
        setReportPref(e.target.getAttribute('data-key'), e.target.checked);
        applyReportToggles();
      });
    }
    var sizeRow = document.getElementById('aro-rep-size-row');
    if (sizeRow && window.AROPDF_FORMAT) {
      sizeRow.querySelectorAll('.aro-rep-size').forEach(function (b) {
        b.addEventListener('click', function () {
          window.AROPDF_FORMAT.set(b.getAttribute('data-fmt'));
          sizeRow.querySelectorAll('.aro-rep-size').forEach(function (b2) {
            var on = b2 === b;
            b2.style.border = '1px solid ' + (on ? '#a8500c' : '#d1d5db');
            b2.style.background = on ? '#a8500c' : '#fff';
            b2.style.color = on ? '#fff' : '#374151';
          });
        });
      });
    }
  }

  /* ── Generic reusable "REPORT CONTENTS" toggle row ──────────────────────
     reportToggleRow()/wireReportToggles() above are wired specifically to
     this file's own reportHtml() output and its REPORT_TOGGLES vocabulary.
     A module's own bespoke report — built entirely in app.js, outside this
     pipeline (e.g. STHE's technical/manufacturing datasheet) — still wants
     the identical show/hide-a-section pattern rather than a second, ad hoc
     implementation. These take the section list and a storage key as
     arguments instead of assuming REPORT_TOGGLES/aro_report_figs_v1, so any
     bespoke report can reuse the exact same mechanism the top-toolbar
     report uses, without touching that report's own saved preferences. */
  function genericTogglePrefs(storeKey) {
    try { return JSON.parse(localStorage.getItem(storeKey) || '{}') || {}; } catch (e) { return {}; }
  }
  function setGenericTogglePref(storeKey, key, on) {
    var p = genericTogglePrefs(storeKey); p[key] = on;
    try { localStorage.setItem(storeKey, JSON.stringify(p)); } catch (e) {}
  }
  function genericToggleRow(bodyHtml, sections, storeKey) {
    var prefs = genericTogglePrefs(storeKey);
    var present = sections.filter(function (t) {
      return !bodyHtml || bodyHtml.indexOf('id="' + t.id + '"') !== -1;
    });
    if (!present.length) return '';
    var boxes = present.map(function (t) {
      var on = prefs[t.id] !== false;   /* shown unless explicitly turned off */
      return '<label style="display:inline-flex;align-items:center;gap:5px;margin-right:16px;'
        + 'font-size:11px;color:#374151;cursor:pointer;">'
        + '<input type="checkbox" class="aro-gtog" data-store="' + esc(storeKey) + '" data-id="' + esc(t.id) + '"'
        + (on ? ' checked' : '') + '> ' + esc(t.label) + '</label>';
    }).join('');
    return '<div class="aro-no-print" style="background:#f8fafc;border:1px solid #d1d5db;border-radius:4px;'
      + 'padding:8px 12px;margin-bottom:12px;font-family:Arial,Helvetica,sans-serif;'
      + 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;">'
      + '<span style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#a8500c;">REPORT CONTENTS</span>' + boxes
      + '</div>'
      + '<style>@media print{.aro-no-print{display:none !important;}}</style>';
  }
  function applyGenericToggles(storeKey, sections, root) {
    var prefs = genericTogglePrefs(storeKey);
    var scope = root || document;
    sections.forEach(function (t) {
      var el = scope.querySelector('#' + t.id);
      if (el) el.style.display = (prefs[t.id] === false) ? 'none' : '';
    });
  }
  function wireGenericToggles(storeKey, sections, root) {
    var scope = root || document;
    applyGenericToggles(storeKey, sections, scope);
    scope.querySelectorAll('.aro-gtog[data-store="' + storeKey + '"]').forEach(function (b) {
      b.addEventListener('change', function (e) {
        setGenericTogglePref(storeKey, e.target.getAttribute('data-id'), e.target.checked);
        applyGenericToggles(storeKey, sections, scope);
      });
    });
  }

  function fileStem(id) {
    var m = MODULES[id] || { code: 'XX' };
    return (PROJECT.name || 'UNTITLED').replace(/[^A-Za-z0-9_-]+/g, '_')
      + '_' + m.code + '_REV' + PROJECT.rev + '_' + isoDate(now());
  }

  function reportPdf(id) {
    var el = $('aro-rep-body');
    if (!el) return;
    if (typeof window.AROPDF === 'function') {
      window.AROPDF(el, fileStem(id) + '.pdf', { landscape: false, bg: '#ffffff' });
    } else {
      window.print();
    }
  }

  /* Excel: an HTML workbook. Every spreadsheet in use opens it, it needs no
     library, and unlike CSV it keeps the sheet structure and the headings. */
  function reportExcel(id) {
    var R = reportSections(id);
    function row(a, b, c) {
      return '<tr><td>' + esc(a) + '</td><td>' + esc(b == null ? '' : b) + '</td><td>'
        + esc(c == null ? '' : c) + '</td></tr>';
    }
    var x = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8">'
      + '<style>td,th{border:1px solid #999;padding:3px 5px;font-family:Arial;font-size:10pt;} '
      + 'th{background:#eee;font-weight:bold;} .h{background:#d96b16;color:#fff;font-weight:bold;}</style>'
      + '</head><body><table>';
    x += '<tr><td class="h" colspan="3">' + esc(R.title) + '</td></tr>';
    R.meta.forEach(function (m) { x += row(m[0], m[1], ''); });
    x += '<tr><td class="h" colspan="3">DESIGN BASIS</td></tr>';
    R.standards.forEach(function (s) { x += row(s[0], s[1], ''); });
    x += '<tr><td class="h" colspan="3">DESIGN INPUTS</td></tr>';
    x += '<tr><th>PARAMETER</th><th>VALUE</th><th>SOURCE</th></tr>';
    R.fields.forEach(function (f) { x += row(f.name, f.value, f.prov); });
    x += '<tr><td class="h" colspan="3">ENGINEERING ASSUMPTIONS</td></tr>';
    R.assumptions.forEach(function (a, i) { x += row(i + 1, a, ''); });
    x += '<tr><td class="h" colspan="3">OUT OF SCOPE</td></tr>';
    R.limits.forEach(function (a, i) { x += row(i + 1, a, ''); });
    if (R.trace.length) {
      x += '<tr><td class="h" colspan="3">CALCULATION</td></tr>';
      x += '<tr><th>STEP</th><th>EQUATION / SUBSTITUTION</th><th>RESULT</th></tr>';
      R.trace.forEach(function (s) { x += row(s.title, s.formula + '  |  ' + s.subst, s.result); });
    }
    x += '<tr><td class="h" colspan="3">DESIGN VALIDATION</td></tr>';
    x += '<tr><th>RESULT</th><th>CHECK</th><th>DETAIL</th></tr>';
    R.checks.forEach(function (c) {
      x += row((BADGE[c.status] || BADGE.info)[0], c.label + (c.clause ? ' (' + c.clause + ')' : ''), c.detail);
    });
    x += '</table></body></html>';
    download(new Blob([x], { type: 'application/vnd.ms-excel' }), fileStem(id) + '.xls');
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }

  /* ═══ 8 · PROJECTS ═════════════════════════════════════════════════
     A design that only exists until the tab closes is not a design. A
     project is every field on every tab, the unit system, the revision, and
     the calculation versions — enough to reopen the work exactly as it was
     left, and enough to hand to somebody else. */
  function allFields() {
    var out = {}, f = document.querySelectorAll('input[id], select[id], textarea[id]');
    for (var i = 0; i < f.length; i++) {
      var el = f[i];
      if (el.type === 'hidden' || el.type === 'button' || el.type === 'submit' || el.type === 'file') continue;
      if (/^aro-/.test(el.id)) continue;                       // this layer's own controls
      out[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? !!el.checked : el.value;
    }
    return out;
  }
  function restoreFields(map) {
    var n = 0;
    for (var id in map) {
      var el = $(id);
      if (!el) continue;
      try {
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!map[id];
        else el.value = map[id];
        el.setAttribute('data-aro-touched', '1');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        n++;
      } catch (e) {}
    }
    return n;
  }

  /* ── Storage ───────────────────────────────────────────────────────────
     This used to keep its own store (aro_projects_v1 / aro_project_current_v1),
     a whole-DOM field snapshot under a completely different schema from the
     PROJECT tab's tagged equipment/line records — an engineer could save
     from this bar and the PROJECT tab's SAVED PROJECTS list would never
     show it, or the reverse. There is now exactly one project record,
     owned by window.AROPROJECT; this bar reads and writes through it and
     keeps its own field-snapshot habit as one property on that same
     record, not a parallel document. Where AROPROJECT is not present (an
     older build, or this file loaded standalone) every function below
     degrades to a no-op rather than throwing, so the rest of the bar keeps
     working without Save/Open. */
  function haveProjectStore() { return !!(window.AROPROJECT && window.AROPROJECT.save); }

  function loadStore() {
    if (!haveProjectStore()) return {};
    try { return window.AROPROJECT.list() || {}; } catch (e) { return {}; }
  }

  function snapshot() {
    var mods = {};
    for (var k in PUB) {
      if (!PUB[k]) continue;
      mods[k] = { at: PUB[k].at, version: CALCV[k] || 0, checks: PUB[k].checks || [] };
    }
    return {
      id: PROJECT.id, name: PROJECT.name, rev: PROJECT.rev, client: PROJECT.client,
      engineer: PROJECT.engineer, note: PROJECT.note,
      created: PROJECT.created, modified: new Date().toISOString(),
      units: (($('global-unit-system') || {}).value) || 'SI',
      fields: allFields(), modules: mods, engine: ENGINE_VERSION
    };
  }

  /* Pulls PROJECT (this bar's small view model) back out of whatever
     AROPROJECT is currently holding open, after that record changes under
     us — a save, an open, or a switch made from the PROJECT tab itself. */
  function syncProjectFromStore(force) {
    if (!haveProjectStore()) return;
    var p = window.AROPROJECT.project();
    if (!p) return;
    /* aro-project.js boots after this file (script order in index.html),
       and the PROJECT tab can also switch or rename the open project on
       its own — so this bar cannot assume its view of PROJECT is current
       just because nothing happened through its own Save/Open UI. It is
       always safe to pull a *different* project's details in. Pulling the
       SAME project's details in is skipped only while PROJECT.detailsDirty
       is set — an edit made in this bar's own PROJECT SETTINGS panel via
       APPLY, not yet written through by SAVE. This is deliberately its own
       flag rather than the workspace-wide PROJECT.dirty, which goes true
       the instant any field on any tab changes and would otherwise block
       every sync from the moment the app is touched at all. */
    if (!force && p.id === PROJECT.id && PROJECT.detailsDirty) return;
    PROJECT.id = p.id; PROJECT.name = p.projectName || 'UNTITLED'; PROJECT.rev = p.revision || 'A';
    PROJECT.client = p.client || ''; PROJECT.engineer = p.engineer || '';
    PROJECT.note = p.description || ''; PROJECT.created = p.createdAt; PROJECT.modified = p.modifiedAt;
  }

  function doSave(asNew, name) {
    if (!haveProjectStore()) return false;
    if (asNew) {
      var newId = window.AROPROJECT.saveAs(name);
      if (!newId) return false;
    } else {
      window.AROPROJECT.setDetails({ name: PROJECT.name, client: PROJECT.client,
        engineer: PROJECT.engineer, rev: PROJECT.rev, note: PROJECT.note });
    }
    window.AROPROJECT.setFields(allFields());
    var mods = {};
    for (var k in PUB) { if (PUB[k]) mods[k] = { at: PUB[k].at, version: CALCV[k] || 0, checks: PUB[k].checks || [] }; }
    window.AROPROJECT.setModulesSnapshot(mods);
    window.AROPROJECT.setUnits((($('global-unit-system') || {}).value) || 'SI');
    window.AROPROJECT.save();
    syncProjectFromStore(true);
    PROJECT.dirty = false;
    PROJECT.detailsDirty = false;
    renderBar();
    toast('Project saved — ' + PROJECT.name + ' rev ' + PROJECT.rev);
    return true;
  }

  function doOpen(pid) {
    if (!haveProjectStore()) return;
    window.AROPROJECT.loadById(pid);
    var p = window.AROPROJECT.project();
    if (!p) return;
    syncProjectFromStore(true);
    PROJECT.dirty = false;
    PROJECT.detailsDirty = false;
    var us = $('global-unit-system');
    if (us && p.units) { us.value = p.units; us.dispatchEvent(new Event('change', { bubbles: true })); }
    var n = restoreFields(p.fields || {});
    for (var k in (p.modulesSnapshot || {})) CALCV[k] = p.modulesSnapshot[k].version || 0;
    closeModal();
    renderBar();
    toast('Opened ' + p.projectName + ' rev ' + PROJECT.rev + ' — ' + n + ' fields restored. Re-run each module to refresh its results.');
  }

  function doNew() {
    if (PROJECT.dirty && !confirm('The current project has unsaved changes. Start a new one anyway?')) return;
    PROJECT = { id: null, name: 'UNTITLED', rev: 'A', client: '', engineer: '', note: '',
                created: null, modified: null, dirty: false, detailsDirty: false };
    PUB = {}; STALE = {}; CALCV = {}; LAST_TAB_MODULE = {};
    if (haveProjectStore()) window.AROPROJECT.newProject();
    closeModal();
    renderBar();
    toast('New project. Field values are left as they are — reset a module to clear them.');
  }

  function bumpRev() {
    var r = PROJECT.rev;
    if (/^[A-Z]$/.test(r)) PROJECT.rev = r === 'Z' ? 'AA' : String.fromCharCode(r.charCodeAt(0) + 1);
    else if (/^\d+$/.test(r)) PROJECT.rev = String(parseInt(r, 10) + 1);
    else PROJECT.rev = r + '1';
    PROJECT.dirty = true;
    PROJECT.detailsDirty = true;
    renderBar();
  }

  function projectTree() {
    var groups = {};
    for (var k in MODULES) {
      var m = MODULES[k];
      (groups[m.tab] = groups[m.tab] || []).push(k);
    }
    var tabName = { 'pump-tab': 'PUMPS', 'line-tab': 'LINES', 'sthe-tab': 'HEAT EXCHANGERS',
                    'tank-tab': 'TANKS', 'workbench-tab': 'DRAWINGS' };
    var h = '<div class="aro-tree">';
    for (var tab in groups) {
      h += '<div class="aro-tree-r" style="background:rgba(148,163,184,0.08);cursor:default;">'
        + '<span class="aro-tree-n">' + esc(tabName[tab] || tab) + '</span></div>';
      groups[tab].forEach(function (k) {
        var p = PUB[k], ck = p ? (p.checks || []) : [], t = tally(ck);
        var state = !p ? '<span class="aro-tree-m">not calculated</span>'
          : '<span class="aro-tree-m ' + statusColourClass(verdict(t)) + '">'
            + t.pass + ' pass · ' + (t.warn || 0) + ' warn · ' + (t.fail || 0) + ' fail  ·  v'
            + (CALCV[k] || 0) + '</span>';
        h += '<div class="aro-tree-r" data-goto="' + k + '" style="padding-left:26px;">'
          + '<span class="aro-tree-n" style="font-weight:' + (p ? 700 : 400) + ';">'
          + esc(MODULES[k].name) + '</span>' + state + '</div>';
      });
    }
    h += '</div>';
    return h;
  }

  function openProject() {
    var store = loadStore();
    var keys = Object.keys(store).sort(function (a, b) {
      return String(store[b].modifiedAt || '').localeCompare(String(store[a].modifiedAt || ''));
    });
    var h = '<div class="aro-sec"><h4>CURRENT PROJECT</h4><div class="aro-kv">'
      + '<i>PROJECT NAME</i><input class="aro-in" id="aro-pj-name" value="' + esc(PROJECT.name) + '">'
      + '<i>CLIENT</i><input class="aro-in" id="aro-pj-client" value="' + esc(PROJECT.client) + '">'
      + '<i>ENGINEER</i><input class="aro-in" id="aro-pj-eng" value="' + esc(PROJECT.engineer) + '">'
      + '<i>REVISION</i><input class="aro-in" id="aro-pj-rev" value="' + esc(PROJECT.rev) + '">'
      + '<i>NOTE</i><input class="aro-in" id="aro-pj-note" value="' + esc(PROJECT.note) + '">'
      + '</div><div style="margin-top:9px;display:flex;gap:7px;flex-wrap:wrap;">'
      + '<button class="aro-eb-btn" id="aro-pj-apply">APPLY</button>'
      + '<button class="aro-eb-btn" id="aro-pj-bump">NEXT REVISION</button></div></div>';

    h += '<div class="aro-sec"><h4>DESIGN TREE — THIS PROJECT</h4>' + projectTree() + '</div>';

    h += '<div class="aro-sec"><h4>SAVED PROJECTS</h4>';
    if (!keys.length) {
      h += '<div class="aro-note">Nothing saved yet. SAVE writes the whole workspace — every field '
         + 'on every tab, the unit system and the revision — into this browser.</div>';
    } else {
      h += '<div class="aro-tree">' + keys.map(function (k) {
        var p = store[k];
        return '<div class="aro-tree-r' + (k === PROJECT.id ? ' sel' : '') + '" data-open="' + k + '">'
          + '<span class="aro-tree-n">' + esc(p.projectName) + ' <span class="aro-tree-m">rev ' + esc(p.revision || 'A') + '</span></span>'
          + '<span class="aro-tree-m">' + esc(String(p.modifiedAt || '').slice(0, 16).replace('T', ' ')) + '</span>'
          + '<button class="aro-x" data-del="' + k + '" title="Delete">&#10005;</button></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    modal('PROJECT — ' + PROJECT.name,
      h,
      '<button class="aro-eb-btn" id="aro-pj-new">NEW</button>'
      + '<button class="aro-eb-btn" id="aro-pj-save">SAVE</button>'
      + '<button class="aro-eb-btn" id="aro-pj-saveas">SAVE AS</button>'
      + '<button class="aro-eb-btn" id="aro-pj-export">EXPORT JSON</button>'
      + '<button class="aro-eb-btn" id="aro-pj-import">IMPORT JSON</button>');

    bind('aro-pj-apply', function () {
      PROJECT.name = ($('aro-pj-name').value || 'UNTITLED').trim();
      PROJECT.client = $('aro-pj-client').value.trim();
      PROJECT.engineer = $('aro-pj-eng').value.trim();
      PROJECT.rev = ($('aro-pj-rev').value || 'A').trim();
      PROJECT.note = $('aro-pj-note').value.trim();
      PROJECT.dirty = true;
      PROJECT.detailsDirty = true;
      renderBar();
      toast('Project details updated.');
    });
    bind('aro-pj-bump', function () { bumpRev(); $('aro-pj-rev').value = PROJECT.rev; toast('Revision ' + PROJECT.rev); });
    bind('aro-pj-new', doNew);
    bind('aro-pj-save', function () { if ($('aro-pj-name')) PROJECT.name = ($('aro-pj-name').value || 'UNTITLED').trim(); doSave(false); closeModal(); });
    bind('aro-pj-saveas', function () {
      var n = prompt('Save the current workspace as a new project named:', PROJECT.name + ' COPY');
      if (n) { doSave(true, n.trim()); closeModal(); }
    });
    bind('aro-pj-export', function () {
      var rec = haveProjectStore() ? window.AROPROJECT.project() : null;
      download(new Blob([JSON.stringify(rec || snapshot(), null, 2)], { type: 'application/json' }),
        (PROJECT.name || 'project').replace(/[^A-Za-z0-9_-]+/g, '_') + '.arogara.json');
    });
    bind('aro-pj-import', function () {
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          if (!haveProjectStore()) { alert('The project store is not available.'); return; }
          try {
            var p = JSON.parse(rd.result);
            var id = window.AROPROJECT.importJSON(p);
            if (!id) throw new Error('unrecognised shape');
            doOpen(id);
          } catch (e) { alert('That file is not an AROGARA project export.'); }
        };
        rd.readAsText(f);
      };
      inp.click();
    });

    var box = $('aro-mod');
    if (box) box.addEventListener('click', function (e) {
      var del = e.target.getAttribute && e.target.getAttribute('data-del');
      if (del) {
        e.stopPropagation();
        if (confirm('Delete this saved project? This cannot be undone.') && haveProjectStore()) {
          window.AROPROJECT.deleteById(del); openProject();
        }
        return;
      }
      var r = e.target.closest ? e.target.closest('[data-open]') : null;
      if (r) { doOpen(r.getAttribute('data-open')); return; }
      var g = e.target.closest ? e.target.closest('[data-goto]') : null;
      if (g) { gotoModule(g.getAttribute('data-goto')); closeModal(); }
    });
  }

  /* ═══ 8b · STALE BLOCKING DIALOGS ══════════════════════════════════
     Six modules answer a RUN with missing inputs by throwing up a
     full-viewport "REQUIRED INPUTS MISSING" dialog, each named
     <prefix>-reqinput-modal. None of them closes when you leave the tab —
     and because the dialog is position:fixed and covers the whole window,
     it goes on swallowing every click on whatever tab you move to. The
     symptom is the worst kind: buttons on a completely different module
     stop responding, silently, with nothing on screen to explain it (the
     dialog is drawn over the tab you have just left, so you never see it).

     A dialog like that is an answer to a button you pressed on a tab you
     are no longer looking at. Leaving the tab withdraws the question. */
  function dismissStaleDialogs() {
    var d = document.querySelectorAll('[id$="-reqinput-modal"]');
    for (var i = 0; i < d.length; i++) d[i].remove();
  }

  function gotoModule(id) {
    var m = MODULES[id];
    if (!m) return;
    var t = document.querySelector('.nav-tab[data-tab="' + m.tab + '"]');
    if (t) t.click();
    LAST_TAB_MODULE[m.tab] = id;
    setTimeout(renderBar, 220);
  }

  /* ═══ 8c · P&ID → EQUIPMENT → DESIGN MODULE ════════════════════════
     A tag on a P&ID and a design in a sizing module are the same piece of
     equipment, and until now they were two unrelated pieces of data typed
     twice. This carries what the drawing already knows — tag, service fluid,
     duty, temperature, pressure — into the module that sizes it, and takes
     you there.

     Everything crosses in SI and is written through setInputFromSI, so a
     drawing whose flow is in m³/h lands correctly in a workspace displaying
     US customary. What the drawing does not know is left alone rather than
     guessed: this seeds a design, it does not complete one. */
  var LINK_TARGET = {
    pump:          { tab: 'pump-tab',  module: 'pump', label: 'Pump Hydraulics' },
    compressor:    { tab: 'pump-tab',  module: 'pump', label: 'Pump Hydraulics' },
    heatexchanger: { tab: 'sthe-tab',  module: 'sthe', label: 'Heat Exchanger' },
    vessel:        { tab: 'tank-tab',  module: 'tank', label: 'Tank Design' }
  };

  function setSI(id, si, dp) {
    var el = $(id);
    if (!el || si == null || !isFinite(si)) return false;
    if (typeof window.setInputFromSI === 'function') window.setInputFromSI(id, si, dp);
    else el.value = String(si);
    el.setAttribute('data-aro-touched', '1');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  function setText(id, v) {
    var el = $(id);
    if (!el || v == null || v === '') return false;
    el.value = String(v);
    el.setAttribute('data-aro-touched', '1');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  /* Match a free-text fluid name against a <select> by its option text. */
  function setFluid(id, name) {
    var el = $(id);
    if (!el || !name) return false;
    var want = String(name).toLowerCase().trim();
    for (var i = 0; i < el.options.length; i++) {
      if ((el.options[i].text || '').toLowerCase().trim() === want) {
        el.selectedIndex = i;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  function sendToModule(item) {
    item = item || {};
    var t = LINK_TARGET[item.category];
    if (!t) {
      toast('There is no sizing module for a ' + (item.category || 'component of this kind') + '.');
      return false;
    }
    /* With a project open, a tagged item on the drawing is a project object,
       not a scratch calculation. Hand it to the project layer first so the
       design is recorded against its tag and comes back with a status. */
    if (window.AROPROJECT && window.AROPROJECT.isOpen()) {
      var adopted = window.AROPROJECT.adopt(item, t.module);
      if (adopted) {
        window.AROPROJECT.open(adopted.id);
        toast(adopted.tag + ' → ' + t.label + '. Recorded in the project; the design status comes '
          + 'back to the equipment list when you run it.');
        return true;
      }
    }

    var carried = [];
    var tabBtn = document.querySelector('.nav-tab[data-tab="' + t.tab + '"]');
    if (tabBtn) tabBtn.click();
    dismissStaleDialogs();

    if (t.module === 'pump') {
      if (setText('pump-tag', item.tag)) carried.push('tag ' + item.tag);
      if (setFluid('pump-fluid', item.fluid)) carried.push('fluid ' + item.fluid);
      /* the drawing carries m³/h; the field is litres per hour in SI */
      if (isFinite(item.flow) && item.flow > 0 && setSI('pump-vol-flow-lhr', item.flow * 1000, 0))
        carried.push('flow ' + item.flow + ' m³/h');
      if (isFinite(item.temp) && setSI('pump-temp-op', item.temp, 1)) carried.push('temperature ' + item.temp + ' °C');
      if (isFinite(item.press) && setSI('pump-vessel-press-g', item.press, 4)) carried.push('suction pressure ' + item.press + ' bar g');
    } else if (t.module === 'sthe') {
      /* An exchanger has two streams and the drawing knows one. Seed the
         shell side — the hot service on the majority of these drawings —
         and say so, rather than splitting one temperature across both. */
      if (setFluid('sthe-fluid-shell-select', item.fluid)) carried.push('shell fluid ' + item.fluid);
      if (isFinite(item.temp) && setSI('sthe-tin-shell', item.temp, 1)) carried.push('shell inlet ' + item.temp + ' °C');
      if (isFinite(item.press) && setSI('sthe-press-shell', item.press, 3)) carried.push('shell pressure ' + item.press + ' bar g');
    } else if (t.module === 'tank') {
      if (setText('tk-tag', item.tag)) carried.push('tag ' + item.tag);
      if (setFluid('tk-fluid', item.fluid)) carried.push('fluid ' + item.fluid);
      if (isFinite(item.temp) && setSI('tk-tdes', item.temp, 1)) carried.push('design temperature ' + item.temp + ' °C');
    }
    LAST_TAB_MODULE[t.tab] = t.module;
    setTimeout(renderBar, 260);
    toast(carried.length
      ? (item.name || 'Equipment') + ' → ' + t.label + ': ' + carried.join(', ')
        + '. Everything else the drawing does not know is left for you to enter.'
      : 'Opened ' + t.label + '. The drawing carried nothing that fits this module — enter the duty here.');
    return true;
  }

  /* ═══ 9 · TOAST ════════════════════════════════════════════════════ */
  function toast(msg) {
    var t = $('aro-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'aro-toast';
      t.style.cssText = 'position:fixed;left:50%;bottom:46px;transform:translateX(-50%);z-index:100001;'
        + 'background:var(--bg-panel);border:1px solid var(--border-muted);border-left:3px solid #d96b16;'
        + 'color:var(--text-main);font-family:var(--font-mono);font-size:11px;padding:9px 15px;'
        + 'border-radius:4px;box-shadow:0 8px 26px rgba(0,0,0,0.28);max-width:min(560px,92vw);';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.style.display = 'none'; }, 4200);
    var sb = $('statusBarMsg');
    if (sb) sb.textContent = msg;
  }

  /* ═══ 10 · KEYBOARD ════════════════════════════════════════════════
     The shortcuts an engineer already has in their fingers. Ctrl+Z and
     Ctrl+Y are deliberately NOT intercepted while the caret is in a field —
     undoing a typo is what those keys mean there, and taking that away to
     undo a design step instead is worse than not having the shortcut. */
  function inField(e) {
    var t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }
  function clickIn(tab, sel) {
    var root = $(tab);
    if (!root) return false;
    var b = root.querySelector(sel);
    if (b && b.offsetParent !== null) { b.click(); return true; }
    return false;
  }
  function recalcActive() {
    var tab = activeTab();
    var sels = ['#lq-calc', '[id$="-calc-btn"]', 'button[type="submit"]', '.aln-apply'];
    for (var i = 0; i < sels.length; i++) if (clickIn(tab, sels[i])) return true;
    if (tab === 'pump-tab' && typeof window.runActualPumpCalculations === 'function') {
      window.runActualPumpCalculations();
      return true;
    }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    var ctrl = e.ctrlKey || e.metaKey;
    if (e.key === 'F5' && !ctrl) {
      e.preventDefault();
      toast(recalcActive() ? 'Recalculating…' : 'Nothing to recalculate on this tab.');
      return;
    }
    if (!ctrl) return;
    var k = (e.key || '').toLowerCase();
    if (k === 's') { e.preventDefault(); if (e.shiftKey) { openProject(); } else { doSave(false); } }
    else if (k === 'o') { e.preventDefault(); openProject(); }
    else if (k === 'p') { e.preventDefault(); openReport(); }
    else if (k === 'e') { e.preventDefault(); reportExcel(activeModule()); }
    /* Ctrl+Z and Ctrl+Y used to be skipped whenever the focus was inside an
       input — the idea being to leave the browser's own text undo alone. But
       a data sheet is nothing BUT inputs, so the engineer was in a field
       every time they reached for the shortcut, and it never once fired.
       That is the whole of "undo and redo are not working by ctrl+z /
       ctrl+y".

       The module's undo restores every field on the sheet, which subsumes
       anything the browser's per-box text undo would have done, so it now
       runs wherever the focus is. Ctrl+Shift+Z is accepted for redo too,
       which is what a lot of people reach for. */
    else if (k === 'z' && e.shiftKey) {
      if (clickIn(activeTab(), '[id$="-redo-btn"],[id$="-redo"]')) e.preventDefault();
    }
    else if (k === 'z' || k === 'y') {
      var tab = activeTab();
      if (clickIn(tab, k === 'z' ? '[id$="-undo-btn"],[id$="-undo"]' : '[id$="-redo-btn"],[id$="-redo"]')) {
        e.preventDefault();
      }
    }
  });

  /* ═══ 11 · PUBLIC API ══════════════════════════════════════════════ */
  function publish(id, payload) {
    if (!MODULES[id]) return;
    payload = payload || {};
    PUB[id] = {
      checks: normalise(payload.checks),
      values: payload.values || null,
      trace: payload.trace || null,
      /* A module can hand the report whole sections of its own — schedules and
         tables the generic field/check/trace shape has no room for. Each entry
         is {title, html}; the report renders them in order, numbered with the
         rest. Without this a nozzle schedule or a pressure-drop build-up lives
         only in the on-screen panel, and the report — the thing that is issued,
         printed and filed — has to be read alongside the tool to be useful. */
      sections: (payload.sections && payload.sections.length) ? payload.sections.slice() : null,
      at: Date.now()
    };
    CALCV[id] = (CALCV[id] || 0) + 1;
    STALE[id] = false;
    LAST_TAB_MODULE[MODULES[id].tab] = id;
    PROJECT.dirty = true;
    renderBar();
    if (provOn) paintProvenance();
  }
  /* Modules describe a check as {ok:true/false} or as {status:'warn'}; both
     spellings arrive here and leave in one shape. */
  function normalise(list) {
    if (!list || !list.length) return [];
    return list.map(function (c, i) {
      var st = c.status;
      if (!st) st = (c.ok === false) ? 'fail' : (c.ok === true ? 'pass' : 'info');
      if (st === 'error') st = 'fail';
      if (st === 'ok') st = 'pass';
      if (st === 'warning') st = 'warn';
      return {
        key: c.key || ('c' + i), label: c.label || c.msg || ('Check ' + (i + 1)),
        detail: c.detail || (c.label ? '' : (c.msg || '')), clause: c.clause || '', cite: c.cite || '',
        status: st
      };
    });
  }

  window.AROENG = {
    publish: publish,
    module: activeModule,
    /* the module's own result object, so the drawing and the 3D read the
       same numbers the panel did rather than a parallel copy */
    values: function (id) { var p = PUB[id || activeModule()]; return p ? p.values : null; },
    status: function (id) { var ck = checksFor(id || activeModule()); return { checks: ck, tally: tally(ck) }; },
    openStatus: openStatus, basis: openBasis, assumptions: openAssumptions,
    trace: openTrace, report: openReport, project: openProject,
    save: function () { return doSave(false); },
    sendToModule: sendToModule,
    canSize: function (cat) { return !!LINK_TARGET[cat]; },
    toast: toast,
    refresh: renderBar,
    version: ENGINE_VERSION,
    /* reusable "REPORT CONTENTS" toggle row for a module's own bespoke
       report (outside reportHtml()) — see the comment above their
       definitions for why this is a separate mechanism from the internal
       REPORT_TOGGLES used by openReport() itself. */
    toggleRow: genericToggleRow,
    wireToggles: wireGenericToggles
  };

  /* ═══ 12 · BOOT ════════════════════════════════════════════════════ */
  function boot() {
    injectCss();
    buildBar();
    /* Whatever project aro-project.js already has open (it owns the one
       store now) is picked up the moment renderBar first runs — see
       syncProjectFromStore(). aro-project.js boots after this file, so
       nothing is available to reopen here yet; there is nothing to lose by
       not trying, since the bar will show it as soon as it exists. */
    applyUnitLock();
    renderBar();
    /* the bar describes the tab you are on, so it repaints when you move */
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.nav-tab') : null;
      if (t) { dismissStaleDialogs(); setTimeout(renderBar, 260); }
    }, true);
    /* modules that only render verdicts get picked up on a delay after any
       button press inside a tab — cheap, and it keeps the bar honest without
       a mutation observer running over the whole document */
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('button')) setTimeout(function () {
        renderBar();
        if (provOn) paintProvenance();
      }, 900);
    }, true);
    var us = $('global-unit-system');
    if (us) us.addEventListener('change', function () { setTimeout(renderBar, 400); });
    if (provOn) setTimeout(paintProvenance, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
