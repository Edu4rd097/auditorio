from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.auditoria.models import RegistroAuditoria
from apps.registros.models import AsistenteGeneral
from apps.registros.utils import hash_token


def test_sin_sesion_403(api):
    assert api.get("/api/admin/asientos/").status_code == 403
    assert api.get("/api/admin/registros/generales/").status_code == 403


def test_admin_vehiculos_no_ve_asientos(api_como):
    assert api_como("vehiculos").get("/api/admin/asientos/").status_code == 403
    assert api_como("vehiculos").get("/api/admin/registros/generales/").status_code == 403


def test_admin_asientos_ve_ocupacion(api_como, general_factory):
    g, _ = general_factory()
    r = api_como("asientos").get("/api/admin/asientos/")
    assert r.status_code == 200
    assert r["Cache-Control"] == "no-store"
    datos = r.json()
    assert len(datos) == 1125
    assert [a["numero"] for a in datos] == sorted(a["numero"] for a in datos)
    fila = next(a for a in datos if a["numero"] == g.asiento.numero)
    assert fila["ocupado"] and fila["registro"]["nombre_completo"] == g.nombre_completo
    assert fila["registro"]["folio"] == g.folio and fila["registro"]["tipo"] == "GENERAL"
    assert fila["registro"]["telefono"] == g.telefono
    libre = next(a for a in datos if not a["ocupado"])
    assert libre["registro"] is None


def test_admin_asientos_ve_especial(api_como, especial_factory):
    e, _ = especial_factory()
    fila = next(a for a in api_como("asientos").get("/api/admin/asientos/").json()
                if a["numero"] == e.asiento.numero)
    assert fila["registro"]["tipo"] == "ESPECIAL" and fila["registro"]["telefono"] == e.telefono


def _consultas(cliente):
    with CaptureQueriesContext(connection) as ctx:
        assert cliente.get("/api/admin/asientos/").status_code == 200
    return len(ctx)


def test_asientos_consultas_constantes(api_como, general_factory, especial_factory):
    # django_assert_max_num_queries of pytest-django raises ValueError on entry with this
    # Django, so Django's own CaptureQueriesContext is used. The fixed cost is session, user,
    # two permission lookups, the audit insert and one seat query (6); it must not grow with data.
    cliente = api_como("asientos")
    cliente.get("/api/admin/asientos/")  # calienta la cache de permisos
    base = _consultas(cliente)
    general_factory()
    general_factory()
    especial_factory()
    assert _consultas(cliente) == base
    assert base <= 6


def test_listado_general_paginado_y_filas(api_como, general_factory):
    g, _ = general_factory()
    r = api_como("asientos").get("/api/admin/registros/generales/")
    assert r.status_code == 200 and r["Cache-Control"] == "no-store"
    cuerpo = r.json()
    assert set(cuerpo) == {"count", "next", "previous", "results"}
    fila = cuerpo["results"][0]
    assert fila["id"] == g.id and fila["asiento"] == g.asiento.etiqueta
    assert fila["folio"] == g.folio and fila["nombre_completo"] == g.nombre_completo
    assert fila["pais"] == g.pais.nombre and "creado" in fila and "correo" not in fila
    assert fila["telefono"] == g.telefono and "municipio" not in fila


def test_listado_especial_incluye_correo(api_como, especial_factory):
    e, _ = especial_factory()
    fila = api_como("asientos").get("/api/admin/registros/especiales/").json()["results"][0]
    assert fila["correo"] == e.correo and fila["nombre_completo"] == e.nombre_completo
    assert fila["telefono"] == e.telefono


def test_busqueda_por_nombre_folio_y_asiento(api_como, general_factory):
    g1, _ = general_factory()
    g2, _ = general_factory()
    cliente = api_como("asientos")
    url = "/api/admin/registros/generales/"

    def ids(q):
        return {f["id"] for f in cliente.get(url, {"q": q}).json()["results"]}

    assert ids(g1.folio.lower()) == {g1.id}
    assert ids(g2.asiento.etiqueta.lower()) == {g2.id}
    assert ids(g1.nombres.upper()) >= {g1.id}
    assert ids("zzzz-no-existe") == set()


def test_paginacion_de_50(api_como, llenar_generales):
    llenar_generales(195)
    cliente = api_como("asientos")
    p1 = cliente.get("/api/admin/registros/generales/").json()
    assert p1["count"] == 60 and len(p1["results"]) == 50 and p1["next"]
    p2 = cliente.get("/api/admin/registros/generales/", {"pagina": 2}).json()
    assert len(p2["results"]) == 10


def test_consultas_se_auditan(api_como):
    cliente = api_como("asientos")
    cliente.get("/api/admin/asientos/")
    cliente.get("/api/admin/registros/generales/", {"q": "ab"})
    cliente.get("/api/admin/registros/especiales/")
    assert RegistroAuditoria.objects.filter(accion="consulta_asientos").count() == 1
    reg = RegistroAuditoria.objects.get(accion="consulta_registros", detalle__tipo="general")
    assert reg.detalle["q"] == "ab"
    assert RegistroAuditoria.objects.filter(
        accion="consulta_registros", detalle__tipo="especial").count() == 1


def test_reemitir_invalida_anterior(api_como, api, general_factory):
    g, viejo = general_factory()
    r = api_como("general").post(f"/api/admin/registros/general/{g.id}/reemitir-enlace/")
    assert r.status_code == 200 and r["Cache-Control"] == "no-store"
    nuevo = r.json()["token"]
    assert r.json()["url_privada"].endswith(f"/mi-asiento/{nuevo}")
    assert api.get(f"/api/mi-asiento/{viejo}/").status_code == 404
    assert api.get(f"/api/mi-asiento/{nuevo}/").status_code == 200
    g.refresh_from_db()
    assert g.token_hash == hash_token(nuevo)
    assert RegistroAuditoria.objects.filter(accion="reemitir_enlace", objeto=g.folio).exists()


def test_reemitir_especial(api_como, api, especial_factory):
    e, viejo = especial_factory()
    nuevo = api_como("general").post(
        f"/api/admin/registros/especial/{e.id}/reemitir-enlace/").json()["token"]
    assert api.get(f"/api/mi-asiento/{viejo}/").status_code == 404
    assert api.get(f"/api/mi-asiento/{nuevo}/").status_code == 200


def test_reemitir_404(api_como, general_factory):
    g, _ = general_factory()
    cliente = api_como("general")
    assert cliente.post("/api/admin/registros/otro/1/reemitir-enlace/").status_code == 404
    assert cliente.post("/api/admin/registros/general/999999/reemitir-enlace/").status_code == 404


def test_admin_asientos_no_puede_reemitir(api_como, general_factory, api):
    g, viejo = general_factory()
    r = api_como("asientos").post(f"/api/admin/registros/general/{g.id}/reemitir-enlace/")
    assert r.status_code == 403
    assert api.get(f"/api/mi-asiento/{viejo}/").status_code == 200


def test_reemitir_sin_sesion_403(api, general_factory):
    g, _ = general_factory()
    assert api.post(f"/api/admin/registros/general/{g.id}/reemitir-enlace/").status_code == 403


def test_busqueda_especial_por_correo(api_como, especial_factory):
    e1, _ = especial_factory(correo="alguien.raro@ejemplo.test")
    especial_factory()
    r = api_como("asientos").get("/api/admin/registros/especiales/", {"q": "alguien.raro"})
    assert [f["id"] for f in r.json()["results"]] == [e1.id]


def test_busqueda_varios_terminos(api_como, general_factory):
    g, _ = general_factory(nombres="Juan", apellido_paterno="Pérez", apellido_materno="García")
    general_factory(nombres="Juan", apellido_paterno="López", apellido_materno="Ruiz")
    cliente = api_como("asientos")
    url = "/api/admin/registros/generales/"

    def ids(q):
        return {f["id"] for f in cliente.get(url, {"q": q}).json()["results"]}

    assert ids("juan pérez") == {g.id}
    assert ids("  garcía   juan ") == {g.id}
    assert len(ids("juan")) == 2
    assert ids("juan zzzz") == set()


def test_busqueda_se_audita_recortada(api_como):
    api_como("asientos").get("/api/admin/registros/generales/", {"q": "a" * 300})
    reg = RegistroAuditoria.objects.get(accion="consulta_registros")
    assert len(reg.detalle["q"]) == 100
