"""Exercise the independent safe list and offline press copy without network access."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import unittest
from zipfile import ZipFile

import press

ROOT = Path(__file__).resolve().parent.parent
LANGS = 'zh-hant zh-hans en ja ko th es pt-br'.split()
TEXT = ['text/' + lang + '.txt' for lang in LANGS]
FILES = {
    'screens/battle-' + lang + '.webp':
    ('shot-battle' if lang == 'zh-hant' else 'global-battle-' + lang) + '.webp'
    for lang in LANGS
}
for name in ('ult', 'map', 'hero', 'campaigns', 'armory'):
    FILES[f'screens/shot-{name}.webp'] = f'shot-{name}.webp'
for name in ('keyart.webp', 'logo.webp', 'icon-256.png'):
    FILES[f'art/{name}'] = name


class PressPackage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.blob = (ROOT / 'press/tuicheng-sanguo.zip').read_bytes()

    def test_reproducible(self):
        self.assertEqual(self.blob, press.archive())
        self.assertLess(len(self.blob), 2_000_000)

    def test_exact_members(self):
        with ZipFile(BytesIO(self.blob)) as archive:
            self.assertIsNone(archive.testzip())
            self.assertEqual(archive.namelist(), sorted(TEXT + list(FILES)))
            self.assertFalse(archive.comment)
            for info in archive.infolist():
                self.assertEqual(info.external_attr >> 16, 0o100644)
                self.assertFalse(info.extra or info.comment)

    def test_studio_links(self):
        for lang in LANGS:
            with self.subTest(language=lang):
                html = (ROOT / 'press' / press.FOLDERS[lang] / 'index.html').read_text()
                self.assertEqual(html.count('id="studio"'), 1)
                self.assertIn('href="https://play.google.com/store/apps/dev?id=8747538530971753725" rel="author">嬌滴滴遊戲 (JIAODIDI GAMES)</a>', html)
                self.assertIn('<dt>'+press.COPY[lang]['studio']+'</dt>', html)

    def test_unchanged_art(self):
        with ZipFile(BytesIO(self.blob)) as archive:
            for dest, source in FILES.items():
                with self.subTest(file=dest):
                    src = (ROOT / 'assets' / source).read_bytes()
                    self.assertEqual(sha256(archive.read(dest)).digest(), sha256(src).digest())

    def test_copy_is_public_and_unattributed(self):
        with ZipFile(BytesIO(self.blob)) as archive:
            for file in TEXT:
                with self.subTest(file=file):
                    copy = archive.read(file).decode('utf-8')
                    for value in ('support@tuichengsanguo.com', 'https://tuichengsanguo.com/',
                                  'https://apps.apple.com/', '/app/id6820594185',
                                  'https://play.google.com/store/apps/details?id=com.studjo.sanguocats&hl=',
                                  '嬌滴滴遊戲 (JIAODIDI GAMES)',
                                  'https://play.google.com/store/apps/dev?id=8747538530971753725',
                                  'VOD_95JuIKM', 'd73HLjerSuQ', '36', '32',
                                  'IA' if file in ('text/es.txt', 'text/pt-br.txt') else 'AI'):
                        self.assertIn(value, copy)
                    for value in ('ct=', 'pt=', 'utm_', 'referrer=', '@gmail.com',
                                  'file://', '/Users/', 'localhost', '127.0.0.1'):
                        self.assertNotIn(value, copy)


if __name__ == '__main__':
    unittest.main()
