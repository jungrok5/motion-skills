#!/usr/bin/env python3
"""Text prompt -> background music WAV with Magenta RealTime 2 (small), CPU only.

    python3 music_gen.py --prompt "cheerful ukulele vlog, light percussion" \
        --seconds 30 --out bgm.wav [--seed 7] [--temperature 1.1] [--topk 40] \
        [--cfg 2.2] [--loop-from 10]

Pipeline (a Python port of the feed sequence in the demo Space
blanchon/magenta-realtime-2-demo, src/lib/mrt2/*.ts):
  MusicCoCa   prompt -> SentencePiece -> text_encoder -> mapper (seed-0 noise)
              -> L2-normalise -> RVQ quantizer -> 12 style tokens
  encoder     144-slot conditioning (style 12 + notes 128 + drums 1 + CFG 3, +7)
  Depthformer per 25 Hz frame: temporal_step once (windowed KV cache, W=41),
              then depth_step + host sampling (top-k, Gumbel temperature) per RVQ
              level (12), embed feeding each token back into the next level
  SpectroStream decoder, overlap-save in chunks (16 frames context, 2 margin)
              -> 48 kHz stereo.  The LLM streams continuously, so the chunks join
              seamlessly; --loop-from N generates N s and fills the rest with an
              equal-power crossfaded loop (the demo's live-loop crossfade, 1.2 s).

Needs: pip install onnxruntime numpy soundfile sentencepiece huggingface_hub onnx.
Model: Magenta RealTime 2 (c) Google LLC, weights CC-BY-4.0; ONNX export by blanchon
(huggingface.co/cuio/magenta-realtime-2-onnx). ~1.2 GB is downloaded on first run to
${VLOG_SHORTS_CACHE:-~/.cache/vlog-shorts}/mrt2/ (never inside the repo), plus ~1 GB of
CPU-optimised graphs written once to mrt2/cpu/ (delete that folder to rebuild them).
Speed: ~2.5-5 s of CPU time per second of music on 4 cores (see --loop-from).
CC-BY-4.0 requires attribution wherever the music is published, e.g. in the video
description: "Music generated with Magenta RealTime 2 (c) Google LLC, CC-BY-4.0
(huggingface.co/google/magenta-realtime-2), ONNX export by blanchon." Google's MRT2
terms also apply: do not generate infringing content; outputs are provided AS IS.
"""
import argparse
import os
import sys
import time

import numpy as np

REPO = "cuio/magenta-realtime-2-onnx"
FILES = ["mrt2_small/onnx/encoder.onnx", "mrt2_small/onnx/temporal_step.onnx",
         "mrt2_small/onnx/depth_step.onnx", "mrt2_small/onnx/embed.onnx",
         "spectrostream/decoder.onnx", "musiccoca/text_encoder.onnx",
         "musiccoca/mapper.onnx", "musiccoca/pretrained_vector_quantizer.onnx",
         "musiccoca/spm.model"]

NUM_RESERVED, CODEBOOK, NUM_CB = 6, 1024, 12   # token id = 6 + level*1024 + code
COND_OFFSET = NUM_RESERVED + 1                  # every conditioning value is shifted by 7
FRAME_RATE, FRAME_SAMPLES, SR = 25, 1920, 48000
T_LAYERS, T_SHAPE = 12, (1, 41, 8, 128)         # temporal KV window [1, W, H, hd]
D_LAYERS, D_SHAPE = 2, (1, 12, 6, 128)          # depth KV window (fresh each frame)
DEC_CONTEXT, DEC_MARGIN = 16, 2                 # overlap-save decode (system.py)
LOOP_XFADE = 1.2                                # seconds, as the demo's loop player


def cache_dir():
    base = os.environ.get("VLOG_SHORTS_CACHE") or os.path.expanduser("~/.cache/vlog-shorts")
    return os.path.join(base, "mrt2")


def ensure_models(root):
    if all(os.path.exists(os.path.join(root, f)) for f in FILES):
        return
    from huggingface_hub import snapshot_download  # pip install huggingface_hub
    print(f"downloading MRT2 ONNX (~1.2 GB) to {root} ...", file=sys.stderr)
    snapshot_download(REPO, local_dir=root, allow_patterns=FILES)


# Decoder transposed convs are exported as "zero-stuff via ScatterND + conv"; strides
# (H, W) per block, read off the graph's shapes. Unknown names keep the original op.
STUFF = {"dec0": (2, 1), "grouped.0": (2, 2), "grouped.1": (1, 2), "grouped.2": (1, 2),
         "grouped.3": (1, 3), "grouped.4": (1, 2), "grouped.5": (1, 2)}


def cpu_graph(root, rel):
    """One-time rewrite of a graph for fast CPU inference, cached as root/cpu/<name>.
    Same maths, ~10x faster under onnxruntime CPU:
      * fp16 MatMul weights (fp16 GEMV is slow on CPU) -> fp32 MatMul on the fp32 input
      * Einsum -> MatMul (ORT's CPU Einsum is slow for these shapes)
      * ScatterND zero-stuffing (GBs of int64 indices) -> Unsqueeze/Pad/Reshape/Slice"""
    out = os.path.join(root, "cpu", os.path.basename(rel))
    if os.path.exists(out):
        return out
    import onnx  # pip install onnx (only needed once)
    from onnx import helper as H, numpy_helper as nh
    print(f"optimising {rel} for CPU (once) ...", file=sys.stderr)
    m = onnx.load(os.path.join(root, rel))
    g = m.graph
    inits = {i.name: i for i in g.initializer}
    prod = {o: n for n in g.node for o in n.output}
    nodes, extra = [], []

    def const(name, vals):
        extra.append(nh.from_array(np.array(vals, np.int64), name))
        return name

    for n in g.node:
        a = n.input[0] if n.input else ""
        o = n.output[0]
        eq = next((x.s.decode() for x in n.attribute if x.name == "equation"), None)
        w = inits.get(n.input[1]) if len(n.input) > 1 else None
        if n.op_type == "MatMul" and w is not None and w.data_type == 10 and \
                a in prod and prod[a].op_type == "Cast":
            w.CopyFrom(nh.from_array(nh.to_array(w).astype(np.float32), w.name))
            nodes += [H.make_node("MatMul", [prod[a].input[0], w.name], [o + "_f32"]),
                      H.make_node("Cast", [o + "_f32"], [o], to=10)]
        elif eq == "bqnd,end->bqe" and w is not None:            # attention out-projection
            W = nh.to_array(w)
            extra.append(nh.from_array(W.reshape(W.shape[0], -1).T.copy(), w.name + "_mm"))
            nodes += [H.make_node("Reshape", [a, const(o + "_sh", [0, 0, -1])], [o + "_r"]),
                      H.make_node("MatMul", [o + "_r", w.name + "_mm"], [o])]
        elif eq in ("bnqd,nds->bnqs", "bnqk,bnkd->bnqd"):
            nodes.append(H.make_node("MatMul", list(n.input), [o]))
        elif eq == "bnqd,bnkd->bnqk":
            nodes += [H.make_node("Transpose", [n.input[1]], [o + "_t"], perm=[0, 1, 3, 2]),
                      H.make_node("MatMul", [a, o + "_t"], [o])]
        elif n.op_type == "ScatterND" and n.name.split("/")[2] in STUFF:
            x, p = n.input[2], n.name.replace("/", "_")
            for ax, s in zip((4, 3), STUFF[n.name.split("/")[2]][::-1]):   # W, then H
                if s == 1:
                    continue
                pads = [0] * 10
                pads[5 + ax] = s - 1
                nodes += [H.make_node("Unsqueeze", [x, const(f"{p}a{ax}", [ax])], [f"{p}u{ax}"]),
                          H.make_node("Pad", [f"{p}u{ax}", const(f"{p}p{ax}", pads)], [f"{p}q{ax}"])]
                if ax == 4:
                    shape = const(f"{p}s{ax}", [0, 0, 0, -1])
                else:
                    shape = f"{p}s{ax}"
                    nodes += [H.make_node("Shape", [f"{p}q{ax}"], [f"{p}w"], start=4),
                              H.make_node("Concat", [const(f"{p}h", [0, 0, -1]), f"{p}w"],
                                          [shape], axis=0)]
                nodes += [H.make_node("Reshape", [f"{p}q{ax}", shape], [f"{p}r{ax}"]),
                          H.make_node("Slice", [f"{p}r{ax}", const(f"{p}0{ax}", [0]),
                                                const(f"{p}1{ax}", [1 - s]),
                                                const(f"{p}x{ax}", [ax - 1])], [f"{p}z{ax}"])]
                x = f"{p}z{ax}"
            nodes.append(H.make_node("Identity", [x], [o]))
        else:
            nodes.append(n)
    need, keep = {o.name for o in g.output}, []          # drop nodes nothing reads now
    for n in reversed(nodes):
        if any(o in need for o in n.output):
            keep.append(n)
            need.update(i for i in n.input if i)
    del g.node[:]
    g.node.extend(reversed(keep))
    used = [i for i in list(g.initializer) + extra if i.name in need]
    del g.initializer[:]
    g.initializer.extend(used)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    onnx.save(m, out + ".tmp")
    os.replace(out + ".tmp", out)
    return out


def session(path, threads):
    import onnxruntime as ort
    so = ort.SessionOptions()
    so.intra_op_num_threads = threads
    so.inter_op_num_threads = 1
    so.log_severity_level = 3
    # no busy-waiting threads: 2-3x faster when another job (a render) shares the CPU
    so.add_session_config_entry("session.intra_op.allow_spinning", "0")
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    return ort.InferenceSession(path, so, providers=["CPUExecutionProvider"])


def style_tokens(root, prompt, threads):
    """MusicCoCa text path -> 12 RVQ style tokens (musiccoca.ts)."""
    import sentencepiece as spm  # pip install sentencepiece
    sp = spm.SentencePieceProcessor(model_file=os.path.join(root, "musiccoca/spm.model"))
    labels = sp.encode(prompt.lower())[:127]
    ids = np.zeros((1, 128), np.int32)
    ids[0, 0] = 1                                   # <s>
    ids[0, 1:len(labels) + 1] = labels
    pad = np.ones((1, 128), np.float32)
    pad[0, :len(labels) + 1] = 0                    # 0 = real token, 1 = padding
    te = session(os.path.join(root, "musiccoca/text_encoder.onnx"), threads)
    feed = {i.name: (pad if "padding" in i.name else ids) for i in te.get_inputs()}
    emb = te.run(None, feed)[0].reshape(1, 768)
    # mapper: text space -> audio-style space, with the reference's fixed seed-0 noise
    noise = np.random.RandomState(0).randn(1, 768).astype(np.float32)
    mp = session(os.path.join(root, "musiccoca/mapper.onnx"), threads)
    feed = {i.name: (noise if "args_1" in i.name else emb) for i in mp.get_inputs()}
    mapped = mp.run(None, feed)[0].reshape(1, 768)
    mapped = (mapped / np.linalg.norm(mapped)).astype(np.float32)
    q = session(os.path.join(root, "musiccoca/pretrained_vector_quantizer.onnx"), threads)
    return [int(t) for t in q.run(None, {q.get_inputs()[0].name: mapped})[0].reshape(-1)[:NUM_CB]]


def build_cond(style, cfg_style=1.6, cfg_notes=2.4, cfg_drums=4.0):
    """conditioning.ts buildCond: style[12] + notes[128] + drum[1] + cfg[3], all + 7.
    Notes and drums are masked (-1): the model is free; CFG is distilled into tokens."""
    def disc(v, step, max_bin):
        return int(max(0, min(max_bin, round((max(-1.0, min(7.0, v)) + 1.0) / step))))
    raw = list(style) + [-1] * 128 + [-1] + [disc(cfg_style, 0.2, 40), disc(cfg_notes, 0.2, 40),
                                             disc(cfg_drums, 1.0, 8)]
    return (np.array(raw, np.int64) + COND_OFFSET).reshape(1, 1, 144)


class Depthformer:
    """Frame-by-frame generator carrying the windowed KV cache (llm.ts LlmStream)."""

    def __init__(self, root, threads, cond, seed):
        g = lambda name: cpu_graph(root, f"mrt2_small/onnx/{name}.onnx")
        self.temp = session(g("temporal_step"), threads)
        self.depth = session(g("depth_step"), threads)
        self.embed = session(os.path.join(root, "mrt2_small/onnx/embed.onnx"), threads)
        enc = session(g("encoder"), threads)
        self.enc_out = enc.run(None, {"cond": cond})[0]           # [1,1,256]
        z = lambda s: np.zeros(s, np.float32)
        self.kv = {f"past_{k}.{i}": z(T_SHAPE) for i in range(T_LAYERS)
                   for k in ("self_k", "self_v", "cross_k", "cross_v")}
        self.prev = np.zeros((1, NUM_CB), np.int64)                # SOS = 0
        self.pos = 0
        self.rng = np.random.default_rng(seed)
        self.t_out = [o.name for o in self.temp.get_outputs()]
        self.d_out = [o.name for o in self.depth.get_outputs()]

    def sample(self, logits, level, temperature, topk):
        """Mask to this level's codebook, keep top-k, argmax(logit + T*gumbel)."""
        lo = NUM_RESERVED + level * CODEBOOK
        sl = logits[lo:lo + CODEBOOK].astype(np.float64)
        if temperature <= 0 or topk <= 1:
            return lo + int(np.argmax(sl))
        k = min(topk, CODEBOOK)
        thr = np.partition(sl, CODEBOOK - k)[CODEBOOK - k] if k < CODEBOOK else -np.inf
        u = np.clip(self.rng.random(CODEBOOK), 1e-12, 1 - 1e-12)
        score = np.where(sl >= thr, sl + temperature * -np.log(-np.log(u)), -np.inf)
        return lo + int(np.argmax(score))

    def step(self, temperature, topk):
        feed = {"prev_codes": self.prev, "enc_out": self.enc_out,
                "cache_pos": np.array([self.pos], np.int64), **self.kv}
        out = dict(zip(self.t_out, self.temp.run(None, feed)))
        for name in self.kv:
            self.kv[name] = out[name.replace("past_", "present_")]
        x = out["temporal_out"]                                    # [1,1,1024]
        dkv = {f"past_{k}.{i}": np.zeros(D_SHAPE, np.float32) for i in range(D_LAYERS) for k in "kv"}
        codes = []
        for level in range(NUM_CB):
            o = dict(zip(self.d_out, self.depth.run(None, {
                "depth_in": x, "level": np.array([level], np.int64), **dkv})))
            dkv = {n: o[n.replace("past_", "present_")] for n in dkv}
            tok = self.sample(o["logits"].reshape(-1), level, temperature, topk)
            codes.append(tok)
            if level < NUM_CB - 1:
                x = self.embed.run(None, {"token": np.array([tok], np.int64)})[0]
        self.prev = np.array([codes], np.int64)
        self.pos += 1
        return codes


class StreamDecoder:
    """Overlap-save SpectroStream decode (decode.ts): seamless across chunks."""

    def __init__(self, root, threads):
        self.sess = session(cpu_graph(root, "spectrostream/decoder.onnx"), threads)
        self.hist, self.emitted = [], 0

    def pull(self, frames, flush=False):
        self.hist.extend(frames)
        m = 0 if flush else DEC_MARGIN
        total = len(self.hist)
        avail = total - 1 - m - self.emitted
        if avail <= 0:
            return np.zeros((0, 2), np.float32)
        w0 = max(0, total - (avail + m + DEC_CONTEXT + 1))
        win = np.array(self.hist[w0:], np.int64)
        codes = ((win - NUM_RESERVED) % CODEBOOK).astype(np.int32)[None]   # [1, F, 12]
        wav = self.sess.run(None, {"codes": codes})[0].reshape(-1, 2)      # (F-1)*1920 x 2
        end = (len(win) - 1 - m) * FRAME_SAMPLES
        self.emitted += avail
        return wav[end - avail * FRAME_SAMPLES:end].copy()


def master(x, target_rms=0.1, ceil=0.97, knee=0.6):
    """Level to ~-20 dBFS RMS, soft-limit rare transient peaks (raw peaks reach ~2.7)."""
    x = x * (target_rms / max(float(np.sqrt((x ** 2).mean())), 1e-6))
    a = np.abs(x)
    soft = knee + (ceil - knee) * np.tanh((a - knee) / (ceil - knee))
    return (np.sign(x) * np.where(a < knee, a, soft)).astype(np.float32)


def loop_fill(clip, n_out, xf):
    """Repeat `clip` to n_out samples; each seam is an equal-power crossfade of the
    clip's tail into its head (period = len(clip) - xf)."""
    xf = min(xf, len(clip) // 3)
    period = len(clip) - xf
    th = np.linspace(0, np.pi / 2, xf, dtype=np.float32)[:, None]
    body = clip[:period].copy()
    body[:xf] = clip[:xf] * np.sin(th) + clip[period:] * np.cos(th)
    out = [clip[:period]]
    while sum(len(b) for b in out) < n_out:
        out.append(body)
    return np.concatenate(out)[:n_out]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--prompt", required=True)
    ap.add_argument("--seconds", type=float, default=30.0)
    ap.add_argument("--out", required=True)
    ap.add_argument("--seed", type=int, default=None)
    ap.add_argument("--temperature", type=float, default=1.1,
                    help="1.1 (the demo uses 1.3; 1.1 gave steadier beats and no clicks in our takes)")
    ap.add_argument("--topk", type=int, default=40, help="reference default 40")
    ap.add_argument("--cfg", type=float, default=2.2, help="prompt adherence (MusicCoCa CFG; demo 1.6, 2.2 held the style better)")
    ap.add_argument("--loop-from", type=float, default=0, metavar="SEC",
                    help="generate only SEC seconds, then loop them with a crossfade")
    ap.add_argument("--fade-out", type=float, default=1.5, help="seconds of fade at the end")
    ap.add_argument("--threads", type=int, default=max(1, (os.cpu_count() or 4) - 1))
    a = ap.parse_args()

    root = cache_dir()
    ensure_models(root)
    t0 = time.time()
    style = style_tokens(root, a.prompt, a.threads)
    seed = a.seed if a.seed is not None else int(np.random.SeedSequence().entropy % 100000)
    print(f"style tokens: {style}  seed: {seed}", file=sys.stderr)
    gen_sec = min(a.seconds, a.loop_from + LOOP_XFADE) if a.loop_from > 0 else a.seconds
    n_frames = int(round(gen_sec * FRAME_RATE)) + 1   # decoder yields (F-1) frames of audio
    llm = Depthformer(root, a.threads, build_cond(style, a.cfg), seed)
    dec = StreamDecoder(root, a.threads)
    t1 = time.time()
    parts, chunk, chunk_len, t_dec = [], [], 5 * FRAME_RATE, 0.0
    for f in range(n_frames):
        chunk.append(llm.step(a.temperature, a.topk))
        if len(chunk) == chunk_len or f == n_frames - 1:
            td = time.time()
            parts.append(dec.pull(chunk, flush=(f == n_frames - 1)))
            t_dec += time.time() - td
            chunk = []
            el = time.time() - t1
            print(f"\r  {f + 1}/{n_frames} frames  {el:.0f}s  "
                  f"({el / ((f + 1) / FRAME_RATE):.2f}x real time)", end="", file=sys.stderr)
    print(file=sys.stderr)
    t_gen = time.time() - t1
    audio = np.concatenate(parts)
    n_out = int(round(a.seconds * SR))
    if a.loop_from > 0 and len(audio) < n_out:
        audio = loop_fill(audio, n_out, int(LOOP_XFADE * SR))
    audio = master(audio[:n_out])
    fi, fo = min(len(audio), int(0.02 * SR)), min(len(audio), int(a.fade_out * SR))
    audio[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)[:, None]
    if fo:
        audio[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)[:, None] ** 2
    import soundfile as sf
    sf.write(a.out, audio, SR, subtype="PCM_16")
    wall = time.time() - t0
    print(f"wrote {a.out}: {len(audio) / SR:.1f}s 48 kHz stereo, "
          f"rms {float(np.sqrt((audio ** 2).mean())):.3f}, peak {float(np.abs(audio).max()):.2f}")
    print(f"timing: {wall:.1f}s wall; {gen_sec:.1f}s of music generated in {t_gen:.1f}s "
          f"(LLM {t_gen - t_dec:.1f}s + decoder {t_dec:.1f}s) = {t_gen / gen_sec:.2f} s per "
          f"generated second (RTF); {wall / (len(audio) / SR):.2f} wall s per output second")


if __name__ == "__main__":
    main()
