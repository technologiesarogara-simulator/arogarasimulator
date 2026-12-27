/* ══════════════════════════════════════════════════════════════════════
   AROGARA — Vendor Pump Curve engine
   window.AROPUMPVENDOR

   Phase 12 of the Pump Hydraulics Advanced Upgrade. Pure calculation
   module — no DOM access — same "one IIFE, one namespace" pattern as
   the other pump engines, loadable and unit-testable in Node with
   nothing but `global.window = global`.

   PURPOSE
   Lets the engineer enter a handful of literal Q-H points off an
   actual vendor curve and treats them as VENDOR DATA — connected by
   straight lines only, never smoothed or fitted to a polynomial, so
   nothing here invents a shape the vendor didn't publish. The result
   exposes exactly the {head(Q), Qbep} interface
   AROPUMPCURVE.operatingPoint() already expects, so the existing
   intersection-finding code runs unmodified against a vendor curve
   instead of the predicted one — no duplicated root-finding logic.

   WHAT THIS IS NOT
   - Not a curve fit. Between entered points the curve is a straight
     line; outside the entered range the result is unavailable (NaN).
   - Not a substitute for the vendor's own certified data sheet — this
     is what the engineer chooses to type in from it.

   API
     AROPUMPVENDOR.interpolate(points, Q)
     AROPUMPVENDOR.buildVendorCurve(rawPoints, bepQ)
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* points must already be sorted ascending by q, with >= 1 entry. */
  function interpolate(points, Q) {
    if (!Array.isArray(points) || !points.length || !Number.isFinite(Q) || Q < points[0].q || Q > points[points.length-1].q) return NaN;
    if (points.length === 1 || Q === points[0].q) return points[0].h;
    if (Q === points[points.length - 1].q) return points[points.length - 1].h;
    for (var i = 1; i < points.length; i++) {
      if (Q <= points[i].q) {
        var a = points[i - 1], b = points[i];
        var frac = (b.q === a.q) ? 0 : (Q - a.q) / (b.q - a.q);
        return a.h + frac * (b.h - a.h);
      }
    }
    return points[points.length - 1].h;
  }

  /* ── buildVendorCurve: literal points -> an AROPUMPCURVE-shaped object
     rawPoints = [{q,h}, ...] (unsorted; any invalid row rejects the set);
     bepQ = the vendor's BEP flow.
     Qbep is unknown until entered: head points alone do not identify BEP. */
  function buildVendorCurve(rawPoints, bepQ) {
    var pts = Array.isArray(rawPoints) ? rawPoints.slice() : [];
    if (pts.some(function(p) { return !p || !Number.isFinite(p.q) || !Number.isFinite(p.h) || p.q < 0 || p.h < 0; })) {
      return {valid:false, reason:'Every vendor row must contain a finite non-negative flow and head.'};
    }
    pts.sort(function (a, b) { return a.q - b.q; });

    if (pts.length < 2) {
      return { valid: false, reason: 'Enter at least two vendor flow/head points to draw a vendor curve.' };
    }
    if (pts.some(function(p,i){ return i > 0 && p.q <= pts[i-1].q; })) return {valid:false, reason:'Vendor flow values must be unique.'};

    var Qbep = (isFinite(bepQ) && bepQ > 0) ? bepQ : NaN;
    var Qmin = pts[0].q, Qmax = pts[pts.length - 1].q;

    return {
      valid: true, points: pts, Qbep: Qbep, Qmin: Qmin, Qmax: Qmax,
      head: function (Q) { return Q < Qmin || Q > Qmax ? NaN : interpolate(pts, Q); },
      // Vendor points here are flow/head only — AROPUMPCURVE.operatingPoint()
      // also reads .eff()/.npshr() to build its return object, so both are
      // exposed as NaN (never entered) rather than omitted, which would
      // throw inside that shared function instead of just reading empty.
      eff: function () { return NaN; },
      npshr: function () { return NaN; },
      atOrPastRange: function (Q) { return Q < Qmin || Q > Qmax; },
    };
  }

  // Entered vendor performance data: flow (m³/h), efficiency (%), NPSHr (m).
  // Both quantities are interpolated only inside the supplied flow range.
  function buildPerformanceCurve(rawPoints) {
    var pts = (rawPoints || []).slice();
    if (pts.length < 2 || pts.some(function (p) {
      return !p || !Number.isFinite(p.q) || !Number.isFinite(p.eff) || !Number.isFinite(p.npshr)
        || p.q < 0 || p.eff < 0 || p.eff > 100 || p.npshr < 0;
    })) return { valid: false, reason: 'Enter at least two flow, efficiency (%), NPSHr (m) rows; efficiency must be 0–100, and flow and NPSHr non-negative.' };
    pts.sort(function (a,b) { return a.q-b.q; });
    if (pts.some(function (p,i) { return i > 0 && p.q <= pts[i-1].q; })) return { valid:false, reason:'Vendor performance flow values must be unique.' };
    function at(q, key) {
      if (!Number.isFinite(q) || q < pts[0].q || q > pts[pts.length-1].q) return NaN;
      for (var i=1;i<pts.length;i++) if (q <= pts[i].q) {
        var a=pts[i-1], b=pts[i];
        return a[key]+(b[key]-a[key])*(q-a.q)/(b.q-a.q);
      }
      return NaN;
    }
    return {valid:true, points:pts, min:pts[0].q, max:pts[pts.length-1].q,
      efficiency:function(q){return at(q,'eff');}, npshr:function(q){return at(q,'npshr');}};
  }

  // Exact intersections between each entered straight Q-H segment and the
  // application's Hstatic + k Q² screening system curve. No vendor data is
  // extrapolated. Stability is the local pump-minus-system slope criterion;
  // an operating transient analysis and manufacturer review remain necessary.
  function findIntersections(vendor, system) {
    if (!vendor || !vendor.valid || !system || !Number.isFinite(system.Hstatic) || !Number.isFinite(system.k))
      return {valid:false, reason:'Valid vendor and system curves are required.', intersections:[]};
    var roots=[], indeterminate=false, pts=vendor.points;
    function add(q, lo, hi, slope) {
      // Merge only differences at floating-point resolution; a fixed fraction
      // of the full flow range can collapse distinct physical crossings.
      var tol=64*Number.EPSILON*Math.max(1,Math.abs(lo),Math.abs(hi));
      if (!Number.isFinite(q) || q<lo-tol || q>hi+tol) return;
      q=Math.max(lo,Math.min(hi,q));
      if(roots.some(function(r){return Math.abs(r.Q-q)<=tol;}))return;
      var derivative=slope-2*system.k*q;
      roots.push({Q:q,H:vendor.head(q),stability:Math.abs(derivative)<1e-9?'indeterminate':(derivative<0?'stable':'unstable')});
    }
    for(var i=1;i<pts.length;i++){
      var p=pts[i-1], n=pts[i], slope=(n.h-p.h)/(n.q-p.q);
      var a=-system.k,b=slope,c=p.h-slope*p.q-system.Hstatic;
      if(a===0){
        if(b===0){if(Math.abs(c)<1e-10)indeterminate=true;}
        else add(-c/b,p.q,n.q,slope);
      }else{
        var disc=b*b-4*a*c;
        if(disc>=0){
          // Avoid catastrophic cancellation for the root near zero.
          var s=Math.sqrt(disc), q=-0.5*(b+(b>=0?s:-s));
          if(q===0)add(-b/(2*a),p.q,n.q,slope);
          else {add(q/a,p.q,n.q,slope);add(c/q,p.q,n.q,slope);}
        }
      }
    }
    roots.sort(function(a,b){return a.Q-b.Q;});
    roots.forEach(function(r,index){
      var span=pts[pts.length-1].q-pts[0].q, step=Math.max(span*1e-6,1e-9);
      // Never sample beyond an adjacent crossing: doing so can make two
      // nearby stable/unstable crossings both appear indeterminate.
      if(index>0)step=Math.min(step,(r.Q-roots[index-1].Q)/4);
      if(index+1<roots.length)step=Math.min(step,(roots[index+1].Q-r.Q)/4);
      if(step<=Number.EPSILON*Math.max(1,Math.abs(r.Q))*4){r.stability='indeterminate';return;}
      if(r.Q-step<pts[0].q || r.Q+step>pts[pts.length-1].q){r.stability='indeterminate';return;}
      var left=vendor.head(r.Q-step)-system.head(r.Q-step);
      var right=vendor.head(r.Q+step)-system.head(r.Q+step);
      r.stability=left>0 && right<0?'stable':(left<0 && right>0?'unstable':'indeterminate');
    });
    return {valid:!indeterminate,reason:indeterminate?'A vendor segment coincides with the system curve; intersection is not unique.':'',intersections:roots};
  }

  window.AROPUMPVENDOR = {
    interpolate: interpolate,
    buildVendorCurve: buildVendorCurve,
    buildPerformanceCurve: buildPerformanceCurve,
    findIntersections: findIntersections,
  };
})();
