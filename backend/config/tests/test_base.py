def test_salud(client):
    r = client.get("/api/salud/")
    assert r.status_code == 200 and r.json() == {"estado": "ok"}


def test_referrer_policy(client):
    assert client.get("/api/salud/")["Referrer-Policy"] == "no-referrer"
