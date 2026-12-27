"""Describe cada mapa del Programa Municipal 2026 con un modelo de visión en tu GPU (Ollama).

Uso:
  ollama pull qwen2.5vl:7b
  pip install pymupdf
  python herramientas/describir_mapas.py --pdf ruta\\al\\programa.pdf

Escribe las descripciones en rag/mapas.json con "revisado": false. URBIN no las muestra
hasta que compares cada una con su mapa, la corrijas y cambies a "revisado": true.
"""
import argparse
import base64
import json
import sys
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MAPAS = RAIZ / "rag" / "mapas.json"
INSTRUCCION = (
    "Esta página es el mapa «{titulo}» del programa de desarrollo urbano de Guadalajara. "
    "Describe en español, en máximo 4 frases, qué muestra y qué significan los colores de la leyenda. "
    "Usa solo lo que se lee en la imagen. Si algo no se alcanza a leer, dilo; no lo inventes."
)


def pedir(base, ruta, cuerpo=None):
    datos = None if cuerpo is None else json.dumps(cuerpo).encode()
    req = urllib.request.Request(base + ruta, datos, {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.load(r)


def describir(mapas, imagen_de, base, modelo, guardar=lambda: None, rehacer=False):
    """Rellena las descripciones que faltan. Nunca toca una ya revisada."""
    for m in mapas:
        if m["revisado"] or (m["descripcion"] and not rehacer):
            continue
        r = pedir(base, "/api/generate", {
            "model": modelo, "stream": False, "options": {"temperature": 0},
            "prompt": INSTRUCCION.format(titulo=m["titulo"]),
            "images": [base64.b64encode(imagen_de(m["pagina"])).decode()],
        })
        m["descripcion"] = " ".join(r.get("response", "").split())
        print(f"Mapa {m['mapa']} (pág. {m['pagina']}): {m['descripcion']}\n")
        guardar()
    return mapas


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pdf", required=True, help="PDF oficial del programa")
    ap.add_argument("--modelo", default="qwen2.5vl:7b")
    ap.add_argument("--ollama", default="http://127.0.0.1:11434")
    ap.add_argument("--rehacer", action="store_true", help="repite las descripciones sin revisar")
    a = ap.parse_args()
    try:
        import fitz  # PyMuPDF
    except ImportError:
        sys.exit("Falta PyMuPDF: pip install pymupdf")
    pdf = fitz.open(a.pdf)
    mapas = json.loads(MAPAS.read_text(encoding="utf-8"))
    if pdf.page_count < max(m["pagina"] for m in mapas):
        sys.exit(f"El PDF tiene {pdf.page_count} páginas; no parece el programa completo.")

    def imagen_de(pagina):
        p = pdf[pagina - 1]
        esc = min(1800 / max(p.rect.width, p.rect.height), 4)
        return p.get_pixmap(matrix=fitz.Matrix(esc, esc)).tobytes("png")

    def guardar():
        MAPAS.write_text(json.dumps(mapas, ensure_ascii=False, indent=1), encoding="utf-8")

    describir(mapas, imagen_de, a.ollama, a.modelo, guardar, a.rehacer)
    cargados = pedir(a.ollama, "/api/ps").get("models", [])
    if cargados and not any(m.get("size_vram") for m in cargados):
        print("Aviso: el modelo corrió en CPU, no en la GPU.")
    print("Listo. Revisa rag/mapas.json y marca \"revisado\": true en las que estén bien.")


if __name__ == "__main__":
    main()
