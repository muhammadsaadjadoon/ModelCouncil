import io
import time

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from modelcouncil.api import _safe_cell, app
from tests.test_engine import table

H = {"X-ModelCouncil": "1"}
PASSWORD = "a-long-test-password"
SETUP = {"target": "won", "time": "day", "leave": ["amount", "class"], "size": "quick"}


@pytest.fixture()
def client():
    with TestClient(app, headers=H) as c:
        yield c


def send(c, url, d, name="my table.csv"):
    return c.post(url, files={"file": (name, io.BytesIO(d.to_csv(index=False).encode()))})


def start(c, **change):
    d = send(c, "/api/datasets", table()).json()
    return c.post("/api/studies", json={"dataset_id": d["id"], "name": " My study ", **SETUP, **change})


def finish(c, study_id):
    for _ in range(3000):
        r = c.get(f"/api/studies/{study_id}").json()
        if r["status"] != "running":
            return r
        time.sleep(0.1)
    raise AssertionError("not finished")


@pytest.fixture(scope="module")
def ready():
    with TestClient(app, headers=H) as c:
        c.post("/api/auth/guest")
        r = start(c)
        assert r.status_code == 201, r.text
        i, seen = r.json()["id"], []
        while True:
            v = c.get(f"/api/studies/{i}/live", params={"after": len(seen)}).json()
            seen += v["cells"]
            if v["status"] != "running":
                break
            time.sleep(0.1)
        r = finish(c, i)
        assert r["status"] == "done", r["step"]
        yield c, r, seen


def account(c, email):
    r = c.post("/api/auth/register", json={"name": "Test", "email": email, "password": PASSWORD})
    assert r.status_code == 201, r.text


def test_accounts(client):
    account(client, "A@Example.com")
    assert client.post("/api/auth/register", json={"name": "B", "email": "a@example.com", "password": PASSWORD}).status_code == 409
    client.post("/api/auth/logout")
    assert client.get("/api/me").json()["user"] is None and client.get("/api/overview").status_code == 401
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "wrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": PASSWORD}).status_code == 200
    assert client.post("/api/me/password", json={"current": PASSWORD, "new": PASSWORD + "2"}).status_code == 204
    assert client.patch("/api/me", json={"name": " Saad "}).json()["user"]["name"] == "Saad"
    assert client.post("/api/me/delete", json={"password": "no"}).status_code == 422
    assert client.post("/api/me/delete", json={"password": PASSWORD + "2"}).status_code == 204


def test_sign_in_is_slowed_down(client):
    codes = [client.post("/api/auth/login", json={"email": "x@example.com", "password": "n"}).status_code for _ in range(10)]
    assert codes[:8] == [401] * 8 and codes[-1] == 429


def test_other_websites_cannot_send_changes(client):
    assert client.post("/api/auth/guest", headers={"X-ModelCouncil": ""}).status_code == 403


def test_bad_setup_is_refused_at_once(client):
    client.post("/api/auth/guest")
    for change in ({"target": "nothing"}, {"target": "day"}, {"size": "huge"}, {"leave": ["a", "b", "c", "colour", "amount", "class"]}):
        r = start(client, **change)
        assert r.status_code == 422 or finish(client, r.json()["id"])["status"] == "failed"
    assert send(client, "/api/datasets", table().head(50)).status_code == 422


def test_the_live_page_and_the_result(ready):
    c, r, seen = ready
    assert r["name"] == "My study" and len(seen) == 20 and [q["size"] for q in seen] == list(range(1, 21))
    s = r["summary"]
    assert 3 <= len(s["members"]) < 20 and s["before"] == 20 and s["faster"] > 1 and r["council"] is None
    n = c.get("/api/notices").json()
    assert n[-1]["kind"] == "done" and not n[-1]["seen"]
    c.post("/api/notices/seen")
    assert all(x["seen"] for x in c.get("/api/notices").json())


def test_the_council_predicts_and_marks_disputed_rows(ready):
    c, r, _ = ready
    u = f"/api/studies/{r['id']}"
    a = c.post(f"{u}/example").json()
    assert a["rows"] == 225 and a["info"]["real"] == pytest.approx(r["result"]["chosen"]["score"], abs=1e-6) and a["info"]["all"] == pytest.approx(r["result"]["everyone"]["score"], abs=1e-6)
    d = table(60, seed=5).drop(columns=["won", "amount", "class", "day"])
    d.loc[:20, "colour"] = "purple"
    d["prediction"] = "mine"
    b = send(c, f"{u}/predict", d).json()
    assert "real" not in b["info"] and sum(b["info"]["counts"].values()) == 60
    page = c.get(f"/api/batches/{b['id']}", params={"skip": 50}).json()
    assert len(page["rows_shown"]) == 10 and page["columns"][:3] == ["row", "prediction", "chance of Yes"] and "prediction " in page["columns"]
    only = c.get(f"/api/batches/{b['id']}", params={"disputed": True, "take": 200}).json()
    assert only["found"] == b["info"]["disputed"] == len(only["rows_shown"])
    t = pd.read_csv(io.StringIO(c.get(f"/api/batches/{b['id']}/rows.csv").text))
    assert len(t) == 60 and t["a"].to_numpy() == pytest.approx(d["a"].to_numpy(), abs=1e-5)
    assert send(c, f"{u}/predict", d.drop(columns="a")).status_code == 422
    assert c.get("/api/studies").json()[0]["used"] >= 285 and c.delete(f"/api/batches/{b['id']}").status_code == 204


def test_another_council_can_be_tried_and_used(ready):
    c, r, _ = ready
    u, best = f"/api/studies/{r['id']}", r["result"]["chosen"]["members"]
    t = c.post(f"{u}/try", json={"members": best}).json()
    assert t["score"] == pytest.approx(r["result"]["chosen"]["score"], abs=1e-6) and t["against_chosen"]["gain"] == 0 and t["tries"] == 1
    assert c.post(f"{u}/try", json={"members": []}).status_code == 422 and c.post(f"{u}/try", json={"members": ["king"]}).status_code == 422
    assert c.put(f"{u}/council", json={"members": ["net", "line"]}).json()["council"] == ["line", "net"]
    assert c.get(u).json()["council"] == ["line", "net"] and c.get(u).json()["tries"] == 1
    values = {f["name"]: f["value"] for f in c.get(f"{u}/form").json()}
    assert [v["id"] for v in c.post(f"{u}/one", json={"values": values}).json()["votes"]] == ["line", "net"]
    assert "'Network'" in c.get(f"{u}/council.py").text
    assert c.put(f"{u}/council", json={"members": best}).json()["council"] is None


def test_form_program_and_files(ready):
    c, r, _ = ready
    u = f"/api/studies/{r['id']}"
    values = {f["name"]: f["value"] for f in c.get(f"{u}/form").json()}
    assert set(values) == {"a", "b", "c", "colour"}
    low, high = (c.post(f"{u}/one", json={"values": {**values, "a": v}}).json() for v in (-2, 2))
    assert low["answer"]["chance of Yes"] < high["answer"]["chance of Yes"] and len(low["votes"]) == len(r["result"]["chosen"]["members"])
    key = c.post("/api/me/key").json()["key"]
    with TestClient(app) as program:
        url = f"/api/v1/studies/{r['id']}/predict"
        assert program.post(url, json={"rows": [values]}).status_code == 401
        found = program.post(url, json={"rows": [values, values]}, headers={"Authorization": f"Bearer {key}"}).json()
        assert len(found["results"]) == 2 and found["members"] == r["result"]["chosen"]["members"]
        c.delete("/api/me/key")
        assert program.post(url, json={"rows": [values]}, headers={"Authorization": f"Bearer {key}"}).status_code == 401
    t = pd.read_csv(io.StringIO(c.get(f"{u}/members.csv").text))
    assert len(t) == 20 and {"AUC", "Brier score", "with Boosting"} <= set(t.columns)
    assert c.get(f"{u}/data.csv").status_code == 200


def test_formulas_are_made_harmless():
    assert _safe_cell("=1+1") == "'=1+1" and _safe_cell("-3.5") == "-3.5" and _safe_cell("-x") == "'-x" and _safe_cell(2.0) == 2.0


def test_stop_rename_and_delete(client):
    client.post("/api/auth/guest")
    i = start(client, size="thorough").json()["id"]
    assert client.get(f"/api/studies/{i}/council.py").status_code == 409 and client.post(f"/api/studies/{i}/rerun").status_code == 409
    client.post(f"/api/studies/{i}/stop")
    r = finish(client, i)
    assert r["status"] == "failed" and "stopped" in r["step"] and client.get("/api/notices").json() == []
    assert client.patch(f"/api/studies/{i}", json={"name": "New"}).json()["name"] == "New"
    account(client, "keep@example.com")
    assert len(client.get("/api/studies").json()) == 1
    assert client.delete(f"/api/studies/{i}").status_code == 204 and client.get("/api/studies").json() == []


def test_people_only_see_their_own_work(ready, client):
    c, r, _ = ready
    u = f"/api/studies/{r['id']}"
    b = c.post(f"{u}/example").json()["id"]
    client.post("/api/auth/guest")
    for path in ("", "/live", "/form", "/council.py", "/data.csv", "/members.csv"):
        assert client.get(f"{u}{path}").status_code == 404
    assert client.post(f"{u}/try", json={"members": ["net"]}).status_code == 404 and client.put(f"{u}/council", json={"members": ["net"]}).status_code == 404 and client.post(f"{u}/example").status_code == 404
    assert client.get(f"/api/batches/{b}").status_code == 404 and client.get(f"/api/batches/{b}/rows.csv").status_code == 404 and client.delete(f"/api/batches/{b}").status_code == 404
    assert client.post(f"{u}/stop").status_code == 404 and client.delete(u).status_code == 404
    assert client.get("/api/batches").json() == [] and client.get("/api/overview").json()["studies"] == [] and client.get("/api/nothing").status_code == 404
