"""Captures a Google Play screenshot from the connected Android phone.

Run from the repo root with the app showing the screen you want:

  python scripts/store-screenshot.py phone-1-home

It writes store/google-play/screenshots/<name>.png at 1080x1920 (9:16), the shape Play needs for
an app to be eligible for promotion (at least 3 screenshots in 9:16 and at least 1080 px):

1. Crops the screen to its 1:2 content area: --top pixels (default 180, the Pixel 9 status bar)
   come off the top, and the rest of the crop comes off the bottom (the gesture bar).
2. Scales that to 960x1920 and pads 60 px on each side with the screen's own background color,
   sampled from the top-left corner, so nothing is cut off.

--from <file.png> re-processes a 1:2 PNG this script wrote earlier instead of capturing.
No dependencies besides adb: it reads the raw framebuffer instead of decoding a PNG.
"""
import argparse
import os
import struct
import subprocess
import sys
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "store" / "google-play" / "screenshots"
OUT_W, OUT_H = 1080, 1920


def capture():
    """Returns (width, height, RGB bytes) of the phone's screen."""
    env = {**os.environ, "MSYS_NO_PATHCONV": "1"}
    data = subprocess.run(["adb", "exec-out", "screencap"], capture_output=True, check=True, env=env).stdout
    width, height = struct.unpack("<II", data[:8])
    header = len(data) - width * height * 4  # 12 bytes on old Android, 16 since Android 10
    if header not in (12, 16):
        sys.exit(f"Unexpected screencap size: {len(data)} bytes for {width}x{height}")
    rgba = data[header:]
    rgb = bytearray(width * height * 3)
    rgb[0::3], rgb[1::3], rgb[2::3] = rgba[0::4], rgba[1::4], rgba[2::4]
    return width, height, bytes(rgb)


def read_png(path):
    """Reads an 8-bit RGB PNG with unfiltered rows, the kind this script and make-icons.py write."""
    data = Path(path).read_bytes()
    pos, idat, width = 8, b"", 0
    while pos < len(data):
        length, kind = struct.unpack(">I4s", data[pos : pos + 8])
        body = data[pos + 8 : pos + 8 + length]
        if kind == b"IHDR":
            width, height, depth, color = struct.unpack(">IIBB", body[:10])
            if depth != 8 or color != 2:
                sys.exit(f"{path}: expected an 8-bit RGB PNG")
        elif kind == b"IDAT":
            idat += body
        pos += 12 + length
    raw = zlib.decompress(idat)
    stride = width * 3 + 1
    if any(raw[y * stride] != 0 for y in range(height)):
        sys.exit(f"{path}: filtered rows aren't supported; pass a PNG this script wrote")
    rgb = b"".join(raw[y * stride + 1 : (y + 1) * stride] for y in range(height))
    return width, height, rgb


def crop(width, rgb, top, height):
    return rgb[top * width * 3 : (top + height) * width * 3]


def portrait(width, height, rgb):
    """Scales a 1:2 image to OUT_H tall (bilinear) and pads it to OUT_W x OUT_H with its corner color."""
    scaled_w = round(width * OUT_H / height)
    pad = (OUT_W - scaled_w) // 2
    bg = rgb[0:3]
    out = bytearray(bg * (OUT_W * OUT_H))
    sx, sy = width / scaled_w, height / OUT_H
    xs = []
    for x in range(scaled_w):
        fx = max(0.0, (x + 0.5) * sx - 0.5)
        x0 = min(int(fx), width - 1)
        xs.append((x0 * 3, min(x0 + 1, width - 1) * 3, fx - x0))
    for y in range(OUT_H):
        fy = max(0.0, (y + 0.5) * sy - 0.5)
        y0 = min(int(fy), height - 1)
        wy = fy - y0
        r0 = rgb[y0 * width * 3 : (y0 + 1) * width * 3]
        y1 = min(y0 + 1, height - 1)
        r1 = rgb[y1 * width * 3 : (y1 + 1) * width * 3]
        o = (y * OUT_W + pad) * 3
        for i0, i1, wx in xs:
            for c in range(3):
                top = r0[i0 + c] + (r0[i1 + c] - r0[i0 + c]) * wx
                bottom = r1[i0 + c] + (r1[i1 + c] - r1[i0 + c]) * wx
                out[o + c] = int(top + (bottom - top) * wy + 0.5)
            o += 3
    return bytes(out)


def write_png(path, width, height, rgb):
    stride = width * 3
    raw = b"".join(b"\x00" + rgb[y * stride : (y + 1) * stride] for y in range(height))

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("name", help="file name without .png, e.g. phone-1-home")
    parser.add_argument("--top", type=int, default=180, help="pixels to remove from the top (status bar)")
    parser.add_argument("--from", dest="source", help="re-process this 1:2 PNG instead of capturing")
    args = parser.parse_args()

    if args.source:
        width, height, rgb = read_png(args.source)
    else:
        width, height, rgb = capture()
        content = min(height - args.top, width * 2)
        rgb, height = crop(width, rgb, args.top, content), content
    path = OUT / f"{args.name}.png"
    write_png(path, OUT_W, OUT_H, portrait(width, height, rgb))
    print(f"wrote {path.relative_to(OUT.parents[2])} ({OUT_W}x{OUT_H}, from {width}x{height})")


if __name__ == "__main__":
    main()
