import json
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

import pymupdf

LISTADO = "https://transparencia.guadalajara.gob.mx/gacetamunicipal2018"
BASE = "https://transparenciagdl.guadalajara.gob.mx/sites/default/files/"
RAIZ = Path(__file__).resolve().parent.parent


def normal(texto):
    sin = "".join(c for c in unicodedata.normalize("NFD", texto) if not unicodedata.combining(c))
    return " ".join(sin.upper().split())


def pedir(url):
    peticion = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(peticion, timeout=300) as respuesta:
        return respuesta.read()


def enlaces_del_listado():
    try:
        html = pedir(LISTADO).decode("utf-8", "replace")
    except Exception as error:
        print("No se pudo abrir el listado:", error)
        return {}
    enlaces = {}
    for href in re.findall(r'href="([^"]+\.pdf)"', html, re.I):
        url = urllib.parse.urljoin(LISTADO, href)
        enlaces[urllib.parse.unquote(url.rsplit("/", 1)[-1]).lower()] = url
    return enlaces


def obtener_pdf(nombre, carpeta, enlaces):
    destino = carpeta / nombre
    if destino.exists():
        return destino, enlaces.get(nombre.lower(), BASE + nombre)
    url = enlaces.get(nombre.lower(), BASE + nombre)
    datos = pedir(url)
    if not datos.startswith(b"%PDF"):
        raise ValueError("la descarga no es un PDF: " + url)
    destino.write_bytes(datos)
    return destino, url


def buscar_pagina(textos, propuesta, frase):
    orden = sorted(range(len(textos)), key=lambda i: abs(i + 1 - propuesta))
    for i in orden:
        if i > 15 and frase in textos[i]:
            return i + 1
    return None


def es_del_plan(textos, distrito, sub):
    portada = " ".join(textos[:8])
    patron = rf"DISTRITO URBANO (?:ZONA )?\W?{distrito}\b.{{0,60}}?SUBDISTRITO URBANO 0?{sub}\b"
    return re.search(patron, portada) is not None


def laminas_e3(paginas):
    return [numero for numero, texto, grande in paginas
            if grande and "ZONIFICACION SECUNDARIA" in texto and re.search(r"\bE ?3\b", texto)][-1:]


def guardar_imagen(pagina, ruta):
    escala = 1000 / pagina.rect.width
    imagen = pagina.get_pixmap(matrix=pymupdf.Matrix(escala, escala))
    imagen.save(ruta, jpg_quality=70)


def main():
    carpeta = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "gacetas-2018"
    carpeta.mkdir(parents=True, exist_ok=True)
    salida = RAIZ / "img" / "planes"
    salida.mkdir(parents=True, exist_ok=True)
    planes = json.loads((RAIZ / "rag" / "parciales-gacetas.json").read_text(encoding="utf-8"))
    enlaces = enlaces_del_listado()
    verificados, fallos = [], []
    for plan in planes:
        etiqueta = f"Distrito {plan['distrito']}, subdistrito {plan['sub']}"
        try:
            pdf, url = obtener_pdf(plan["gaceta"], carpeta, enlaces)
            with pymupdf.open(pdf) as doc:
                textos = [normal(p.get_text()) for p in doc]
                if not es_del_plan(textos, plan["distrito"], plan["sub"]):
                    raise ValueError("la portada no corresponde a este plan")
                zona = buscar_pagina(textos, plan["zonificacion"], "REGLAS PARA LA ZONIFICACION SECUNDARIA")
                if zona is None:
                    raise ValueError("no se encontró la zonificación secundaria")
                matriz = buscar_pagina(textos, plan["matriz_usos"], "HABITACIONAL 1 (H1) HABITACIONAL 2")
                laminas = laminas_e3([(i + 1, textos[i], max(p.rect.width, p.rect.height) > 1100)
                                      for i, p in enumerate(doc)])
                base = pdf.stem
                for numero in filter(None, [zona, matriz, *laminas]):
                    guardar_imagen(doc[numero - 1], salida / f"{base}-{numero}.jpg")
        except Exception as error:
            fallos.append(etiqueta)
            print(etiqueta, "FALLÓ:", error)
            continue
        verificados.append({"distrito": plan["distrito"], "sub": plan["sub"], "url": url,
                            "zonificacion": zona, "matriz_usos": matriz, "laminas": laminas})
        print(etiqueta, "listo: página", zona, "láminas", laminas or "ninguna")
    texto = json.dumps(verificados, ensure_ascii=False, indent=1) + "\n"
    (RAIZ / "rag" / "parciales-paginas.json").write_text(texto, encoding="utf-8")
    print(len(verificados), "planes confirmados,", len(fallos), "sin confirmar")


if __name__ == "__main__":
    main()
