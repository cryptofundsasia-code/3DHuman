# Copyright 2026 Long Ngo
# Adapted from Google LLC's gnm/prediction/examples/run_gmr_on_image.py.
# Apache-2.0. GNM uses memory. Optional TripoSR uses a temporary directory.
"""Run with Python 3.12+ after installing .[predict]."""

from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Lock
import traceback
import json
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

PORT = 8765
LOCK = Lock()
ROOT = Path(__file__).resolve().parent / "docs"


@lru_cache(maxsize=1)
def models():
    from gnm.prediction.models import catalog
    from gnm.prediction.predictors import gmr, landmarks
    from gnm.prediction.predictors.detectors import iterative_detector
    from gnm.shape import gnm_numpy

    options = dict(version=gnm_numpy.GNMMajorVersion.V4,
                   variant=gnm_numpy.GNMVariant.HEAD)
    glr = landmarks.LandmarkModel.from_remote(
        **options, preset=catalog.LandmarkModelPreset.EDGE_XXS)
    regressor = gmr.GMRModel.from_remote(
        **options, signature="inference_with_camera_to_image")
    return (iterative_detector.IterativeDetector(model=glr), regressor,
            gnm_numpy.GNM.from_remote(**options))


def predict(data):
    from gnm.prediction.predictors.core import camera

    with Image.open(BytesIO(data), formats=["JPEG"]) as im:
        width, height = im.size
        if max(width, height) > 1500:
            raise ValueError("Image too large")
        rgb = np.asarray(im.convert("RGB"), dtype=np.uint8)
    detector, regressor, head = models()
    boxes = detector.predict_from_image(rgb)
    if len(boxes) != 1:
        raise ValueError("Expected one face")
    roi = regressor.roi_from_box(boxes[0])
    intrinsics = camera.PinholeIntrinsics.from_image_sizes([(width, height)])
    result = regressor.predict_from_rois(
        [rgb], [roi], camera_to_image=intrinsics.crop([roi]))
    vertices = head(identity=result.identity[0], expression=result.expression[0])
    if vertices.shape != (17821, 3) or not np.isfinite(vertices).all():
        raise ValueError(f"Unexpected mesh {vertices.shape}")
    return np.asarray(vertices, dtype="<f4").tobytes()


# TripoSR may run in an isolated interpreter with its own PyTorch dependencies.
TRIPO = Path(os.environ["TRIPOSR_DIR"]).resolve() if os.getenv("TRIPOSR_DIR") else None
TRIPO_READY = bool(TRIPO and (TRIPO / "run.py").is_file())


def pack_statue(mesh):
    """Transfer a Z-up TripoSR mesh as Y-up geometry and linear vertex colors."""
    vertices = np.asarray(mesh.vertices, dtype="<f4")
    faces = np.asarray(mesh.faces, dtype="<u4")
    if (not len(vertices) or len(vertices) > 1500000 or not len(faces)
            or faces.max() >= len(vertices) or not np.isfinite(vertices).all()):
        raise ValueError("Invalid mesh")
    color = np.asarray(mesh.visual.vertex_colors[:, :3], dtype=np.float32) / 255
    color = np.where(color <= .04045, color / 12.92, ((color + .055) / 1.055) ** 2.4)
    vertices = vertices[:, [0, 2, 1]].copy()
    vertices[:, 2] *= -1
    return b"".join((struct.pack("<II", len(vertices), len(faces)),
                     vertices.tobytes(), color.astype("<f4").tobytes(), faces.tobytes()))


def generate_statue(data):
    import trimesh
    if not TRIPO_READY:
        raise RuntimeError("Set TRIPOSR_DIR")
    with tempfile.TemporaryDirectory(prefix="3dhuman-") as tmp:
        image = Path(tmp) / "portrait.png"
        with Image.open(BytesIO(data), formats=["JPEG"]) as im:
            if max(im.size) > 1500:
                raise ValueError("Image too large")
            im.convert("RGB").save(image)
        subprocess.run([os.environ.get("TRIPOSR_PYTHON") or sys.executable,
                        str(TRIPO / "run.py"), str(image), "--output-dir", tmp,
                        "--model-save-format", "obj", "--mc-resolution", "256"],
                       cwd=TRIPO, check=True, timeout=1800)
        result = trimesh.load(Path(tmp) / "0" / "mesh.obj", force="mesh")
        return pack_statue(result)


class Studio(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def reply(self, payload, mime):
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path == "/api/gnm":
            return self.reply(json.dumps({"ready": True, "tripo": TRIPO_READY}).encode(),
                              "application/json")
        return super().do_GET()

    def do_POST(self):
        host = self.headers.get("Host")
        if (self.path not in ("/api/gnm", "/api/tripo") or
                host not in (f"127.0.0.1:{PORT}", f"localhost:{PORT}") or
                self.headers.get("Origin") != f"http://{host}" or
                self.headers.get("Content-Type") != "image/jpeg"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 15 * 1024**2:
                return self.send_error(413)
            data = self.rfile.read(size)
            with LOCK:
                payload = generate_statue(data) if self.path == "/api/tripo" else predict(data)
        except Exception:
            traceback.print_exc()
            return self.send_error(422)
        return self.reply(payload, "application/octet-stream")


if __name__ == "__main__":
    print(f"3DHuman • http://127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Studio).serve_forever()
