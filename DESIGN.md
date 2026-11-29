---
name: Ramura Gassler · Portfolio (variant: map sheet)
description: The page is one national map sheet; the work is the terrain.
colors:
  desk: "#e7eae5"
  paper: "#ffffff"
  ink: "#171817"
  ink-secondary: "#4b4e4a"
  water: "#0f6fae"
  water-ink: "#0b5c92"
  lake: "#cfe8f6"
  contour: "#b07c3e"
  forest: "#e4efd9"
  trail: "#c8202f"
typography:
  all:
    fontFamily: "Signika, Frutiger, Segoe UI, sans-serif"
  name: { fontSize: "clamp(2.3rem, 5.2vw, 4.25rem)", fontWeight: 700, lineHeight: 0.95 }
  headline: { fontSize: "clamp(1.5rem, 2.6vw, 2.15rem)", fontWeight: 500 }
  body: { fontSize: "1.0625rem", fontWeight: 400, lineHeight: 1.6 }
rounded: { none: "0px" }
---

# Map sheet

The site as a Swiss national map sheet (the 1:25 000 Landeskarte tradition),
because the lead project is a dam break computed on swisstopo terrain.

- **Sheet:** white paper on a grey-green desk. The top margin carries the sheet
  title (the name) and the contacts; the bottom margin the credits.
- **Neatline:** a frame with alternating ink/paper bands, one segment per
  kilometre, labelled with Swiss LV95 kilometre values starting at the
  Cleuson model domain (2589 E, 1112 N). A note in the bottom margin says so.
- **Map field:** contour lines (synthetic, `assets/img/contours.svg`) behind
  the introduction only; the dam-break map in a lake-blue mat.
- **Colour roles:** ink for text and frames, water blue for links, active
  state and anything you can open, lake fill as a mat, forest tint behind the
  tools, trail red for the background route. Contour brown is only ever line.
- **Legend:** the topic filters are legend entries with a square symbol that
  fills blue when active.
- **Background:** a marked trail (dashed red line, ringed stations).
- **Dark mode:** the same sheet at night: deep blue-black paper, light ink,
  brighter water blue, contours fainter.
