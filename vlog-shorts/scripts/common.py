"""Shared helpers for the vlog-shorts scripts."""
import json, os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(HERE)
FONT_DIR = os.path.join(SKILL, "lib", "fonts")
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi"}
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic"}
SR = 44100
CACHE = os.environ.get("VLOG_SHORTS_CACHE", os.path.expanduser("~/.cache/vlog-shorts"))


def probe(src):
    """(width, height, duration, has_audio, fps) with the phone's rotation applied."""
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "stream=codec_type,width,height,r_frame_rate:stream_side_data=rotation:format=duration",
                        "-of", "json", src], capture_output=True, text=True)
    j = json.loads(r.stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    w, h = v["width"], v["height"]
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        rot = int(sd.get("rotation", 0) or 0)
    if abs(rot) == 90: w, h = h, w
    num, den = (v.get("r_frame_rate") or "30/1").split("/")
    fps = round(float(num) / float(den or 1), 3)
    has_audio = any(s["codec_type"] == "audio" for s in j["streams"])
    return w, h, float(j["format"].get("duration", 0)), has_audio, fps


def resolve(base, p):
    p = os.path.expanduser(p)
    return p if os.path.isabs(p) else os.path.normpath(os.path.join(base, p))


_yunet = {}


def detect_faces(rgb, score=0.75):
    """Face boxes [x, y, w, h] in an RGB uint8 array (YuNet, lib/models, MIT)."""
    import cv2, numpy as np
    h, w = rgb.shape[:2]
    key = (w, h)
    if key not in _yunet:
        m = os.path.join(SKILL, "lib", "models", "face_detection_yunet_2023mar.onnx")
        _yunet[key] = cv2.FaceDetectorYN.create(m, "", (w, h), score, 0.3, 50)
    _, f = _yunet[key].detect(cv2.cvtColor(np.ascontiguousarray(rgb), cv2.COLOR_RGB2BGR))
    return [] if f is None else [[int(v) for v in r[:4]] for r in f]
