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


def test_throttle_login(api, db):
    from rest_framework.throttling import ScopedRateThrottle
    original = ScopedRateThrottle.THROTTLE_RATES
    ScopedRateThrottle.THROTTLE_RATES = {**original, "login": "2/min"}
    try:
        codigos = [api.post("/api/auth/login/", {"usuario": "x", "contrasena": "y"}).status_code
                   for _ in range(3)]
    finally:
        ScopedRateThrottle.THROTTLE_RATES = original
    assert codigos == [400, 400, 429]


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
