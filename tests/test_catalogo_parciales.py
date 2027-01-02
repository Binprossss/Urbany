"""Validación estructural del catálogo de páginas de planes parciales."""
import json
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
CATALOGO = ROOT / "rag" / "parciales-paginas.json"


def cargar():
    return json.loads(CATALOGO.read_text(encoding="utf-8"))


def test_catalogo_tiene_registros_unicos_y_campos_validos():
    datos = cargar()
    assert len(datos) == 53
    claves = [(x["distrito"], x["sub"]) for x in datos]
    assert len(claves) == len(set(claves))
    assert all(1 <= int(d) <= 7 and int(s) >= 1 for d, s in claves)
    for item in datos:
        assert item["zonificacion"] > 0
        assert item.get("matriz_usos") is None or item["matriz_usos"] > 0
        assert isinstance(item.get("laminas", []), list)
        assert all(isinstance(p, int) and p > 0 for p in item.get("laminas", []))


def test_catalogo_solo_contiene_urls_oficiales_https():
    for item in cargar():
        url = urlparse(item["url"])
        assert url.scheme == "https"
        assert url.hostname == "transparenciagdl.guadalajara.gob.mx"
        assert url.path.lower().endswith(".pdf")


def test_claves_de_distrito_y_subdistrito_no_se_repiten():
    claves = {(x["distrito"], x["sub"]) for x in cargar()}
    assert (1, 1) in claves
    assert (2, 1) in claves
    assert (7, 10) in claves
