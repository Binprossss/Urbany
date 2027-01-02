import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "herramientas"))
import generar_imagenes_planes as ip


class LaminaE3(unittest.TestCase):
    def test_elige_la_lamina_e3_aunque_no_sea_la_ultima(self):
        paginas = [(1, "E3 ZONIFICACION SECUNDARIA", False),
                   (2, "E3 ZONIFICACION SECUNDARIA", True),
                   (3, "E4 UTILIZACION DEL SUELO", True)]
        self.assertEqual(ip.laminas_e3(paginas), [2])

    def test_sin_etiqueta_e3_no_hay_lamina(self):
        self.assertEqual(ip.laminas_e3([(1, "E2 ZONIFICACION SECUNDARIA", True), (2, "", True)]), [])


if __name__ == "__main__":
    unittest.main()
