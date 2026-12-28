#!/usr/bin/env python3
"""Download free CC0 assets from Poly Haven (polyhaven.com) into plans/engine/vendor/assets.

  python3 plans/engine/assets.py tex:herringbone_parquet:2k model:potted_plant_02:1k ...

Textures are saved as vendor/assets/textures/<name>/<name>_{diff,nor_gl,rough}.jpg,
models as vendor/assets/models/<name>/<name>.gltf (+ .bin + textures/).
Already downloaded assets are skipped. render.js calls this automatically for the
assets a design lists in `assets: { textures: [...], models: [...] }`.
All Poly Haven assets are CC0 (public domain), so the videos carry no copyright risk.
"""
import json
import os
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor", "assets")
API = "https://api.polyhaven.com/files/"
UA = {"User-Agent": "corner-engine-asset-fetch/1.0"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def save(path, url):
    if os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    with open(path + ".part", "wb") as f:
        f.write(data)
    os.replace(path + ".part", path)


def texture(name, res="2k"):
    files = json.loads(get(API + name))
    for key, short in (("Diffuse", "diff"), ("nor_gl", "nor_gl"), ("Rough", "rough")):
        if key in files:
            save(os.path.join(ROOT, "textures", name, f"{name}_{short}.jpg"), files[key][res]["jpg"]["url"])


def model(name, res="1k"):
    out = os.path.join(ROOT, "models", name)
    if os.path.exists(os.path.join(out, name + ".gltf")):
        return
    g = json.loads(get(API + name))["gltf"][res]["gltf"]
    for rel, info in g["include"].items():
        save(os.path.join(out, rel), info["url"])
    save(os.path.join(out, name + ".gltf"), g["url"])


def main(args):
    for a in args:
        kind, name, *res = a.split(":")
        print(f"asset {kind} {name}", flush=True)
        (texture if kind == "tex" else model)(name, *(res or []))


if __name__ == "__main__":
    main(sys.argv[1:])
