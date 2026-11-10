from django.urls import Resolver404, resolve
import pytest


def test_admin_de_django_no_existe(client):
    assert client.get("/admin/").status_code == 404
    with pytest.raises(Resolver404):
        resolve("/admin/")
