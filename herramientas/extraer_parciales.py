"""Saca el texto de los zips de planes parciales para que URBIN los pueda cargar.

Uso:
    1. Descarga de Drive los zips "Plan parcial Zona ... .zip" y déjalos junto a este archivo.
    2. pip install pypdf
    3. python extraer_parciales.py

Crea un zip pequeño (solo texto) por cada zona dentro de la carpeta "textos-listos".
"""
import io
import pathlib
import re
import unicodedata
import zipfile

from pypdf import PdfReader

AQUI = pathlib.Path(__file__).resolve().parent
SALIDA = AQUI / "textos-listos"


def nombre_corto(nombre):
    sin_acentos = unicodedata.normalize("NFD", nombre).encode("ascii", "ignore").decode()
    sin_acentos = re.sub(r"(?i)plan parcial zona \d+", "", sin_acentos)
    return re.sub(r"[^a-z0-9]+", "-", sin_acentos.lower()).strip("-")


def main():
    zips = sorted(AQUI.glob("Plan parcial*.zip"))
    if not zips:
        print("No encontré ningún 'Plan parcial ... .zip' junto a este archivo.")
        return
    SALIDA.mkdir(exist_ok=True)
    for ruta in zips:
        destino = SALIDA / f"planes-parciales-{nombre_corto(ruta.stem)}.zip"
        total = 0
        with zipfile.ZipFile(ruta) as origen, zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as nuevo:
            for interno in sorted(origen.namelist()):
                if not interno.lower().endswith(".pdf"):
                    continue
                try:
                    paginas = PdfReader(io.BytesIO(origen.read(interno))).pages
                    texto = "\f".join(p.extract_text() or "" for p in paginas)
                except Exception as error:
                    print(f"  No pude leer {interno}: {error}")
                    continue
                total += 1
                nuevo.writestr(f"{total:03d}_{pathlib.PurePosixPath(interno).stem}.txt", texto)
        print(f"{ruta.name}: {total} PDF -> {destino.name} ({destino.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
