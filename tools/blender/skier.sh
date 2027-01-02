#!/bin/sh
# Cały model narciarza od zera: sh skier.sh [python z bpy, scipy i pillow]. Wynik: out/skier.glb i out/skier.webp (około 5 minut).
# Po wypaleniu trzeba wpisać nowe gładkie miejsce atlasu do FLAT w src/gear3d.js; podaje je flat.py.
set -e; P=${1:-python3}; mkdir -p out
$P garment.py jacket 1 30 & a=$!; $P garment.py pants 1 30 & b=$!; $P headfit.py & c=$!; wait $a; wait $b; wait $c
$P hrun.py; $P s2.py; $P s3.py uv
$P s3.py bake 0 2 & a=$!; $P s3.py bake 1 2 & b=$!; wait $a; wait $b
$P s3.py out 2; $P flat.py out/skier.webp
