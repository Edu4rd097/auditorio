from django.db import migrations

# Valores duplicados a proposito: las migraciones deben ser estables.
BLOQUES = "ABCDE"
FILAS = 25
SILLAS_POR_BLOQUE = 9
FILAS_ESPECIALES = 3


def generar(apps, schema_editor):
    Asiento = apps.get_model("auditorio", "Asiento")
    asientos = []
    for fila in range(1, FILAS + 1):
        for i, bloque in enumerate(BLOQUES):
            for posicion in range(1, SILLAS_POR_BLOQUE + 1):
                n = (fila - 1) * len(BLOQUES) * SILLAS_POR_BLOQUE + i * SILLAS_POR_BLOQUE + posicion
                asientos.append(
                    Asiento(
                        numero=n,
                        etiqueta=f"P{n}",
                        fila=fila,
                        bloque=bloque,
                        posicion=posicion,
                        tipo="ESPECIAL" if fila <= FILAS_ESPECIALES else "GENERAL",
                    )
                )
    Asiento.objects.bulk_create(asientos)


def eliminar(apps, schema_editor):
    apps.get_model("auditorio", "Asiento").objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("auditorio", "0001_initial")]
    operations = [migrations.RunPython(generar, eliminar)]
