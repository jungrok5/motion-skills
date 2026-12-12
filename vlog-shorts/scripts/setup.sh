#!/usr/bin/env bash
# Python packages for vlog-shorts (CPU). Models download on first use into their own caches:
# Supertonic 3 (~250 MB, Hugging Face Supertone/supertonic-3), Whisper small (~460 MB), Magenta RT 2 (only with music_gen.py).
set -e
python3 -m pip install -q supertonic faster-whisper soundfile numpy pillow fonttools opencv-python-headless onnxruntime
command -v ffmpeg >/dev/null || { echo "ffmpeg is required (apt-get install -y ffmpeg / brew install ffmpeg)"; exit 1; }
echo "vlog-shorts: ready"
