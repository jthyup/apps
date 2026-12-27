"""Build the two portable PC downloads from an explicit source allowlist."""
import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
FILES = (
    "app.py", "advisor.py", "engine.py", "planner.py", "modules.py", "placement.py",
    "index.html", "ui.js", "map.js", "assist.js", "intent.js", "style.css",
    "scan.lua", "validate.lua",
)
EXTRA = ("Start.cmd", "사용법.txt")
MAIN = """from pathlib import Path
from zipfile import ZipFile
from tempfile import TemporaryDirectory
import sys

sys.dont_write_bytecode = True
with TemporaryDirectory(prefix="NauvisStudio_") as folder:
    root = Path(folder)
    with ZipFile(sys.argv[0]) as package:
        for name in {files!r}:
            (root / name).write_bytes(package.read(name))
    sys.path.insert(0, folder)
    import app
    app.main()
"""


def write(path, data):
    with ZipFile(path, "w") as archive:
        for name, content in data.items():
            info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.create_system = 0
            info.external_attr = 32
            archive.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(path) as archive:
        if (archive.testzip() is not None or archive.namelist() != list(data)
                or any(archive.read(k) != v for k, v in data.items())):
            raise RuntimeError(f"Archive verification failed for {path.name}")
    print(path.name, path.stat().st_size, "bytes", len(data), "members")


def build(out):
    out.mkdir(exist_ok=True, parents=True)
    data = {k: ((ROOT if k == "intent.js" else ROOT / "local") / k).read_bytes() for k in FILES}
    extra = {k: (ROOT / "local" / k).read_bytes() for k in EXTRA}
    write(out / "Nauvis-Studio-2.zip", {**data, **extra})
    write(out / "Nauvis-Studio-2.pyz", {**data, "__main__.py": MAIN.format(files=FILES).encode()})


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=ROOT)
    build(parser.parse_args().out)
