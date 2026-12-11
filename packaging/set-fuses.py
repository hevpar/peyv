#!/usr/bin/env python3
"""Turns off Electron fuses that Peyv does not need (run with python3 -I).

Usage: set-fuses.py <electron binary> [...]

Electron keeps its fuses as one byte each ('0' off, '1' on) right after a fixed
sentinel, a version byte and a length byte. This does the same as @electron/fuses
for the fuses below and stops if the binary does not look exactly as expected.

  0 RunAsNode                            off: ELECTRON_RUN_AS_NODE is ignored
  2 EnableNodeOptionsEnvironmentVariable off: NODE_OPTIONS is ignored
  3 EnableNodeCliInspectArguments        off: --inspect and similar are ignored

OnlyLoadAppFromAsar stays as it is: Peyv ships its app as a plain folder.
"""
import sys

SENTINEL = b"dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX"
WIRE_VERSION = 1
TURN_OFF = {0: "RunAsNode", 2: "EnableNodeOptionsEnvironmentVariable", 3: "EnableNodeCliInspectArguments"}


def set_fuses(path):
    with open(path, "rb") as f:
        data = bytearray(f.read())
    if data.count(SENTINEL) != 1:
        sys.exit(f"{path}: fuse sentinel not found exactly once")
    start = data.index(SENTINEL) + len(SENTINEL)
    version, length = data[start], data[start + 1]
    if version != WIRE_VERSION or length <= max(TURN_OFF):
        sys.exit(f"{path}: unexpected fuse wire (version {version}, length {length})")
    wire = start + 2
    if any(b not in b"01r" for b in data[wire:wire + length]):
        sys.exit(f"{path}: unexpected fuse values {bytes(data[wire:wire + length])!r}")
    for index in TURN_OFF:
        data[wire + index] = ord("0")
    with open(path, "r+b") as f:
        f.write(data)
    print(f"{path}: fuses {bytes(data[wire:wire + length]).decode()}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for p in sys.argv[1:]:
        set_fuses(p)
