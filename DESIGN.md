---
name: Ramura Gassler · Portfolio (variant: yearbook station sheet)
description: A station sheet from a hydrological yearbook, with Ramura as the station.
colors:
  paper: "#fbfcfb"
  ink: "#111a1c"
  ink-secondary: "#4a5759"
  petrol: "#0d4f5a"
  petrol-ink: "#0b5260"
  tint: "#e6f0f0"
  bar: "#187886"
  rule: "#cfd8d8"
typography:
  text: { fontFamily: "Fira Sans", fontSize: "1.0625rem", lineHeight: 1.6 }
  name: { fontFamily: "Fira Sans", fontSize: "clamp(2.6rem, 6vw, 4.8rem)", fontWeight: 500 }
  table: { fontFamily: "Fira Sans Condensed", use: "labels, tables, captions, years" }
rounded: { none: "0px" }
---

# Yearbook station sheet

Modelled on the station sheets of a federal hydrological yearbook: sober,
tabular, one committed colour.

- **Header band:** solid petrol, the name large in white, the metadata
  (studies, contact) as a ruled two-column table on the right.
- **Blocks:** each section opens with a 3px petrol rule and a condensed
  heading, like a yearbook table title.
- **Background:** a record-period chart built by `build.py`
  (`record_chart`) from the `when` fields in `site.toml`: one bar per entry
  on a year axis, ongoing entries fade out at the open end. The text stays a
  plain list for screen readers.
- **Tools:** a ruled four-column table.
- **Work:** a ledger table (Year · Project · Type · Topics) with a tinted
  column header; a row opens in place. Years in petrol, condensed.
- **Filters:** a joined segmented bar; the active segment is filled petrol.
- **Numbers:** tabular figures everywhere.
- **Dark mode:** a darker petrol band, light ink on near-black, a brighter bar.
