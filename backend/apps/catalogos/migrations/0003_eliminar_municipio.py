from django.db import migrations


class Migration(migrations.Migration):
    # registros 0002 quita la FK a Municipio; debe aplicarse antes de borrar la tabla.
    dependencies = [
        ("catalogos", "0002_cargar_catalogos"),
        ("registros", "0002_quitar_municipio_agregar_telefono"),
    ]

    operations = [migrations.DeleteModel(name="Municipio")]
