def test_busqueda_por_placas_con_otro_formato(api_como, vehiculo_factory):
    vehiculo_factory(placas="XYZ987A")
    r = api_como("vehiculos").get("/api/admin/vehiculos/?q=xyz-987")
    assert r.json()["resultados"][0]["placas"] == "XYZ987A"


def test_busqueda_por_propietario_y_campos(api_como, vehiculo_factory):
    v = vehiculo_factory(propietario="Juan Perez")
    vehiculo_factory(propietario="Otra Persona")
    r = api_como("vehiculos").get("/api/admin/vehiculos/?q=perez")
    assert r.headers["Cache-Control"] == "no-store"
    cuerpo = r.json()
    assert cuerpo["count"] == 1
    fila = cuerpo["resultados"][0]
    assert fila["foto_url"] == f"/api/admin/vehiculos/{v.id}/foto/"
    assert fila["whatsapp"] == "https://wa.me/528112345678"
    assert fila["llamada"] == "tel:+528112345678"
    assert set(fila) == {"id", "propietario", "marca", "modelo", "anio", "placas", "telefono",
                         "whatsapp", "llamada", "foto_url", "creado", "asistentes"}


def test_admin_asientos_no_ve_vehiculos(api_como, vehiculo_factory):
    v = vehiculo_factory()
    c = api_como("asientos")
    assert c.get("/api/admin/vehiculos/").status_code == 403
    assert c.get(f"/api/admin/vehiculos/{v.id}/foto/").status_code == 403


def test_admin_general_ve_vehiculos(api_como, vehiculo_factory):
    v = vehiculo_factory()
    c = api_como("general")
    assert c.get("/api/admin/vehiculos/").status_code == 200
    assert c.get(f"/api/admin/vehiculos/{v.id}/foto/").status_code == 200


def test_foto_requiere_permiso(api, api_como, vehiculo_factory):
    v = vehiculo_factory()
    assert api.get(f"/api/admin/vehiculos/{v.id}/foto/").status_code == 403
    r = api_como("vehiculos").get(f"/api/admin/vehiculos/{v.id}/foto/")
    assert r.status_code == 200
    assert r["Content-Type"] == "image/png"
    assert r["X-Content-Type-Options"] == "nosniff"
    assert r["Cache-Control"] == "no-store"
    assert r["Content-Disposition"].startswith("inline")


def test_foto_inexistente_404(api_como):
    r = api_como("vehiculos").get("/api/admin/vehiculos/99999/foto/")
    assert r.status_code == 404
    assert r.json() == {"detalle": "No encontrado"}


def test_media_no_publico(client, settings, vehiculo_factory):
    settings.DEBUG = True
    v = vehiculo_factory()
    assert client.get("/media/" + v.foto.name).status_code == 404
