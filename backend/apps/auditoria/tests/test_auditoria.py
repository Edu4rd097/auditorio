from apps.auditoria.models import RegistroAuditoria
from apps.auditoria.services import registrar


def test_auditoria_solo_general(api, api_como):
    assert api.get("/api/admin/auditoria/").status_code == 403
    assert api_como("asientos").get("/api/admin/auditoria/").status_code == 403
    assert api_como("vehiculos").get("/api/admin/auditoria/").status_code == 403
    assert api_como("general").get("/api/admin/auditoria/").status_code == 200


def test_listado_paginado_mas_reciente_primero(api_como):
    for i in range(55):
        registrar(None, "accion", f"obj{i}")
    r = api_como("general").get("/api/admin/auditoria/")
    cuerpo = r.json()
    assert cuerpo["count"] == 55 and len(cuerpo["results"]) == 50
    assert cuerpo["results"][0]["objeto"] == "obj54"
    assert set(cuerpo["results"][0]) == {"id", "usuario", "accion", "objeto", "ip", "detalle", "fecha"}


def test_registrar_ip_ignora_forwarded_for(rf, admin_factory):
    req = rf.get("/", REMOTE_ADDR="10.1.2.3", HTTP_X_FORWARDED_FOR="9.9.9.9")
    req.user = admin_factory("u", "general")
    reg = registrar(req, "x", "o", {"a": 1})
    assert reg.ip == "10.1.2.3" and reg.usuario == req.user and reg.detalle == {"a": 1}


def test_registrar_sin_request(db):
    reg = registrar(None, "correo_fallido", "G-1")
    assert reg.usuario is None and reg.ip is None and reg.objeto == "G-1"
    assert RegistroAuditoria.objects.count() == 1


def test_registrar_ip_num_proxies_0_ignora_forwarded_for(rf, settings, db):
    req = rf.get("/", REMOTE_ADDR="10.1.2.3", HTTP_X_FORWARDED_FOR="9.9.9.9")
    assert registrar(req, "x").ip == "10.1.2.3"


def test_registrar_ip_num_proxies_1_usa_forwarded_for(rf, settings, db):
    settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "NUM_PROXIES": 1}
    req = rf.get("/", REMOTE_ADDR="10.1.2.3", HTTP_X_FORWARDED_FOR="8.8.8.8, 9.9.9.9")
    assert registrar(req, "x").ip == "9.9.9.9"


def test_listado_sin_cache(api_como):
    assert api_como("general").get("/api/admin/auditoria/")["Cache-Control"] == "no-store"
