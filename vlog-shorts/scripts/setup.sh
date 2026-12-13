#!/usr/bin/env bash
# Python packages for vlog-shorts (CPU). Models download on first use into their own caches:
# Supertonic 3 (~250 MB, Hugging Face Supertone/supertonic-3), Whisper small (~460 MB), Magenta RT 2 (only with music_gen.py).
#   --music   the local AI music model (music_gen.py / engine "mrt2"): ~1.2 GB download + ~1 GB rewritten graphs on first run
#   --voices  the designed voices (engine "qwen3", lib/presets.json): Qwen3-TTS (Apache-2.0) in its own venv
#             ~/.cache/vlog-shorts/qwen-venv (Python 3.12, torch 2.8 CPU; it pins its own transformers) — ~1.5 GB of
#             packages, and on first use 1.7B VoiceDesign + 0.6B Base (~6.7 GB) into the Hugging Face cache; ~4 GB RAM
set -e
python3 -m pip install -q supertonic faster-whisper soundfile numpy pillow fonttools opencv-python-headless onnxruntime
command -v ffmpeg >/dev/null || { echo "ffmpeg is required (apt-get install -y ffmpeg / brew install ffmpeg)"; exit 1; }
for arg in "$@"; do
  case "$arg" in
    --music) python3 -m pip install -q sentencepiece huggingface_hub onnx ;;
    --voices)
      V="${VLOG_QWEN_VENV:-$HOME/.cache/vlog-shorts/qwen-venv}"
      if [ ! -x "$V/bin/python" ]; then
        if command -v uv >/dev/null; then
          uv venv -q -p 3.12 "$V"
          VIRTUAL_ENV="$V" uv pip install -q --torch-backend cpu "torch==2.8.*" "torchaudio==2.8.*" qwen-tts soundfile
        else
          PY=$(command -v python3.12 || true)
          [ -n "$PY" ] || { echo "--voices needs uv (https://docs.astral.sh/uv/) or python3.12"; exit 1; }
          "$PY" -m venv "$V"
          "$V/bin/pip" install -q --index-url https://download.pytorch.org/whl/cpu "torch==2.8.*" "torchaudio==2.8.*"
          "$V/bin/pip" install -q qwen-tts soundfile
        fi
      fi
      echo "designed voices: $V" ;;
  esac
done
echo "vlog-shorts: ready"
