import re

from apps.registros.utils import clave_general, hash_token, normalizar, nuevo_folio, nuevo_token


def test_normalizar():
    assert normalizar("  JOSÉ   Luis ") == "jose luis"


def test_clave_unica_ignora_acentos_y_espacios():
    assert clave_general("José  Luis", "Pérez", "GARCÍA", 1, 2, 3) == \
        clave_general("jose luis", "perez", "garcia ", 1, 2, 3)


def test_clave_distingue_procedencia():
    assert clave_general("a", "b", "c", 1, 2, 3) != clave_general("a", "b", "c", 1, 2, 4)
    assert clave_general("a", "b", "c", 1, None, None) != clave_general("a", "b", "c", 2, None, None)


def test_token_hash():
    claro, h = nuevo_token()
    assert len(claro) >= 43 and hash_token(claro) == h and claro not in h
    assert re.fullmatch(r"[0-9a-f]{64}", h)


def test_folio_formato():
    assert re.fullmatch(r"G-[A-HJ-NP-Z2-9]{6}", nuevo_folio("G"))
    assert re.fullmatch(r"E-[A-HJ-NP-Z2-9]{6}", nuevo_folio("E"))
