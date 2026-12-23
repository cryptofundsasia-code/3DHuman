# 3DHuman

**Xưởng tạo hình tiếng Việt do Long Ngo phát triển** trên Google GNM. Mã nguồn được cấp phép Apache 2.0. Đây là dự án độc lập. Phần tài liệu Google gốc được giữ bên dưới.

### GitHub Pages

Trong [Settings → Pages](https://github.com/cryptofundsasia-code/3DHuman/settings/pages), chọn **Deploy from a branch** → **main** → **/docs** → **Save**. Khi quá trình triển khai hoàn tất, mở [3DHuman](https://cryptofundsasia-code.github.io/3DHuman/). Nếu đã chọn **/(root)**, trang gốc sẽ tự chuyển tới `./docs/`. Cấu hình **/docs** chỉ xuất bản nội dung trang web.

### Chạy bản web

Từ thư mục gốc, chạy `python -m http.server 8000 --bind 127.0.0.1 --directory docs` và mở [trang tạo hình](http://127.0.0.1:8000/). Dùng trình duyệt hiện đại có kết nối Internet để tải Three.js, dữ liệu GNM từ Google và MediaPipe Tasks Vision. Trình xem tự chuyển sang Canvas nếu thiếu WebGL. Trang có thể phục vụ tĩnh từ thư mục `docs`.

1. Chọn **Đầu** và tải một ảnh chân dung có sự đồng ý của người trong ảnh. Nhấn **Dựng từ ảnh**. Bản web xử lý tại máy, dùng khoảng cách giữa các mốc MediaPipe để biến dạng đầu GNM trung bình. Kết quả gần đúng, không khôi phục tóc, chi tiết phía sau hay số đo thực. Biểu cảm trong giao diện là các biến dạng hình học do ứng dụng bổ sung.
2. Hoặc dùng **Toàn thân** để chỉnh các khớp và chiều dài xương trên GNM Body Preview. Chế độ này chưa ghép đầu từ ảnh vào cơ thể. Các thay đổi được đặt lại khi chuyển chế độ.
3. Chọn **Xuất mô hình**, nhập chiều cao theo mm. OBJ giữ lưới chi tiết, có thể có biên hở. STL nhị phân dựng vỏ đặc từ hai mặt sâu nhất và gần nhất theo trục trước–sau, cắt ngang cổ ở chế độ Đầu. Kẽ tay, hõm và phần khuất có thể bị lấp. Màu vật liệu và góc camera chỉ dùng để xem. Kiểm tra lưới, kích thước, độ dày, chân đế và giá đỡ trong slicer trước khi in. Không dùng để đo giải phẫu.

### GNM Head Prediction bằng Python

Từ thư mục gốc, trong môi trường Python 3.12 sạch, chạy

```sh
python -m pip install -e ".[predict]"
python studio_server.py
```

Mở [studio trên máy](http://127.0.0.1:8765/), chọn ảnh, chọn **GNM Head Prediction · Python** rồi dựng. Lần đầu cần tải trọng số GNM Head v4, GLR Edge XXS và GMR ViT Large, tổng cộng khoảng 2 GB. Hãy chờ trong khi tải và chạy suy luận. Chỉ dịch vụ cục bộ ở cổng 8765 nhận JPEG thu nhỏ trong bộ nhớ. Dịch vụ không lưu ảnh. Tham số danh tính và biểu cảm được giữ ở tư thế chuẩn để dễ điêu khắc. GitHub Pages chỉ chạy chế độ khớp mốc.

### Nguồn và giấy phép

- [Google GNM](https://github.com/google/GNM) và dữ liệu trình diễn GNM Head, GNM Body của Google, [Apache License 2.0](LICENSE). Giữ bản quyền, thông báo và giấy phép khi phân phối. Bản sửa đổi thay trang chủ bằng studio, giữ trang gốc tại `docs/gnm.html` và bổ sung dịch vụ suy luận dựa trên ví dụ Google. Các trang demo cũ cần bộ media riêng của dự án gốc.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) và [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) được tải qua mạng.
- Giấy phép phần mềm không cấp quyền sử dụng chân dung của người khác.

---

<h1 align="center">GNM: Generative aNthropometric Model and Ecosystem</h1>

<h3 align="center">
  [ <a href="https://google.github.io/GNM/">🌐 Project Webpage</a> ]
</h3>

![GNM Teaser Image](assets/readme/gnm_logo.png)

Welcome to the **GNM Ecosystem** repository. GNM - pronounced as genome
(/ˈdʒiː.noʊm/) in reference to the human genome - strives to be the most
accurate and complete 3D parametric human model.

3D Morphable Models (3DMMs) are widely used across computer vision, computer
graphics, and generative AI for representing human geometry and appearance. GNM
introduces a state-of-the-art family of parametric statistical human models and
its associated perception stack.

Our roadmap includes releasing a comprehensive suite of statistical models
complemented by perception and analysis technology. Our open-source release
currently includes **GNM Shape** (**GNM Head**, our high-fidelity statistical 3D
model of the human head, and a preview of **GNM Body**, our unified 3D model of
the full human body, head, and hands) and **GNM Head Prediction**, our monocular
inference and fitting suite.

The ecosystem is released under the Apache 2.0 permissive license suitable for
both non-commercial and commercial applications.

## News

  - [2026-12-21]: 🧍🏃🧘 We are proud to release a preview of the human body model! Check it out on our [webpage](https://google.github.io/GNM/body/index.html) and start building now with the [GNM Body guide](gnm/shape/README_BODY.md)!
  - [2026-12-17]: ❄️🎄 The GNM Ecosystem keeps growing just in time for the holidays! Say hello to [GNM Prediction](gnm/prediction/README.md), the very first release in our perception stack — explore it and more on our [webpage](https://google.github.io/GNM/)!
  - [2026-07-28]: Official [technical report](https://arxiv.org/abs/2607.23687) for the GNM Head released! 🚀🚀🚀

## GNM Ecosystem Packages

Here we list all the available GNM packages:

| Package | Description | Status | Teaser |
| :---: | :--- | :---: | :---: |
| **[GNM Shape](gnm/shape/README.md)** | Parametric 3D statistical human shape models covering **[GNM Head](gnm/shape/README_HEAD.md)** (head and face geometry with controllable skin, eyeballs, teeth, and tongue, plus semantic parameter sampling) and **[GNM Body (Preview)](gnm/shape/README_BODY.md)** (unified full body, head, and hands geometry with decoupled skeletal and soft-tissue identity, facial expressions, and articulated pose). Includes multi-framework backend support for **NumPy**, **JAX**, **PyTorch**, and **TensorFlow**. <br><br>*Technical report (GNM Head)*: [GNM Head: A Generative aNthropometric Model of the human head](https://arxiv.org/abs/2607.23687) | [![CI Linux](https://github.com/google/gnm/actions/workflows/ci-shape-linux.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/ci-shape-linux.yml)<br>[![CI macOS](https://github.com/google/gnm/actions/workflows/ci-shape-macos.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/ci-shape-macos.yml)<br>[![CI Windows](https://github.com/google/gnm/actions/workflows/ci-shape-windows.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/ci-shape-windows.yml)<br>[![Lint](https://github.com/google/gnm/actions/workflows/lint.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/lint.yml) | ![GNM Head teaser](gnm/shape/assets/readme/gnm_head_teaser.gif)<br>![GNM Body teaser](gnm/shape/assets/readme/gnm_body_demo.gif) |
| **[GNM Head Prediction](gnm/prediction/README.md)** | Inference and optimization suite for the GNM Ecosystem, which converts unconstrained RGB images and monocular video into expressive 3D GNM Head meshes. | [![CI Linux](https://github.com/google/gnm/actions/workflows/ci-prediction-linux.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/ci-prediction-linux.yml)<br>[![CI macOS](https://github.com/google/gnm/actions/workflows/ci-prediction-macos.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/ci-prediction-macos.yml)<br>[![CI Windows](https://github.com/google/gnm/actions/workflows/ci-prediction-windows.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/ci-prediction-windows.yml)<br>[![Lint](https://github.com/google/gnm/actions/workflows/lint.yml/badge.svg)](https://github.com/google/gnm/actions/workflows/lint.yml) | ![GNM Prediction teaser: Input Video to 2D Landmarks, Fitted 3D GNM Head, and OpenXR Character](gnm/prediction/assets/teaser.png) |

## Repository Structure

```text
gnm/
├── gnm/
│   ├── prediction/         # GNM Head Prediction inference and optimization suite
│   └── shape/              # GNM Shape parametric 3D human model library
├── assets/readme/          # Ecosystem documentation assets
├── docs/                   # Project website (GitHub Pages)
├── conftest.py             # Pytest configuration for parsing absl flags
├── CONTRIBUTING.md         # Contribution guidelines
├── LICENSE                 # Apache 2.0 license
├── pyproject.toml          # Root package build & optional dependency configuration
└── README.md               # Ecosystem overview & installation guide
```

## Installation

### 1. Environment

GNM requires **Python 3.12+** (tested with Python 3.12 and 3.13). Before
installing, create and activate a clean virtual environment using your preferred
tool (e.g. mamba/conda, venv, uv, etc.):

```bash
mamba create -n gnm python=3.12
mamba activate gnm
```

### 2. Runtime Prerequisites (LLVM and `ffmpeg`)

GNM Prediction uses Mitsuba for 3D mesh and avatar rendering
(`GNMMeshVisualizer`, `GNMStudioVisualizer`, `OpenXRAvatarVisualizer`, and the
GMR and Fitter examples). By default, Mitsuba runs on Dr.Jit's `llvm_ad_rgb` CPU
backend, which requires LLVM (unless you pass `device=RenderDevice.GPU` on an
NVIDIA CUDA GPU):

*   **Linux:** Nothing special is usually needed; system LLVM (e.g., from
    graphics/Mesa packages) is typically picked up automatically. On minimal or
    headless containers without LLVM, install a packaged LLVM >= 15 (such as
    `sudo apt-get install libllvm18`).
*   **macOS:** Install Homebrew LLVM and point `DRJIT_LIBLLVM_PATH` to
    `libLLVM.dylib`:

    ```bash
    brew install llvm
    export DRJIT_LIBLLVM_PATH="$(brew --prefix llvm)/lib/libLLVM.dylib"
    ```

*   **Windows:** The PyPI `drjit`/`mitsuba` wheels do not bundle `LLVM-C.dll`.
    Install `libllvm-c19` via `mamba`/`conda` (`conda-forge` packages
    `LLVM-C.dll` in `libllvm-c19`, not `libllvm19`, and places it on `PATH` by
    default):

    ```powershell
    mamba install -n gnm -c conda-forge libllvm-c19
    ```

    If needed, set
    `$env:DRJIT_LIBLLVM_PATH = "<env_path>\Library\bin\LLVM-C.dll"`.
    Alternatively, use the official Windows LLVM installer
    (`winget install -e --id LLVM.LLVM`) and set
    `$env:DRJIT_LIBLLVM_PATH = "C:\Program Files\LLVM\bin\LLVM-C.dll"`.
*   **Video I/O:** The video examples use `mediapy`, which requires `ffmpeg` on
    `PATH` (e.g., `brew install ffmpeg` on macOS, `sudo apt-get install ffmpeg`
    on Ubuntu/Debian, or `mamba install -n gnm -c conda-forge ffmpeg` on
    Windows).
*   **Kaggle downloads (optional):** Loading checkpoints with
    `GNMRemoteSource.KAGGLE` requires `pip install kagglehub`.

### 3. Install GNM

Install the full ecosystem using the commands below. If you prefer to install
the independent ecosystem components, please see instructions on their
designated README pages.

```bash
git clone https://github.com/google/gnm.git
cd gnm
pip install -e ".[all]"
```

## Citation
If you use any part of the GNM Ecosystem in your work, please consider citing
the corresponding package. Relevant bibtex entries are listed below as well as
within the individual packages.

**GNM Head**

```bibtex
@article{ploumpis2026gnmhead,
  title={GNM Head: A Generative aNthropometric Model of the human head},
  author={Ploumpis, S. and Bednarik, J. and Zoss, G. and Guseinov, R. and Prasso, L. and Chandran, P. and Boyne, O. and Choutas, V. and Bolkart, T. and Wang, D. and Chai, M. and Qiu, D. and Winberg, S. and Rainer, G. and Bridgeman, L. and Helminger, L. and Collins, E. and Vicini, D. and Riviere, J. and Boetzel, Y. and Koumis, A. and Moschoglou, S. and Busch, J. and Herrera, C. and Still, J. and Ysebert, S. and Lincoln, P. and Escolano, S. O. and Rhemann, C. and Wood, E. and Beeler, T. and Zafeiriou, S.},
  year={2026},
  eprint={2607.23687},
  archivePrefix={arXiv},
  url={https://arxiv.org/abs/2607.23687},
}
```

## Contributing
We'd love to accept your patches and contributions to this project! See
[CONTRIBUTING.md](CONTRIBUTING.md) for more information on how to get started
and how we handle external contributions.

## License
This project is licensed under the Apache License, Version 2.0. See the
[LICENSE](LICENSE) file for details.
