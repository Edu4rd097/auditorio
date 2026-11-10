from django.core.exceptions import ImproperlyConfigured

CLAVE_EJEMPLO = "cambia-esta-clave-en-produccion"
CLAVE_DESARROLLO = "inseguro-solo-desarrollo"


def _bool(valor):
    return str(valor).lower() in ("1", "true", "yes", "si")


def _lista(valor):
    return [x.strip() for x in valor.split(",") if x.strip()]


def configuracion_seguridad(env, debug):
    """Calcula los ajustes de seguridad a partir de las variables de entorno.

    Devuelve un diccionario con los ajustes de Django que deben aplicarse.
    Con debug activo no cambia nada; sin debug exige clave secreta real, URL pública https y correo.
    """
    if debug:
        return {}
    clave = env.get("DJANGO_SECRET_KEY", "")
    if not clave or clave in (CLAVE_EJEMPLO, CLAVE_DESARROLLO):
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY es obligatoria cuando DJANGO_DEBUG es false "
            "y no puede ser el valor de ejemplo.")
    if not env.get("URL_PUBLICA_FRONTEND", "").startswith("https://"):
        raise ImproperlyConfigured(
            "URL_PUBLICA_FRONTEND debe comenzar con https:// cuando DJANGO_DEBUG es false.")
    if not env.get("EMAIL_HOST", "") and not _bool(env.get("EMAIL_PERMITIR_CONSOLA", "false")):
        raise ImproperlyConfigured(
            "EMAIL_HOST es obligatorio cuando DJANGO_DEBUG es false "
            "(o defina EMAIL_PERMITIR_CONSOLA=true para usar la consola).")
    ajustes = {
        "SESSION_COOKIE_SECURE": True,
        "CSRF_COOKIE_SECURE": True,
        "CSRF_TRUSTED_ORIGINS": _lista(env.get("CSRF_TRUSTED_ORIGINS", "")),
    }
    if _bool(env.get("USAR_PROXY_HTTPS", "false")):
        ajustes["SECURE_PROXY_SSL_HEADER"] = ("HTTP_X_FORWARDED_PROTO", "https")
    return ajustes
