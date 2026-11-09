"""Correo de confirmacion de registro para usuarios especiales."""
import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.template.loader import render_to_string

from apps.auditoria.services import registrar

logger = logging.getLogger("apps.registros")


def enviar_confirmacion(registro, token):
    """Envia el correo con el asiento y la URL privada. Devuelve False si falla; nunca lanza."""
    try:
        contexto = {
            "registro": registro,
            "asiento": registro.asiento,
            "url_privada": f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{token}",
            "evento_nombre": settings.EVENTO_NOMBRE,
            "evento_fecha": settings.EVENTO_FECHA,
            "evento_lugar": settings.EVENTO_LUGAR,
        }
        mensaje = EmailMultiAlternatives(
            subject=f"Confirmación de registro - {settings.EVENTO_NOMBRE}",
            body=render_to_string("registros/correo_especial.txt", contexto),
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[registro.correo],
        )
        mensaje.attach_alternative(render_to_string("registros/correo_especial.html", contexto),
                                   "text/html")
        mensaje.send(fail_silently=False)
        return True
    except Exception:
        # El alta ya esta confirmada; el fallo solo se registra (folio, sin token ni correo).
        logger.exception("No se pudo enviar el correo de confirmacion (folio %s)", registro.folio)
        try:
            registrar(None, "correo_fallido", registro.folio)
        except Exception:
            logger.exception("No se pudo anotar el fallo de correo en la bitacora (folio %s)", registro.folio)
        return False


def programar_confirmacion(registro, token):
    """Programa el envio para despues del commit de la transaccion en curso."""
    transaction.on_commit(lambda: enviar_confirmacion(registro, token))
