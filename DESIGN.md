---
name: Ramura Gassler · Portfolio (variant: live field)
description: The header runs a PDE solver; the page below shows the real ones.
colors:
  paper: "#f3f6f7"
  surface: "#ffffff"
  ink: "#0d1721"
  ink-secondary: "#48586a"
  accent: "#123f86"
  field-trough: "#d49a49"
  field-rest: "#e9f0f3"
  field-crest: "#0e3a7c"
  land: "#cfc7b4"
typography:
  display: { fontFamily: "Schibsted Grotesk", fontSize: "clamp(2.6rem, 6.4vw, 5.4rem)", fontWeight: 800, letterSpacing: "-0.035em" }
  body: { fontFamily: "Schibsted Grotesk", fontSize: "1.0625rem", lineHeight: 1.6 }
  readout: { fontFamily: "JetBrains Mono", use: "live numbers only" }
rounded: { none: "0px" }
---

# Live field

The interactive variant. The header is a canvas running a 2D wave equation
(leapfrog in time, 5-point Laplacian) in `assets/js/field.js`, plain
JavaScript, no library.

- **On arrival** a walled reservoir on the right is full; after a moment its
  dam breaches and the wave runs out, bends round three islands and leaves
  through a sponge layer at the edges. Light rain keeps the water moving.
- **Visitors** tap or drag to drop stones (zero-mass splashes), and a mouse
  leaves a light wake. *Break the dam* refills and breaches again; *Pause*
  stops the loop. The loop also stops off screen and in background tabs.
- **Reduced motion:** nothing moves until the visitor presses Run, taps the
  water or breaks the dam.
- **Colour map:** trough = sand, rest = paper, crest = deep water; the deep
  water blue is the page's only accent. Islands and walls are drawn as
  vectors on top of the smoothly scaled grid.
- **Readout:** time, grid size and max |u|, the one place the mono face is used.
- **Below the field:** the introduction beside the real Cleuson simulation,
  then highlights, background, tools and the work list in one grotesk.
- **Phone:** the field on top (52svh), the name plate overlapping its lower
  edge, the controls beneath.
