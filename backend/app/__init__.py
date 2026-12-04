"""Argus backend package: CV pipeline, meta-model and review API.

Import-order guard (macOS): PyTorch and LightGBM each link an OpenMP runtime
(`libomp.dylib`). If LightGBM loads first, torch binds to the wrong runtime
and segfaults (exit 139) during inference. Importing torch here, the first
module of every `app.*` import, makes torch's runtime load first for the
app, scripts and tests alike. The second half of the fix is LightGBM's
`n_jobs=1` (see app/meta/train.py).
"""

import torch  # noqa: F401  (side-effect import, see docstring)
