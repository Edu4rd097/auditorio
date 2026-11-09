import pytest
from django.core.exceptions import ImproperlyConfigured

from config.seguridad import CLAVE_EJEMPLO, configuracion_seguridad


def test_debug_no_cambia_nada():
    assert configuracion_seguridad({}, True) == {}


@pytest.mark.parametrize("clave", [None, "", CLAVE_EJEMPLO, "inseguro-solo-desarrollo"])
def test_produccion_exige_clave_real(clave):
    env = {} if clave is None else {"DJANGO_SECRET_KEY": clave}
    with pytest.raises(ImproperlyConfigured):
        configuracion_seguridad(env, False)


def test_produccion_cookies_seguras_sin_proxy_por_defecto():
    a = configuracion_seguridad({"DJANGO_SECRET_KEY": "x" * 50}, False)
    assert a["SESSION_COOKIE_SECURE"] is True
    assert a["CSRF_COOKIE_SECURE"] is True
    assert a["CSRF_TRUSTED_ORIGINS"] == []
    assert "SECURE_PROXY_SSL_HEADER" not in a


def test_produccion_proxy_https_y_origenes():
    a = configuracion_seguridad({
        "DJANGO_SECRET_KEY": "x" * 50, "USAR_PROXY_HTTPS": "true",
        "CSRF_TRUSTED_ORIGINS": "https://a.example, https://b.example"}, False)
    assert a["SECURE_PROXY_SSL_HEADER"] == ("HTTP_X_FORWARDED_PROTO", "https")
    assert a["CSRF_TRUSTED_ORIGINS"] == ["https://a.example", "https://b.example"]
