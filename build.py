#!/usr/bin/env python3
"""Build the portfolio website into _site/.

    python3 build.py          # build
    python3 build.py --serve  # build and preview at http://localhost:8000

Content lives in:
    site.toml        name, intro, background, highlight animations
    projects/*.md    one file per project: TOML header between +++ lines,
                     then the text (Markdown) shown when the project is opened
    assets/          images, videos, PDFs (filled by tools/sync_media.py)

Only the Python standard library is used (Python >= 3.11 for tomllib).
"""
import html
import re
import shutil
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_site"


# --------------------------------------------------------------------------
# Minimal Markdown: headings, paragraphs, lists, **bold**, *italic*, `code`,
# [links](url). Enough for project texts; raw HTML lines are passed through.
# --------------------------------------------------------------------------
def inline(text):
    text = html.escape(text, quote=False)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(
        r"\[([^\]]+)\]\(([^)\s]+)\)",
        lambda m: f'<a href="{m.group(2)}"{ext_attr(m.group(2))}>{m.group(1)}</a>',
        text,
    )
    return text


def ext_attr(url):
    return ' target="_blank" rel="noopener"' if url.startswith("http") else ""


def markdown(src):
    out, para, items, list_tag = [], [], [], None

    def flush():
        nonlocal para, items, list_tag
        if para:
            out.append(f"<p>{inline(' '.join(para))}</p>")
            para = []
        if items:
            lis = "".join(f"<li>{inline(i)}</li>" for i in items)
            out.append(f"<{list_tag}>{lis}</{list_tag}>")
            items, list_tag = [], None

    for raw in src.strip().splitlines():
        line = raw.strip()
        if not line:
            flush()
        elif m := re.match(r"(#{2,4})\s+(.*)", line):
            flush()
            level = len(m.group(1)) + 1  # ## -> h3 (h2 is the section title)
            out.append(f"<h{level}>{inline(m.group(2))}</h{level}>")
        elif m := re.match(r"[-*]\s+(.*)", line):
            if para or list_tag == "ol":
                flush()
            list_tag = "ul"
            items.append(m.group(1))
        elif m := re.match(r"\d+\.\s+(.*)", line):
            if para or list_tag == "ul":
                flush()
            list_tag = "ol"
            items.append(m.group(1))
        elif line.startswith("<"):
            flush()
            out.append(line)
        elif items and raw.startswith((" ", "\t")):
            items[-1] += " " + line  # continuation of a list item
        else:
            if items:
                flush()
            para.append(line)
    flush()
    return "\n".join(out)


# --------------------------------------------------------------------------
# Content loading
# --------------------------------------------------------------------------
def load_projects(include_drafts=False):
    projects = []
    for path in sorted((ROOT / "projects").glob("*.md")):
        text = path.read_text(encoding="utf-8")
        m = re.match(r"\+\+\+\n(.*?)\n\+\+\+\n(.*)", text, re.S)
        if not m:
            sys.exit(f"{path.name}: missing +++ TOML header +++")
        meta = tomllib.loads(m.group(1))
        meta["body"] = m.group(2)
        meta.setdefault("id", path.stem.split("-", 1)[-1])
        if meta.get("draft") and not include_drafts:
            print(f"  (draft, not published) {path.name}")
            continue
        projects.append(meta)
    return sorted(projects, key=lambda p: p.get("order", 100))


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


# --------------------------------------------------------------------------
# Rendering
# --------------------------------------------------------------------------
def media_html(m, cls="", label=""):
    src = m["src"]
    lab = f'<span class="fig-label">{label}</span> ' if label else ""
    cap = f"<figcaption>{lab}{inline(m['caption'])}</figcaption>" if m.get("caption") else ""
    alt = html.escape(m.get("alt", m.get("caption", "")), quote=True)
    if src.endswith(".mp4"):
        poster = m.get("poster", src[:-4] + ".jpg")
        el = (f'<video class="auto" src="{src}" poster="{poster}" muted loop playsinline '
              f'preload="none" aria-label="{alt}"></video>')
    else:
        el = f'<img src="{src}" alt="{alt}" loading="lazy">'
    return f'<figure class="{cls}"><div class="frame">{el}</div>{cap}</figure>'


def project_html(p, num=""):
    pid = p["id"]
    tags = "".join(f'<li data-tag="{slug(t)}">{html.escape(t)}</li>' for t in p.get("tags", []))
    tag_slugs = " ".join(slug(t) for t in p.get("tags", []))
    media = p.get("media", [])
    media_block = ""
    if media:
        cls = "media-grid one" if len(media) == 1 else "media-grid"
        media_block = f'<div class="{cls}">' + "".join(
            media_html(m, label=f"({chr(97 + k)})" if len(media) > 1 else "") for k, m in enumerate(media)) + "</div>"
    links = "".join(
        f'<li><a class="btn" href="{l["url"]}"{ext_attr(l["url"])}>{html.escape(l["label"])}'
        f'<span aria-hidden="true">{" ↗" if l["url"].startswith("http") else " ↓"}</span></a></li>'
        for l in p.get("links", [])
    )
    note = f'<p class="note">{inline(p["note"])}</p>' if p.get("note") else ""
    featured = p.get("featured", False)
    thumb = ""
    if featured:
        img = f'<img src="{p["thumb"]}" alt="" loading="lazy">' if p.get("thumb") else ""
        thumb = f'<span class="p-thumb">{img}<span class="p-star">Start here</span></span>'
    return f"""
<details class="project{' featured' if featured else ''}" id="{pid}" data-tags="{tag_slugs}">
  <summary>
    <span class="p-num">{num}</span>{thumb}<span class="p-head">
      <span class="p-title">{inline(p['title'])}</span>
      <span class="p-sub">{inline(p.get('summary', ''))}</span>
    </span>
    <span class="p-meta">
      <span class="p-type">{html.escape(p.get('type', ''))}<span class="p-year">{html.escape(str(p.get('year', '')))}</span></span>
      <ul class="tags">{tags}</ul>
    </span>
    <span class="chev" aria-hidden="true"></span>
  </summary>
  <div class="p-body">
    {media_block}
    <div class="prose">{markdown(p['body'])}</div>
    {note}
    {f'<div class="links"><h4>Code and reports</h4><ol class="refs">{links}</ol></div>' if links else ''}
  </div>
</details>"""


def page(site, projects):
    # filter chips: tags that occur in at least two projects
    counts = {}
    for p in projects:
        for t in p.get("tags", []):
            counts[t] = counts.get(t, 0) + 1
    chips = [t for t, c in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])) if c >= 2]
    chip_html = '<button class="chip on" data-filter="*">All</button>' + "".join(
        f'<button class="chip" data-filter="{slug(t)}">{html.escape(t)}</button>' for t in chips
    )

    bg = "".join(
        f'<tr><td class="when">{html.escape(b["when"])}</td>'
        f'<td class="what">{inline(b["what"])}</td>'
        f'<td class="detail">{inline(b.get("detail", ""))}</td></tr>'
        for b in site.get("background", [])
    )
    skills = "; ".join(html.escape(s) for s in site.get("skills", []))

    contact = []
    if site.get("email"):
        contact.append(f'<a href="mailto:{site["email"]}">{html.escape(site["email"])}</a>')
    for key, label in (("github", "GitHub"), ("linkedin", "LinkedIn")):
        if site.get(key):
            contact.append(f'<a href="{site[key]}" target="_blank" rel="noopener">{label} ↗</a>')
    if site.get("cv"):
        contact.append(f'<a href="{site["cv"]}">CV (PDF) ↓</a>')

    hero = site["hero"]
    hero_html = media_html(hero, "hero-media", "Figure 1.")
    if hero.get("project"):
        hero_html = hero_html.replace(
            "</figcaption>",
            f' <a class="jump" href="#{hero["project"]}">See project<span aria-hidden="true"> →</span></a></figcaption>', 1)

    tiles = "".join(
        f'<a class="tile{" featured" if h.get("featured") else ""}" href="#{h["project"]}">{media_html(h, label=f"({chr(97 + k)})")}</a>'
        for k, h in enumerate(site.get("highlights", []))
    )

    project_list = "\n".join(project_html(p, f"3.{k}") for k, p in enumerate(projects, 1))
    name = html.escape(site["name"])
    return TEMPLATE.format(
        name=name,
        description=html.escape(site.get("description", ""), quote=True),
        role=inline(site.get("role", "")),
        headline=inline(site.get("headline", "")),
        intro=markdown(site.get("intro", "")),
        background=bg,
        skills=skills,
        contact=" <span aria-hidden='true'>·</span> ".join(contact),
        hero=hero_html,
        tiles=tiles,
        chips=chip_html,
        projects=project_list,
        footer=inline(site.get("footer", "")),
    )


TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{name} · Portfolio</title>
<meta name="description" content="{description}">
<meta property="og:title" content="{name} · Portfolio">
<meta property="og:description" content="{description}">
<meta property="og:image" content="assets/media/cleuson_2d_5m.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=STIX+Two+Text:ital,wght@0,400..700;1,400..700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<article class="paper">
<header class="front">
  <p class="title">{headline}</p>
  <h1>{name}<sup>1</sup></h1>
  <p class="affil"><sup>1</sup>{role}</p>
  <p class="corr"><span class="runin">Contact.</span> {contact}</p>
</header>

<section class="abstract" aria-label="Introduction">
  <h2 class="runin">Abstract</h2>
  <div class="prose">{intro}</div>
</section>

<div class="fig-wide">{hero}</div>

<section class="sec" aria-labelledby="h-highlights">
  <h2 id="h-highlights"><span class="num">1</span>Highlights</h2>
  <figure class="panels">
    <div class="tiles">{tiles}</div>
    <figcaption><span class="fig-label">Figure 2.</span> Results from the projects in Section 3. Each panel opens its project.</figcaption>
  </figure>
</section>

<section class="sec" aria-labelledby="h-background">
  <h2 id="h-background"><span class="num">2</span>Background</h2>
  <div class="table-wrap">
    <table class="booktabs">
      <caption><span class="fig-label">Table 1.</span> Education and positions.</caption>
      <thead><tr><th scope="col">Period</th><th scope="col">Position</th><th scope="col">Details</th></tr></thead>
      <tbody>{background}</tbody>
    </table>
  </div>
  <p class="keywords"><span class="runin">Tools.</span> {skills}</p>
</section>

<main class="sec" id="work">
  <h2><span class="num">3</span>Selected work</h2>
  <p class="hint">Click a title to read the abstract or summary. Not sure where to begin? Try the two marked “Start here”.</p>
  <div class="filters" role="group" aria-label="Filter by topic"><span class="filters-label" aria-hidden="true">Show</span>{chips}</div>
  <div class="projects">
{projects}
  </div>
</main>

<footer class="foot"><p>{footer}</p></footer>
</article>
<script src="assets/js/site.js"></script>
</body>
</html>
"""


def build():
    site = tomllib.loads((ROOT / "site.toml").read_text(encoding="utf-8"))
    projects = load_projects(include_drafts="--drafts" in sys.argv)
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT / "assets", OUT / "assets",
                    ignore=shutil.ignore_patterns("_*"))
    (OUT / "index.html").write_text(page(site, projects), encoding="utf-8")
    (OUT / ".nojekyll").touch()
    # warn about media referenced but missing
    for ref in re.findall(r'(?:src|poster|href)="(assets/[^"]+)"', (OUT / "index.html").read_text()):
        if not (OUT / ref).exists():
            print(f"  WARNING: missing file {ref}")
    print(f"Built {len(projects)} projects -> {OUT / 'index.html'}")


if __name__ == "__main__":
    build()
    if "--serve" in sys.argv:
        import functools
        import http.server
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(OUT))
        print("Preview: http://localhost:8000  (Ctrl+C to stop)")
        http.server.ThreadingHTTPServer(("127.0.0.1", 8000), handler).serve_forever()
