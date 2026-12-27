import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "herramientas"))
import describir_mapas as d  # noqa: E402


def test_describe_lo_que_falta_y_respeta_lo_revisado(monkeypatch):
    enviados = []
    monkeypatch.setattr(d, "pedir", lambda base, ruta, cuerpo=None: enviados.append(cuerpo) or {"response": "Zonas\n por color."})
    mapas = [
        {"mapa": "10.8", "titulo": "Zonificación", "pagina": 733, "descripcion": "", "revisado": False},
        {"mapa": "10.7", "titulo": "Áreas", "pagina": 726, "descripcion": "ya corregida", "revisado": True},
    ]
    d.describir(mapas, lambda pagina: b"png", "http://x", "m", rehacer=True)
    assert mapas[0]["descripcion"] == "Zonas por color." and mapas[0]["revisado"] is False
    assert mapas[1]["descripcion"] == "ya corregida"
    assert len(enviados) == 1 and enviados[0]["images"]
