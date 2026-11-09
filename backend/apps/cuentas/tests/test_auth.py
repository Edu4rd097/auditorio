import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import CommandError
from rest_framework.test import APIClient

from apps.auditoria.models import RegistroAuditoria
from apps.cuentas.permisos import requiere


def permisos_de(nombre_grupo):
    g = Group.objects.get(name=nombre_grupo)
    return set(g.permissions.filter(content_type__app_label="cuentas").values_list("codename", flat=True))


def test_matriz_de_roles(db):
    assert permisos_de("Administrador de Vehículos") == {"ver_vehiculos"}
    assert "ver_vehiculos" not in permisos_de("Administrador de Asientos y Estadísticas")
    assert permisos_de("Administrador de Asientos y Estadísticas") == {
        "ver_asientos", "ver_asistentes", "ver_estadisticas"}
    assert len(permisos_de("Administrador General")) == 7


def test_login_y_yo(api, admin_factory):
    admin_factory("vehi", "vehiculos", contrasena="Prueba-123456")
    r = api.post("/api/auth/login/", {"usuario": "vehi", "contrasena": "Prueba-123456"})
    assert r.status_code == 200
    assert r.json() == {"usuario": "vehi", "rol": "Administrador de Vehículos", "permisos": ["ver_vehiculos"]}
    assert api.get("/api/auth/yo/").json()["permisos"] == ["ver_vehiculos"]


def test_yo_sin_sesion_403(api):
    assert api.get("/api/auth/yo/").status_code == 403


def test_login_incorrecto_400_y_bitacora(api, admin_factory):
    admin_factory("vehi", "vehiculos")
    r = api.post("/api/auth/login/", {"usuario": "vehi", "contrasena": "mala"})
    assert r.status_code == 400
    assert r.json() == {"detalle": "Usuario o contraseña incorrectos."}
    reg = RegistroAuditoria.objects.get(accion="login_fallido")
    assert reg.detalle == {"usuario": "vehi"}


def test_login_usuario_inactivo(api, admin_factory):
    u = admin_factory("inact", "general")
    u.is_active = False
    u.save()
    r = api.post("/api/auth/login/", {"usuario": "inact", "contrasena": "Prueba-123456"})
    assert r.status_code == 400
    assert r.json()["detalle"] == "Usuario o contraseña incorrectos."


def test_login_con_csrf_obligatorio(admin_factory):
    admin_factory("vehi", "vehiculos")
    c = APIClient(enforce_csrf_checks=True)
    datos = {"usuario": "vehi", "contrasena": "Prueba-123456"}
    assert c.post("/api/auth/login/", datos).status_code == 403  # sin token
    assert c.get("/api/auth/csrf/").status_code == 200
    token = c.cookies["XSRF-TOKEN"].value
    r = c.post("/api/auth/login/", datos, HTTP_X_XSRF_TOKEN=token)
    assert r.status_code == 200


def test_login_queda_en_bitacora(api, admin_factory):
    admin_factory("vehi", "vehiculos")
    api.post("/api/auth/login/", {"usuario": "vehi", "contrasena": "Prueba-123456"})
    reg = RegistroAuditoria.objects.get(accion="login")
    assert reg.usuario.username == "vehi"


def test_logout(api, admin_factory):
    admin_factory("vehi", "vehiculos")
    assert api.post("/api/auth/logout/").status_code == 403
    api.post("/api/auth/login/", {"usuario": "vehi", "contrasena": "Prueba-123456"})
    assert api.post("/api/auth/logout/").status_code == 204
    assert api.get("/api/auth/yo/").status_code == 403
    assert RegistroAuditoria.objects.filter(accion="logout").count() == 1


def _limitar_login(monkeypatch, tasa="2/min"):
    from rest_framework.throttling import ScopedRateThrottle
    monkeypatch.setattr(ScopedRateThrottle, "THROTTLE_RATES",
                        {**ScopedRateThrottle.THROTTLE_RATES, "login": tasa})


def test_throttle_login(api, db, monkeypatch):
    _limitar_login(monkeypatch)
    codigos = [api.post("/api/auth/login/", {"usuario": "x", "contrasena": "y"}).status_code
               for _ in range(3)]
    assert codigos == [400, 400, 429]


def test_throttle_login_ignora_x_forwarded_for(api, db, monkeypatch):
    _limitar_login(monkeypatch)
    codigos = [api.post("/api/auth/login/", {"usuario": "x", "contrasena": "y"},
                        HTTP_X_FORWARDED_FOR=f"1.2.3.{n}").status_code for n in range(3)]
    assert codigos == [400, 400, 429]


def test_login_cuerpo_no_objeto_400(api, db):
    r = api.post("/api/auth/login/", ["a", "b"], format="json")
    assert r.status_code == 400


def test_login_fallido_recorta_usuario(api, db):
    api.post("/api/auth/login/", {"usuario": "u" * 500, "contrasena": "y"})
    assert len(RegistroAuditoria.objects.get(accion="login_fallido").detalle["usuario"]) == 150


def test_superusuario_tiene_todo(api, django_user_model):
    django_user_model.objects.create_superuser("root", password="Prueba-123456")
    api.post("/api/auth/login/", {"usuario": "root", "contrasena": "Prueba-123456"})
    cuerpo = api.get("/api/auth/yo/").json()
    assert cuerpo["rol"] == "Administrador General" and len(cuerpo["permisos"]) == 7


def test_requiere(rf, admin_factory):
    from django.contrib.auth.models import AnonymousUser
    P = requiere("ver_vehiculos")()
    req = rf.get("/")
    req.user = AnonymousUser()
    assert not P.has_permission(req, None)
    req.user = admin_factory("v", "vehiculos")
    assert P.has_permission(req, None)
    assert not requiere("ver_vehiculos", "ver_auditoria")().has_permission(req, None)
    req.user.is_active = False
    assert not P.has_permission(req, None)


def test_crear_admin(db, monkeypatch, django_user_model):
    monkeypatch.setenv("AUDITORIO_ADMIN_PASSWORD", "Prueba-123456-xyz")
    call_command("crear_admin", "--usuario", "nuevo", "--rol", "asientos")
    u = django_user_model.objects.get(username="nuevo")
    assert not u.is_staff and u.groups.get().name == "Administrador de Asientos y Estadísticas"
    assert u.check_password("Prueba-123456-xyz")
    with pytest.raises(CommandError):
        call_command("crear_admin", "--usuario", "nuevo", "--rol", "asientos")
    monkeypatch.setenv("AUDITORIO_ADMIN_PASSWORD", "123")
    with pytest.raises(CommandError):
        call_command("crear_admin", "--usuario", "otro", "--rol", "general")


def test_requiere_exige_codenames_validos():
    from django.core.exceptions import ImproperlyConfigured
    with pytest.raises(ImproperlyConfigured):
        requiere()
    with pytest.raises(ImproperlyConfigured):
        requiere("ver_vehiculos", "inexistente")


def test_crear_admin_pide_contrasena_por_consola(db, monkeypatch, django_user_model):
    monkeypatch.delenv("AUDITORIO_ADMIN_PASSWORD", raising=False)
    respuestas = iter(["Prueba-123456-xyz", "Prueba-123456-xyz"])
    monkeypatch.setattr("apps.cuentas.management.commands.crear_admin.getpass", lambda *_: next(respuestas))
    call_command("crear_admin", "--usuario", "consola", "--rol", "vehiculos")
    assert django_user_model.objects.get(username="consola").check_password("Prueba-123456-xyz")


def test_crear_admin_contrasenas_distintas(db, monkeypatch, django_user_model):
    monkeypatch.delenv("AUDITORIO_ADMIN_PASSWORD", raising=False)
    respuestas = iter(["Prueba-123456-xyz", "Otra-123456-abc"])
    monkeypatch.setattr("apps.cuentas.management.commands.crear_admin.getpass", lambda *_: next(respuestas))
    with pytest.raises(CommandError):
        call_command("crear_admin", "--usuario", "consola", "--rol", "vehiculos")
    assert not django_user_model.objects.filter(username="consola").exists()
