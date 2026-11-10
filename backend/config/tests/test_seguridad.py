import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.seguridad import CLAVE_EJEMPLO, configuracion_seguridad

PROD_OK = {"URL_PUBLICA_FRONTEND": "https://auditorio.example.com", "EMAIL_HOST": "smtp.example.com"}


def test_debug_no_cambia_nada():
    assert configuracion_seguridad({}, True) == {}


@pytest.mark.parametrize("clave", [None, "", CLAVE_EJEMPLO, "inseguro-solo-desarrollo"])
def test_produccion_exige_clave_real(clave):
    env = {} if clave is None else {"DJANGO_SECRET_KEY": clave}
    with pytest.raises(ImproperlyConfigured):
        configuracion_seguridad(env, False)


def test_produccion_cookies_seguras_sin_proxy_por_defecto():
    a = configuracion_seguridad({"DJANGO_SECRET_KEY": "x" * 50, **PROD_OK}, False)
    assert a["SESSION_COOKIE_SECURE"] is True
    assert a["CSRF_COOKIE_SECURE"] is True
    assert a["CSRF_TRUSTED_ORIGINS"] == []
    assert "SECURE_PROXY_SSL_HEADER" not in a


def test_produccion_proxy_https_y_origenes():
    a = configuracion_seguridad({
        "DJANGO_SECRET_KEY": "x" * 50, **PROD_OK, "USAR_PROXY_HTTPS": "true",
        "CSRF_TRUSTED_ORIGINS": "https://a.example, https://b.example"}, False)
    assert a["SECURE_PROXY_SSL_HEADER"] == ("HTTP_X_FORWARDED_PROTO", "https")
    assert a["CSRF_TRUSTED_ORIGINS"] == ["https://a.example", "https://b.example"]


def test_produccion_exige_url_https():
    base = {"DJANGO_SECRET_KEY": "x" * 50, "EMAIL_HOST": "smtp.example.com"}
    for url in (None, "", "http://auditorio.example.com"):
        env = dict(base) if url is None else {**base, "URL_PUBLICA_FRONTEND": url}
        with pytest.raises(ImproperlyConfigured):
            configuracion_seguridad(env, False)


def test_produccion_exige_email_host_salvo_consola():
    base = {"DJANGO_SECRET_KEY": "x" * 50, "URL_PUBLICA_FRONTEND": "https://a.example"}
    with pytest.raises(ImproperlyConfigured):
        configuracion_seguridad(base, False)
    a = configuracion_seguridad({**base, "EMAIL_PERMITIR_CONSOLA": "true"}, False)
    assert a["SESSION_COOKIE_SECURE"] is True


def test_settings_aplica_la_configuracion_de_seguridad():
    backend = Path(__file__).resolve().parents[2]
    env = {k: v for k, v in os.environ.items() if k not in ("DATABASE_URL",)}
    env.update(DJANGO_DEBUG="false", DJANGO_SECRET_KEY="x" * 50, **PROD_OK,
               DJANGO_SETTINGS_MODULE="config.settings")
    codigo = ("import json; from django.conf import settings as s; "
              "print(json.dumps([s.SESSION_COOKIE_SECURE, s.CSRF_COOKIE_SECURE, "
              "[r.rsplit('.',1)[-1] for r in s.REST_FRAMEWORK['DEFAULT_RENDERER_CLASSES']]]))")
    r = subprocess.run([sys.executable, "-c", codigo], cwd=backend, env=env,
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert json.loads(r.stdout.strip().splitlines()[-1]) == [True, True, ["JSONRenderer"]]
