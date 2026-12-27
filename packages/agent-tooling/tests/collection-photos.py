# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10"]
# ///
"""Exercise the actual CLI with synthetic photos. No personal files or network required."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

HELPER = Path(__file__).resolve().parents[1] / "skills/custom/resources/prepare-photos.py"


class CollectionPhotos(unittest.TestCase):
    def test_gallery_and_artwork(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            photo = root / "photo.jpg"
            art = root / "art.png"
            tags = Image.Exif()
            tags[274] = 6
            tags[315] = "private"
            Image.new("RGB", (2400, 1200)).save(photo, exif=tags)
            Image.new("RGBA", (90, 60)).save(art)
            original = photo.read_bytes()
            for kind, option, folder in [("console", "logo", "gallery"), ("game", "cover", "media")]:
                entry = root / kind
                cmd = [sys.executable, HELPER, "--kind", kind, "--entry", entry, "--" + option, art, photo]
                self.assertNotEqual(subprocess.run([*cmd, root / "missing.jpg"], capture_output=True).returncode, 0)
                self.assertFalse((entry / "media").exists())
                subprocess.run(cmd, check=True, capture_output=True)
                with Image.open(entry / "media" / folder / "1.jpeg") as result:
                    self.assertEqual(result.size, (1024, 2048))
                    self.assertFalse(result.getexif())
                with Image.open(entry / "media" / (option + ".jpg")) as result:
                    self.assertEqual(result.size, (90, 60))
                    self.assertEqual(result.format, "JPEG")
                self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
                self.assertEqual(original, photo.read_bytes())


if __name__ == "__main__":
    unittest.main()
