"""Pruebas de session_id y /conexion. Ejecutar: python -m pytest tests/test_session_conexion.py (requiere fastapi, httpx)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
import iniciar_urbanbuild as m

c = TestClient(m.app)

def test_resolver_session_id():
    class R: headers = {"x-session-id": "s_1-a;DROP"}
    assert m.resolver_session_id(None, None) == "default"
    assert m.resolver_session_id(R(), None) == "s_1-aDROP"
    assert m.resolver_session_id(R(), "abc_9") == "abc_9"
    assert len(m.resolver_session_id(None, "x" * 100)) == 64

def test_health_y_reset():
    assert c.get("/api/ub-health").json()["session_id"] == m.ENGINE_SESSION_ID
    m.live_sessions["zz1"] = {"frames": 9, "conteo": {}, "last_seen": m.time.time()}
    r = c.post("/api/ub-live_reset", json={"session_id": "zz1"}).json()
    assert r["session_id"] == "zz1" and r["invalidada"] is True
    assert "zz1" not in m.live_sessions
    assert c.post("/api/ub-live_reset", headers={"X-Session-ID": "hh"}).json()["session_id"] == "hh"

def test_conexion_local_y_bloqueada_por_tunel():
    m.TUNEL_URL["url"] = "https://demo.trycloudflare.com"
    local = TestClient(m.app, base_url="http://127.0.0.1:8000", client=("127.0.0.1", 5000))
    d = local.get("/conexion").json()
    assert d["tunnel_url"] == "https://demo.trycloudflare.com" and d["session_id"] == m.ENGINE_SESSION_ID
    assert "clave" in d
    assert local.get("/conexion", headers={"cf-ray": "1"}).status_code == 404
    assert c.get("/conexion").status_code == 404


def test_sesion_expira_por_inactividad(monkeypatch):
    monkeypatch.setattr(m, "SESSION_IDLE_SECONDS", 60)
    m.live_sessions["vieja"] = {"frames": 1, "conteo": {}, "last_seen": m.time.time() - 120}
    assert m.limpiar_sesiones_expiradas() == 1
    assert "vieja" not in m.live_sessions


def test_variables_panel(tmp_path, monkeypatch):
    monkeypatch.setattr(m, "ENV_FILE", tmp_path / ".urbin_env")
    monkeypatch.delenv("URBIN_ADMIN_CLAVE", raising=False)
    monkeypatch.setenv("MONGODB_URI", "mongodb+srv://u:p@c.mongodb.net/x")
    m._preparar_variables_panel()
    primera = m.os.environ["URBIN_ADMIN_CLAVE"]
    assert len(primera) >= 24 and primera in m.ENV_FILE.read_text()
    monkeypatch.delenv("URBIN_ADMIN_CLAVE")
    m._preparar_variables_panel()
    assert m.os.environ["URBIN_ADMIN_CLAVE"] == primera


def test_normalizar_mongo():
    cmd = 'mongosh "mongodb+srv://urbanbuild.iqjgobg.mongodb.net/" --apiVersion 1 --username urbanbuild_app'
    uri = m._normalizar_mongo(cmd, lambda u: "p@ss/1")
    assert uri == "mongodb+srv://urbanbuild_app:p%40ss%2F1@urbanbuild.iqjgobg.mongodb.net/?retryWrites=true&w=majority"
    assert m._normalizar_mongo(cmd, None) is None
    assert m._normalizar_mongo("mongodb+srv://u:p@h.mongodb.net/x?a=b") == "mongodb+srv://u:p@h.mongodb.net/x?a=b"
    assert m._normalizar_mongo("hola") is None


def test_qwen_default_es_perfil_9b():
    assert m.LLM_MODEL == "qwen3.5:9b-q4_K_M"
    assert m.LLM_NUM_CTX == 4096

def test_origen_externo_rechazado():
    respuesta = c.get("/api/ub-health", headers={"Origin": "https://origen-no-confiable.example"})
    assert respuesta.status_code == 403


def test_autenticacion_del_tunel(monkeypatch):
    monkeypatch.setenv("PIMUS_API_KEY", "clave-prueba-segura-de-32-caracteres")
    url = "/api/ub-health"
    cabeceras = {"cf-ray": "prueba"}
    assert c.get(url, headers=cabeceras).status_code == 401
    assert c.get(url, headers={**cabeceras, "x-api-key": "incorrecta"}).status_code == 401
    ok = c.get(url, headers={**cabeceras, "x-api-key": "clave-prueba-segura-de-32-caracteres"})
    assert ok.status_code == 200
