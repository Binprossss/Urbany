import json
import sys
import tempfile
import urllib.request
from pathlib import Path

import pymupdf

URL = "https://transparenciagdl.guadalajara.gob.mx/sites/default/files/GacetaTomoVEjemplar29Octubre20-2026.pdf"
RAIZ = Path(__file__).resolve().parent.parent


def main():
    if len(sys.argv) > 1:
        pdf = Path(sys.argv[1])
    else:
        pdf = Path(tempfile.gettempdir()) / "gaceta-pmdu-2026.pdf"
        if not pdf.exists():
            print("Descargando la gaceta, puede tardar...")
            parcial = pdf.with_suffix(".parcial")
            urllib.request.urlretrieve(URL, parcial)
            parcial.replace(pdf)
    mapas = json.loads((RAIZ / "rag" / "mapas.json").read_text(encoding="utf-8"))
    salida = RAIZ / "img" / "mapas"
    salida.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(pdf) as doc:
        for mapa in mapas:
            pagina = doc[mapa["pagina"] - 1]
            escala = 1000 / pagina.rect.width
            imagen = pagina.get_pixmap(matrix=pymupdf.Matrix(escala, escala))
            imagen.save(salida / f"pag-{mapa['pagina']}.jpg", jpg_quality=80)
            print("Mapa", mapa["mapa"], "listo")


if __name__ == "__main__":
    main()
