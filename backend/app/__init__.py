"""Argus backend package: CV pipeline, meta-model and review API.

Native-runtime guard (runs first, for the app, scripts and tests alike)
-----------------------------------------------------------------------
PyTorch and LightGBM each ship their **own copy** of the OpenMP runtime
(`libomp.dylib`) on macOS. Two OpenMP runtimes in one process segfault
(exit 139) as soon as both create worker-thread pools. LightGBM creates one
even when *loading* a saved model, because it defaults to "all cores".

The fix, in order:
1. `OMP_NUM_THREADS=1` before any native library loads: every OpenMP
   runtime now defaults to a single thread, so LightGBM never starts a pool.
2. Import torch first, so its runtime initialises before LightGBM's.
3. Give torch its threads back explicitly (`torch.set_num_threads`), which
   affects only torch's own runtime.

The meta-model works on tiny tables (one image row at a time), so LightGBM
loses nothing by being single-threaded.
"""

import os

os.environ.setdefault("OMP_NUM_THREADS", "1")  # must precede the torch import

import torch  # noqa: E402  (import order is the point of this module)

TORCH_THREADS = min(4, os.cpu_count() or 1)
torch.set_num_threads(TORCH_THREADS)
