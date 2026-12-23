"""Test the optional Python companion without requesting quotes."""

from pathlib import Path
import sys
from streamlit.testing.v1 import AppTest

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
at = AppTest.from_file(str(root / "research.py"), default_timeout=90).run()
assert not at.exception, at.exception
print("Widgets", [(s.label, s.value) for s in at.radio])
print("Selectors", [(s.label, s.value) for s in at.selectbox])
at.radio[1].set_value("5 Years").run()
assert not at.exception, at.exception
at.checkbox[0].check().run()
assert not at.exception, at.exception
for b in ["Axis_Bank", "HDFC_Bank", "RBL_Bank", "IDFC_First_Bank"]:
    at.selectbox[0].select(b)
    at.selectbox[1].select(b)
    at.run()
    assert not at.exception, at.exception
print("Python dashboard passed")
