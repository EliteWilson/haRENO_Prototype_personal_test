"""Collect local assets referenced by the generated HTML, CSS and JavaScript."""
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit


class AssetAttributes(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if value and name in {"src", "href", "poster", "xlink:href"}:
                self.urls.append(value)
            elif value and name == "srcset":
                self.urls.extend(part.strip().split()[0] for part in value.split(",") if part.strip())


def referenced_assets(root, documents):
    """Return verified paths relative to root, following referenced text assets too.

    documents maps output-relative filenames to their generated source text.
    Explicit assets/... strings include runtime JS images and preload links.
    """
    root = Path(root).resolve()
    asset_root = root / "assets"
    pending = list(documents.items())
    used = set()
    while pending:
        filename, text = pending.pop()
        urls = re.findall(r'''assets/[^\s"'<>`)]+''', text)
        if Path(filename).suffix == ".css":
            urls += [value.strip() for _, value in re.findall(r'''url\(\s*(["']?)(.*?)\1\s*\)''', text, re.S)]
            urls += re.findall(r'''@import\s+["']([^"']+)["']''', text)
        if Path(filename).suffix in {".html", ".svg"}:
            parser = AssetAttributes()
            parser.feed(text)
            urls += parser.urls
        for url in urls:
            parsed = urlsplit(unescape(url))
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            path = unquote(parsed.path)
            target = (root / path if path.startswith("assets/") else root / Path(filename).parent / path).resolve()
            if not target.is_relative_to(asset_root):
                continue
            if not target.is_file():
                raise FileNotFoundError(f"Missing asset referenced by {filename}: {url}")
            relative = target.relative_to(root).as_posix()
            if relative in used:
                continue
            used.add(relative)
            if target.suffix.lower() in {".woff", ".woff2", ".ttf", ".otf"}:
                for license_file in target.parent.glob("OFL*.txt"):
                    used.add(license_file.relative_to(root).as_posix())
            if target.suffix.lower() in {".css", ".js", ".svg", ".html", ".json"}:
                pending.append((relative, target.read_text(encoding="utf-8")))
    return used
