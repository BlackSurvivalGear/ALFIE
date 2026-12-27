import struct
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.assets = set(), [], []
        self.duplicate_ids = []
        self.elements = {}
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            if attrs["id"] in self.ids:
                self.duplicate_ids.append(attrs["id"])
            self.ids.add(attrs["id"])
            self.elements[attrs["id"]] = (tag, attrs)
        if tag == "a":
            self.links.append(attrs.get("href", ""))
        if tag == "img":
            self.assets.append(attrs["src"])
            assert attrs.get("alt"), "Images need alt text"
        if tag == "script" and "src" in attrs:
            self.assets.append(attrs["src"])
        if tag == "link":
            self.assets.append(attrs["href"])

class SiteTests(unittest.TestCase):
    def test_links_and_assets(self):
        page = Page()
        page.feed((ROOT / "index.html").read_text())
        self.assertFalse(page.duplicate_ids)
        self.assertIn("#home", page.links)
        for link in page.links:
            self.assertTrue(link.startswith("#"))
            self.assertIn(link[1:], page.ids)
        for asset in page.assets:
            self.assertTrue((ROOT / asset).is_file(), asset)
    def test_novelty_gate_is_hidden_until_entry(self):
        page = Page()
        page.feed((ROOT / "index.html").read_text())
        self.assertIn("hidden", page.elements["discover"][1])
        self.assertIn("hidden", page.elements["password-gate"][1])
        self.assertEqual(page.elements["world-password"][1]["type"], "password")
        self.assertEqual(page.elements["open-gate"][0], "button")
        self.assertIn("./gate.js", page.assets)
        self.assertNotIn("#discover", page.links)
    def test_number_lab_is_inside_the_locked_activity_centre(self):
        html = (ROOT / "index.html").read_text()
        page = Page()
        page.feed(html)
        self.assertIn("hidden", page.elements["number-lab"][1])
        self.assertEqual(page.elements["open-number-lab"][0], "button")
        self.assertIn("./number-lab.js", page.assets)
        self.assertLess(html.index('id="discover"'), html.index('id="number-lab"'))
        self.assertIn('id="lab-grid-body"', html)
    def test_creative_studio_is_hidden_inside_activity_centre(self):
        html = (ROOT / "index.html").read_text()
        page = Page()
        page.feed(html)
        self.assertIn("hidden", page.elements["creative-studio"][1])
        self.assertEqual(page.elements["open-creative-studio"][0], "button")
        self.assertEqual(page.elements["studio-canvas"][0], "canvas")
        self.assertEqual(page.elements["studio-canvas"][1]["width"], "768")
        self.assertIn("./creative-studio.js", page.assets)
        self.assertLess(html.index('id="discover"'), html.index('id="creative-studio"'))
    def test_world_builder_is_inside_locked_activity_centre(self):
        html = (ROOT / "index.html").read_text()
        page = Page()
        page.feed(html)
        self.assertIn("hidden", page.elements["world-builder"][1])
        self.assertEqual(page.elements["open-world-builder"][0], "button")
        self.assertIn("./world-builder.js", page.assets)
        self.assertLess(html.index('id="discover"'), html.index('id="world-builder"'))
    def test_writers_workshop_is_inside_locked_activity_centre(self):
        html = (ROOT / "index.html").read_text()
        page = Page()
        page.feed(html)
        self.assertIn("hidden", page.elements["writers-workshop"][1])
        self.assertEqual(page.elements["open-writers-workshop"][0], "button")
        self.assertEqual(page.elements["writer-body"][0], "textarea")
        self.assertIn("./writers-workshop.js", page.assets)
        self.assertLess(html.index('id="discover"'), html.index('id="writers-workshop"'))
    def test_logo_and_reduced_motion(self):
        data = (ROOT / "LOGO.png").read_bytes()
        self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", data[16:24]), (1024, 1024))
        self.assertIn("prefers-reduced-motion:reduce", (ROOT / "styles.css").read_text())

if __name__ == "__main__":
    unittest.main()
