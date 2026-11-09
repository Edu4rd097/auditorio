from django.core.mail.backends.base import BaseEmailBackend


class Backend(BaseEmailBackend):
    """Backend de prueba cuyo envio siempre falla."""

    def send_messages(self, email_messages):
        raise ConnectionError("servidor de correo no disponible")
