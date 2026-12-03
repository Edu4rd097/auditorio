import os
import re
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

from config.seguridad import configuracion_seguridad

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _lista(valor):
    return [x.strip() for x in valor.split(",") if x.strip()]


SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "inseguro-solo-desarrollo")
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() in ("1", "true", "yes", "si")
ALLOWED_HOSTS = _lista(os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1,testserver"))

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "drf_spectacular",
    # Apps del proyecto (agregar aqui): "apps.<app>"
    "apps.catalogos",
    "apps.auditorio",
    "apps.registros",
    "apps.documentos",
    "apps.vehiculos",
    "apps.cuentas",
    "apps.auditoria",
    "apps.estadisticas",
    "apps.demo",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": dj_database_url.config(
        default="sqlite:///" + str(BASE_DIR / "db.sqlite3"),
        env="DATABASE_URL",
        conn_max_age=60,
    )
}
_url_bd = os.environ.get("DATABASE_URL", "")
if _url_bd.startswith("sqlite:///") and not _url_bd.startswith("sqlite:////"):
    DATABASES["default"] = dj_database_url.parse(
        "sqlite:///" + str(BASE_DIR / _url_bd[len("sqlite:///"):])
    )

if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
    DATABASES["default"].setdefault("OPTIONS", {}).update(
        {"transaction_mode": "IMMEDIATE", "timeout": 20})

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "es-mx"
TIME_ZONE = "America/Monterrey"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Frontend compilado (PWA de Angular) servido por Django en el mismo origen que la API.
# FRONTEND_DIST vacío desactiva esta función (por ejemplo, si un proxy inverso sirve el frontend).
_dist = os.environ.get(
    "FRONTEND_DIST", str(BASE_DIR.parent / "frontend" / "dist" / "frontend" / "browser"))
FRONTEND_DIST = Path(_dist) if _dist.strip() else None
SERVIR_FRONTEND = bool(FRONTEND_DIST and (FRONTEND_DIST / "index.html").is_file())
if SERVIR_FRONTEND:
    MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
    WHITENOISE_ROOT = FRONTEND_DIST
    WHITENOISE_INDEX_FILE = False
    WHITENOISE_MIMETYPES = {".webmanifest": "application/manifest+json"}

    def _archivo_con_hash(ruta, url):
        # Angular agrega un hash a los nombres de sus paquetes: se pueden guardar un año.
        return bool(re.search(r"-[A-Z0-9]{8}\.(js|css)$", url))

    WHITENOISE_IMMUTABLE_FILE_TEST = _archivo_con_hash

# Seguridad y compatibilidad con Angular
SECURE_REFERRER_POLICY = "no-referrer"
CSRF_COOKIE_NAME = "XSRF-TOKEN"
CSRF_HEADER_NAME = "HTTP_X_XSRF_TOKEN"
CSRF_COOKIE_HTTPONLY = False

globals().update(configuracion_seguridad(os.environ, DEBUG))

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    # Proxies de confianza delante de la API; 0 = ignorar X-Forwarded-For en los throttles.
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "0")),
    "DEFAULT_THROTTLE_RATES": {
        "registro": os.environ.get("THROTTLE_REGISTRO", "120/min"),
        "login": os.environ.get("THROTTLE_LOGIN", "10/min"),
        "mi_asiento": os.environ.get("THROTTLE_MI_ASIENTO", "60/min"),
    },
}

if not DEBUG:
    REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] = ["rest_framework.renderers.JSONRenderer"]

SPECTACULAR_SETTINGS = {
    "TITLE": "API del sistema de auditorio",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# Correo
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "true").lower() in ("1", "true", "yes", "si")
DEFAULT_FROM_EMAIL = os.environ.get("EMAIL_FROM", "registro@ejemplo.test")
EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend"
    if EMAIL_HOST
    else "django.core.mail.backends.console.EmailBackend"
)

# Evento
EVENTO_NOMBRE = os.environ.get("EVENTO_NOMBRE", "Evento")
EVENTO_FECHA = os.environ.get("EVENTO_FECHA", "")
EVENTO_LUGAR = os.environ.get("EVENTO_LUGAR", "Auditorio Moisés")
URL_PUBLICA_FRONTEND = os.environ.get("URL_PUBLICA_FRONTEND", "http://localhost:4200")
