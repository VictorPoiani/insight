"""
Molduras ilustradas em 3D. Uso:
  blender -b -P scripts/nitro-blender/frame3d/frame3d.py -- <moldura> <saida> [tamanho=512] [quadros=24] [--still]
Cada moldura é uma função registrada em BUILDERS (módulos bichos, atelie, brasil, extras).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from registry import BUILDERS
import bichos, atelie, brasil, extras  # noqa: F401 (registram as molduras)

name, out, size, frames, still = kit.args()
kit.setup(out, size, frames)
BUILDERS[name]()
kit.finish(still)
