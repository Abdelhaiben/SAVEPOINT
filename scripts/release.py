"""Build a private candidate from dist and test its extracted contents before promotion."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
os.chdir(root)
version = json.loads(Path("package.json").read_text())["version"]
out = Path("release")
out.mkdir(exist_ok=True)
name = f"SAVEPOINT-v{version}-web.zip"
dist = Path("dist")
files = {p.relative_to(dist).as_posix(): p for p in sorted(dist.rglob("*")) if p.is_file()}
required = {"index.html", "art/CREDITS.txt", "art/phaser-license.txt",
            "art/pixelify-sans-license.txt", "art/kenney-license.txt"}
required.update(p.relative_to("public").as_posix() for p in Path("public").rglob("*") if p.is_file())
if required - files.keys():
    raise SystemExit(f"Missing files: {required - files.keys()}")
for key, path in files.items():
    if path.is_symlink() or not path.stat().st_size or any(part.startswith(".") for part in Path(key).parts):
        raise SystemExit(f"Unexpected file: {key}")
    if path.suffix not in {".html",".js",".css",".woff",".woff2",".png",".svg",".mp3",".txt",".webp"}:
        raise SystemExit(f"Review unrecognized release file: {key}")
for category, count in {"voice":13,"music":4,"sfx":12}.items():
    if len(list((dist / "audio/story" / category).glob("*.mp3"))) != count:
        raise SystemExit(f"Review {category} count")
if not list(dist.rglob("*.woff2")):
    raise SystemExit("Missing web font")

with tempfile.TemporaryDirectory(dir=out.resolve()) as work:
    archive = Path(work) / name
    with ZipFile(archive, "w") as z:
        for key, path in files.items():
            entry = ZipInfo(key)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    extracted = Path(work) / "web"
    with ZipFile(archive) as z:
        z.extractall(extracted)
    for key, path in files.items():
        if path.read_bytes() != (extracted / key).read_bytes():
            raise SystemExit(f"Mismatch: {key}")
    subprocess.run(["node","node_modules/@playwright/test/cli.js","test"],check=True,
                   env={**os.environ,"SAVEPOINT_PACKAGE":str(extracted)})
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.replace(out / name)
    (out / (name + ".sha256")).write_bytes(f"{digest}  {name}\n".encode("ascii"))
    print(f"{len(files)} files verified. SHA-256 {digest}  {out / name}")
