import hashlib
import re
import secrets
import unicodedata

ALFABETO_FOLIO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def normalizar(texto: str) -> str:
    """Minusculas, sin acentos, espacios colapsados y sin espacios en los extremos."""
    descompuesto = unicodedata.normalize("NFKD", texto or "")
    sin_acentos = "".join(c for c in descompuesto if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", sin_acentos.lower()).strip()


def clave_general(nombres, ap_pat, ap_mat, pais_id, estado_id, municipio_id) -> str:
    partes = [normalizar(nombres), normalizar(ap_pat), normalizar(ap_mat),
              str(pais_id), str(estado_id or ""), str(municipio_id or "")]
    return "|".join(partes)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def nuevo_token() -> tuple[str, str]:
    claro = secrets.token_urlsafe(32)
    return claro, hash_token(claro)


def nuevo_folio(prefijo: str) -> str:
    return f"{prefijo}-" + "".join(secrets.choice(ALFABETO_FOLIO) for _ in range(6))
