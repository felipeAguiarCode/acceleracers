"""Prepare self-contained Kenney models from an identified creator archive."""
from hashlib import sha256
import json
from struct import pack, unpack_from
from urllib.request import Request, urlopen
from zipfile import ZipFile


def chunk(tag, data, padding):
    data += padding * (-len(data) % 4)
    return pack("<I4s", len(data), tag) + data


def embed_palette(glb, palette):
    magic, version, total, size, tag = unpack_from("<4sIII4s", glb)
    if (magic, version, total, tag) != (b"glTF", 2, len(glb), b"JSON"):
        raise ValueError("Invalid glTF binary header")
    model = json.loads(glb[20:20 + size])
    length, kind = unpack_from("<I4s", glb, 20 + size)
    if kind != b"BIN\0" or 28 + size + length != len(glb):
        raise ValueError("Invalid geometry chunk")
    image, = model["images"]
    if image.pop("uri") != "Textures/colormap.png":
        raise ValueError("Unexpected material texture")
    image["bufferView"] = len(model["bufferViews"])
    image["mimeType"] = "image/png"
    model["bufferViews"].append({"buffer": 0, "byteOffset": length, "byteLength": len(palette)})
    model["buffers"][0]["byteLength"] = length + len(palette)
    payload = chunk(b"JSON", json.dumps(model, separators=(",", ":")).encode(), b" ")
    payload += chunk(b"BIN\0", glb[28 + size:] + palette, b"\0")
    return pack("<4sII", b"glTF", 2, 12 + len(payload)) + payload


def prepare_pack(archive, filename, digest, models, destination, prefix):
    archive.parent.mkdir(parents=True, exist_ok=True)
    destination.mkdir(parents=True, exist_ok=True)
    if not archive.exists() or sha256(archive.read_bytes()).hexdigest() != digest:
        request = Request("https://opengameart.org/sites/default/files/" + filename,
                          headers={"User-Agent": "RossoCoast asset preparation"})
        with urlopen(request, timeout=40) as response:
            data = response.read(8 * 1024 * 1024)
        if sha256(data).hexdigest() != digest:
            raise ValueError(f"{filename}: unexpected archive checksum")
        archive.write_bytes(data)
    with ZipFile(archive) as zipfile:
        model_dir = "Models/GLB format/"
        texture = zipfile.read(model_dir + "Textures/colormap.png")
        for alias, name in models.items():
            model = zipfile.read(f"{model_dir}{name}.glb")
            output = destination / f"{prefix}_{alias}.glb"
            output.write_bytes(embed_palette(model, texture))
            print(f"{filename} / {name} -> {output.name}")
