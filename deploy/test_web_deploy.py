# 作者：DBAA-LCT｜Web 发布回归测试
import importlib.util
import io
import os
import sys
import tarfile
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import patch

if sys.platform == 'win32':
    # Deployment runs on Linux; pure validation tests also run locally.
    sys.modules.setdefault('fcntl', types.ModuleType('fcntl'))
spec = importlib.util.spec_from_file_location('web_deploy', Path(__file__).with_name('web-deploy.py'))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)

FILES = {
    'index.html': b'<script type="module" src="/assets/main-abc.js"></script><link rel="stylesheet" href="/assets/main-abc.css">',
    'miniprogram.html': b'<h1>miniprogram</h1>',
    'miniprogram.jpg': b'jpg',
    'LICENSE.txt': b'AGPL',
    'liquid-glass-license.txt': b'MIT',
    'source.txt': b'https://github.com/DBAA-LCT/lianleme-web',
    'assets/main-abc.js': b'console.log(1)',
    'assets/main-abc.css': b'body{}',
}


def package(files=None, raw=None, symlink=False):
    entries = FILES if files is None else files
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode='w:gz') as archive:
        if raw is not None:
            archive.addfile(raw)
        else:
            for name, content in entries.items():
                item = tarfile.TarInfo(name)
                item.size = len(content)
                if symlink:
                    item.type = tarfile.SYMTYPE
                    item.linkname = '/etc/passwd'
                    archive.addfile(item)
                else:
                    archive.addfile(item, io.BytesIO(content))
    return output.getvalue()


def tar_directory_package(directories):
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode='w:gz') as archive:
        for name in directories:
            item = tarfile.TarInfo(name)
            item.type = tarfile.DIRTYPE
            item.mode = 0o755
            archive.addfile(item)
        for name, content in FILES.items():
            item = tarfile.TarInfo(name)
            item.size = len(content)
            archive.addfile(item, io.BytesIO(content))
    return output.getvalue()


class UnpackTest(unittest.TestCase):
    def test_accepts_complete_release(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            deploy.unpack(package(), root)
            deploy.validate_release(root)
            self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}, set(FILES))
            self.assertEqual((root / 'assets/main-abc.js').read_bytes(), b'console.log(1)')

    def test_accepts_assets_directory_entry_from_gnu_tar(self):
        archive = tar_directory_package(['assets/'])
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            deploy.unpack(archive, root)
            deploy.validate_release(root)
            self.assertTrue((root / 'assets/main-abc.js').is_file())

    def test_rejects_unexpected_directory_entries(self):
        for entry in ['other/', 'assets/nested/', './assets/']:
            with self.subTest(entry=entry), tempfile.TemporaryDirectory() as directory, \
                    self.assertRaises(ValueError):
                deploy.unpack(tar_directory_package([entry]), Path(directory))

    def test_rejects_unexpected_missing_or_empty_files(self):
        cases = []
        cases.append({**FILES, 'meadow.html': b'preview'})
        cases.append({**FILES, '../escape': b'x'})
        cases.append({**FILES, 'index.html': b'<script src="/assets/missing.js"></script>'})
        cases.append({k: v for k, v in FILES.items() if k != 'source.txt'})
        cases.append({**FILES, 'source.txt': b''})
        for files in cases:
            with self.subTest(keys=sorted(files)), tempfile.TemporaryDirectory() as directory, \
                    self.assertRaises(ValueError):
                root = Path(directory)
                deploy.unpack(package(files), root)
                deploy.validate_release(root)

    def test_rejects_symlinks_duplicates_and_oversize(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(ValueError):
                deploy.unpack(package(symlink=True), Path(directory))
            duplicate = io.BytesIO()
            with tarfile.open(fileobj=duplicate, mode='w:gz') as archive:
                for name, content in list(FILES.items()) + [('source.txt', b'again')]:
                    item = tarfile.TarInfo(name)
                    item.size = len(content)
                    archive.addfile(item, io.BytesIO(content))
            with self.assertRaises(ValueError):
                deploy.unpack(duplicate.getvalue(), Path(directory))
            with self.assertRaises(ValueError):
                deploy.unpack(b'x' * (deploy.LIMIT + 1), Path(directory))


@unittest.skipIf(os.name == 'nt', 'POSIX symlinks and permissions are required')
class DeployTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name) / 'site'
        self.archive = Path(self.temporary.name) / 'web-releases'
        self.root.mkdir()
        old = self.root / 'old000000000'
        old.mkdir()
        for name, content in FILES.items():
            path = old / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content.replace(b'main-abc', b'old-xyz'))
        os.symlink(old.name, self.root / 'current')
        self.patchers = [
            patch.object(deploy, 'ROOT', self.root),
            patch.object(deploy, 'ARCHIVE_ROOT', self.archive),
        ]
        for item in self.patchers:
            item.start()
            self.addCleanup(item.stop)

    def test_switches_link_atomically_and_records_release(self):
        sha = 'a' * 40
        deploy.deploy(sha, package())
        self.assertEqual(os.readlink(self.root / 'current'), sha[:12])
        self.assertTrue((self.archive / sha[:12] / 'web.tar.gz').is_file())
        self.assertEqual((self.root / 'current' / 'source.txt').read_bytes(), FILES['source.txt'])
        self.assertIn('previous', (self.archive / sha[:12] / 'pre-deploy.json').read_text(encoding='utf-8'))
        deploy.deploy(sha, package())
        self.assertEqual(os.readlink(self.root / 'current'), sha[:12])

    def test_failed_switch_restores_previous_release(self):
        sha = 'b' * 40
        calls = {'count': 0}
        original = deploy.validate_release

        def flaky(directory):
            calls['count'] += 1
            if calls['count'] == 2:
                raise ValueError('post-check failed')
            original(directory)

        with patch.object(deploy, 'validate_release', side_effect=flaky), self.assertRaises(ValueError):
            deploy.deploy(sha, package())
        self.assertEqual(os.readlink(self.root / 'current'), 'old000000000')
        self.assertFalse((self.archive / sha[:12] / 'release.json').exists())


if __name__ == '__main__':
    unittest.main()
