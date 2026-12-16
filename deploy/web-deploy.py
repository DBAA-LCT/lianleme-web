#!/usr/bin/python3
# 作者：DBAA-LCT｜Web 静态站点发布
"""Root-owned forced-command deployment endpoint; reads a bounded release tar on stdin."""
import fcntl
import gzip
import io
import json
import os
import re
import shutil
import sys
import tarfile
import tempfile
import time
from pathlib import Path

ROOT = Path('/www/server/nginx/html/lianleme-web')
ARCHIVE_ROOT = Path('/root/lianleme/web-releases')
LOCK_FILE = Path('/root/lianleme/web-deploy.lock')
ROOT_FILES = {
    'index.html',
    'miniprogram.html',
    'miniprogram.jpg',
    'LICENSE.txt',
    'liquid-glass-license.txt',
    'source.txt',
}
ASSET_FILE = re.compile(r'assets/[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff|woff2)')
LOCAL_REF = re.compile(r'(?:src|href)="(/assets/[^"]+)"')
LIMIT = 50 * 1024 * 1024


def unpack(data, destination):
    if len(data) > LIMIT:
        raise ValueError('Release package exceeds 50 MB')
    with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
        expanded = stream.read(LIMIT + 1)
    if len(expanded) > LIMIT:
        raise ValueError('Expanded release package exceeds 50 MB')
    with tarfile.open(fileobj=io.BytesIO(expanded), mode='r:') as archive:
        members = archive.getmembers()
        names = [item.name for item in members]
        if len(names) != len(set(names)):
            raise ValueError('Release package contains duplicate members')
        for item in members:
            if item.isdir():
                if item.name.rstrip('/') != 'assets':
                    raise ValueError('Unexpected release directory: ' + item.name)
                continue
            if not item.isfile() or item.size > LIMIT:
                raise ValueError('Invalid release member')
            if item.name not in ROOT_FILES and not ASSET_FILE.fullmatch(item.name):
                raise ValueError('Unexpected release file: ' + item.name)
        if sum(item.size for item in members) > LIMIT:
            raise ValueError('Expanded release package exceeds 50 MB')
        files = {name for name, item in zip(names, members) if not item.isdir()}
        if not ROOT_FILES <= files:
            missing = ', '.join(sorted(ROOT_FILES - files))
            raise ValueError('Release package is missing: ' + missing)
        for item in members:
            if item.isdir():
                continue
            path = destination / item.name
            path.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(item) as source, path.open('wb') as target:
                shutil.copyfileobj(source, target)
            path.chmod(0o644)


def validate_release(directory):
    for name in ROOT_FILES:
        path = directory / name
        if not path.is_file() or path.stat().st_size == 0:
            raise ValueError('Release file is missing or empty: ' + name)
    index = (directory / 'index.html').read_text(encoding='utf-8')
    references = set(LOCAL_REF.findall(index))
    if not references:
        raise ValueError('index.html references no built assets')
    for reference in references:
        if not (directory / reference.lstrip('/')).is_file():
            raise ValueError('Missing asset referenced by index.html: ' + reference)


def make_readable(directory):
    directory.chmod(0o755)
    for path in directory.rglob('*'):
        if path.is_dir():
            path.chmod(0o755)
        else:
            path.chmod(0o644)


def deploy(sha, data):
    root = ROOT
    root.mkdir(parents=True, exist_ok=True)
    current = root / 'current'
    previous = os.readlink(current) if current.is_symlink() else None
    name = sha[:12]
    target = root / name
    stage = Path(tempfile.mkdtemp(prefix=f'.{name}.', dir=root))
    try:
        unpack(data, stage)
        validate_release(stage)
        make_readable(stage)
        archive = ARCHIVE_ROOT / name
        archive.mkdir(parents=True, exist_ok=True)
        (archive / 'web.tar.gz').write_bytes(data)
        (archive / 'pre-deploy.json').write_text(
            json.dumps({'sha': sha, 'previous': previous, 'time': time.strftime('%Y-%m-%dT%H:%M:%S%z')}) + '\n'
        )
        if target.exists():
            if previous == name:
                validate_release(target)
                print('ALREADY_DEPLOYED ' + sha, flush=True)
                return
            if target.is_dir() and not target.is_symlink():
                shutil.rmtree(target)
            else:
                target.unlink()
        os.rename(stage, target)
        stage = None
        temp_link = root / f'.current-{os.getpid()}'
        if temp_link.exists() or temp_link.is_symlink():
            temp_link.unlink()
        os.symlink(name, temp_link)
        os.replace(temp_link, current)
        try:
            if not current.is_symlink() or os.readlink(current) != name:
                raise RuntimeError('Release link did not switch')
            validate_release(current)
            make_readable(target)
        except BaseException:
            restore = root / f'.current-{os.getpid()}.restore'
            if restore.exists() or restore.is_symlink():
                restore.unlink()
            if previous:
                os.symlink(previous, restore)
                os.replace(restore, current)
            else:
                current.unlink(missing_ok=True)
            raise
        (archive / 'release.json').write_text(
            json.dumps(
                {
                    'sha': sha,
                    'release': name,
                    'previous': previous,
                    'time': time.strftime('%Y-%m-%dT%H:%M:%S%z'),
                }
            )
            + '\n'
        )
        print('DEPLOYED ' + sha, flush=True)
    finally:
        if stage is not None and stage.exists():
            shutil.rmtree(stage, ignore_errors=True)


def main():
    if os.geteuid() != 0 or len(sys.argv) != 2 or not re.fullmatch('[0-9a-f]{40}', sys.argv[1]):
        raise SystemExit('Expected root deployment helper and one commit SHA')
    os.umask(0o077)
    LOCK_FILE.parent.mkdir(parents=True, exist_ok=True)
    with LOCK_FILE.open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        deploy(sys.argv[1], sys.stdin.buffer.read(LIMIT + 1))


if __name__ == '__main__':
    main()
