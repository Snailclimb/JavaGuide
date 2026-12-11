#!/usr/bin/python3
"""Forced SSH command for the javaguide.cn static site (CentOS Python 3.6+)."""
import fcntl
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.parse import quote

BASE = Path('/srv/javaguide')
RELEASES = BASE / 'releases'
CURRENT = BASE / 'current'
HISTORY = BASE / 'history/assets'
SHARED = BASE / 'verification'
ACME = BASE / 'acme'
VERSION = r'(?:baseline|build-[0-9]+-[0-9a-f]{40}|rehearsal-[0-9]+-[0-9]+)'
MARKER = 'site-release.txt'
ARTICLE = 'java/basis/java-basic-questions-01.html'


def unpack_stream(target, stream):
    total = 0
    with tarfile.open(fileobj=stream, mode='r|gz') as archive:
        for member in archive:
            path = Path(member.name)
            if path == Path('.') and member.isdir():
                continue
            if path.is_absolute() or any(p.startswith('.') for p in path.parts):
                raise ValueError('unexpected archive path')
            dest = target / path
            if member.isdir():
                dest.mkdir(parents=True, exist_ok=True)
                continue
            if not member.isfile() or member.size < 0:
                raise ValueError('expected regular static files')
            total += member.size
            if total > 1024 ** 3:
                raise ValueError('expanded archive exceeds 1 GiB')
            dest.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as src, dest.open('xb') as out:
                shutil.copyfileobj(src, out)


def asset_from_html(directory):
    html = (directory / 'index.html').read_text()
    paths = re.findall(r'(?:src|href)="(/assets/[^"?]+\.(?:css|js))"', html)
    if not paths:
        raise ValueError('homepage has no built JS/CSS references')
    for url in paths:
        path = directory / url.lstrip('/')
        if '..' in path.parts or not path.is_file():
            raise ValueError('missing homepage resource: ' + url)
    return paths[0].lstrip('/')


def validate_site(target):
    for name in ('index.html', ARTICLE, 'sitemap.xml'):
        if not (target / name).stat().st_size:
            raise ValueError('empty ' + name)
    asset_from_html(target)


def prepare(target, version):
    validate_site(target)
    for file in SHARED.iterdir():
        shutil.copyfile(str(file), str(target / file.name))
    (target / '.well-known').symlink_to(ACME)
    (target / MARKER).write_text(version + '\n')
    # Preserve the original bytes of each URL for old pages and rollbacks.
    for file in (target / 'assets').rglob('*'):
        if file.is_file():
            backup = HISTORY / file.relative_to(target / 'assets')
            backup.parent.mkdir(parents=True, exist_ok=True)
            if not backup.exists():
                os.link(str(file), str(backup))
    (target / 'assets').rename(target / '.version-assets')
    (target / 'assets').symlink_to('.version-assets')


def point_to(version):
    tmp = BASE / 'current.next'
    if tmp.is_symlink():
        tmp.unlink()
    tmp.symlink_to(RELEASES / version)
    os.replace(str(tmp), str(CURRENT))


def verify(version):
    release = RELEASES / version
    names = [MARKER, 'index.html', ARTICLE, 'sitemap.xml', asset_from_html(release)]
    names += [p.name for p in SHARED.iterdir()]
    old_asset = asset_from_html(RELEASES / 'baseline')
    names.append(old_asset)
    for name in dict.fromkeys(names):
        local = release / name
        if name == old_asset and not local.exists():
            local = RELEASES / 'baseline' / name
        url = 'https://javaguide.cn/' + ('' if name == 'index.html' else quote(name))
        url += '?release_check=' + str(int(time.time() * 1000000))
        result = subprocess.check_output(['curl', '-fsS', '--max-time', '20', '--retry', '2', url])
        if hashlib.sha256(result).digest() != hashlib.sha256(local.read_bytes()).digest():
            raise ValueError('public content mismatch: ' + name)
    print('Public HTTPS checks passed: ' + ', '.join(dict.fromkeys(names)), flush=True)


def activate(version):
    old = CURRENT.resolve().name
    # Every version has its own assets view. Its own files win on name
    # collisions. Add missing historical URLs before switching the pointer.
    view = RELEASES / version / '.version-assets'
    for file in HISTORY.rglob('*'):
        if file.is_file():
            dest = view / file.relative_to(HISTORY)
            if not dest.exists():
                dest.parent.mkdir(parents=True, exist_ok=True)
                os.link(str(file), str(dest))
    point_to(version)
    try:
        verify(version)
    except BaseException:
        point_to(old)
        print('Restored previous version: ' + old, file=sys.stderr, flush=True)
        raise
    print('Current version: ' + version, flush=True)
    saved = sorted((p for p in RELEASES.iterdir() if re.fullmatch(VERSION, p.name)),
                   key=lambda p: p.stat().st_mtime, reverse=True)
    keep = {version, old, 'baseline'} | {p.name for p in saved[:5]}
    for path in saved:
        if path.name not in keep:
            shutil.rmtree(str(path))
            (BASE / 'digests' / path.name).unlink()



def main():
    os.umask(0o022)
    args = os.environ.get('SSH_ORIGINAL_COMMAND', '').split()
    with (BASE / 'release.lock').open('r+') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args == ['status']:
            print('Current version: ' + CURRENT.resolve().name)
            for p in sorted(RELEASES.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
                if re.fullmatch(VERSION, p.name):
                    print('- ' + p.name)
            return
        if len(args) == 2 and args[0] == 'export-search-source':
            release = CURRENT.resolve()
            if not re.fullmatch(VERSION, args[1]) or release.name != args[1]:
                raise ValueError('requested version is not active')
            with tarfile.open(fileobj=sys.stdout.buffer, mode='w|gz') as archive:
                archive.add(str(release / 'sitemap.xml'), arcname='sitemap.xml')
                for root, dirs, files in os.walk(str(release)):
                    dirs[:] = [name for name in dirs if not name.startswith('.') and name != 'assets']
                    for name in files:
                        page = Path(root) / name
                        if name.endswith('.html') and not page.is_symlink() and page.is_file():
                            archive.add(str(page), arcname=str(page.relative_to(release)))
            return
        if args == ['export-baseline']:
            subprocess.run(['tar', '--dereference', '--exclude=*/.*', '--exclude=./' + MARKER,
                            '-czf', '-', '-C', str(RELEASES / 'baseline'), '.'], check=True)
            return
        if args == ['check-build']:
            with tempfile.TemporaryDirectory(dir=str(RELEASES), prefix='.validate-') as tmp:
                unpack_stream(Path(tmp), sys.stdin.buffer)
                validate_site(Path(tmp))
            print('Build validated. Current version: ' + CURRENT.resolve().name)
            return
        if len(args) != 2 or not re.fullmatch(VERSION, args[1]):
            raise ValueError('invalid operation or release')
        op, version = args
        final = RELEASES / version
        if op == 'rollback' and final.is_dir():
            activate(version)
            return
        if op != 'publish' or version == 'baseline':
            raise ValueError('unknown operation or unavailable version')
        if final.exists():
            # Consume the stream on retries and check its identity before activation.
            expected = (BASE / 'digests' / version).read_text().strip()
            digest = hashlib.sha256()
            for block in iter(lambda: sys.stdin.buffer.read(1024 * 1024), b''):
                digest.update(block)
            if digest.hexdigest() != expected:
                raise ValueError('release ID already exists with different content')
        else:
            with tempfile.TemporaryDirectory(dir=str(RELEASES), prefix='.upload-') as tmp:
                target = Path(tmp) / 'site'
                target.mkdir(mode=0o755)
                # Spool a bounded archive and retain its digest for safe retries.
                packed = Path(tmp) / 'input.tar.gz'
                digest = hashlib.sha256()
                with packed.open('wb') as out:
                    for block in iter(lambda: sys.stdin.buffer.read(1024 * 1024), b''):
                        if out.tell() + len(block) > 256 * 1024 ** 2:
                            raise ValueError('compressed archive exceeds 256 MiB')
                        out.write(block)
                        digest.update(block)
                with packed.open('rb') as stream:
                    unpack_stream(target, stream)
                prepare(target, version)
                (BASE / 'digests' / version).write_text(digest.hexdigest())
                target.rename(final)
        activate(version)


if __name__ == '__main__':
    main()
