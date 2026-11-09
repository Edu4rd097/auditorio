import re

from apps.documentos.comprobante import generar_comprobante

from .utils_pdf import paginas_pdf, texto_pdf


def test_contenido_general(general_factory, settings):
    g, t = general_factory(nombres="Zacarias")
    otro, _ = general_factory(nombres="Otrapersona")
    pdf = generar_comprobante(g, t)
    texto = texto_pdf(pdf)
    assert g.asiento.etiqueta in texto
    assert g.nombre_completo in texto
    assert g.folio in texto
    assert "Comprobante de registro" in texto
    assert "Asistente general" in texto
    assert f"Bloque {g.asiento.bloque} - Fila {g.asiento.fila}" in texto
    assert "ESCENARIO" in texto
    assert f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{t}" in texto.replace("\n", "")
    assert otro.nombre_completo not in texto
    assert not re.search(rf"\b{otro.asiento.etiqueta}\b", texto)
    assert paginas_pdf(pdf) == 1


def test_especial(especial_factory):
    e, t = especial_factory()
    texto = texto_pdf(generar_comprobante(e, t))
    assert "Usuario especial" in texto and e.nombre_completo in texto
