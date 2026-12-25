import hashlib
import hmac
import json
import os
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_inkpipe.db"
os.environ["ENV"] = "development"
os.environ["LEMONSQUEEZY_WEBHOOK_SECRET"] = "test-ls-secret"
os.environ["SKIP_MX_CHECK"] = "0"

from app.main import app  # noqa: E402
from app.database import Base, engine  # noqa: E402


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def _signup(client: TestClient, email: str, name: str = "Test User") -> dict:
    r = client.post(
        "/v1/auth/signup",
        json={"email": email, "password": "password123", "full_name": name},
    )
    assert r.status_code == 201, r.text
    return r.json()


def test_real_email_mx_and_disposable_blocking():
    with TestClient(app) as client:
        # Disposable email blocked
        bad_disp = client.post(
            "/v1/auth/signup",
            json={"email": "hacker@mailinator.com", "password": "password123"},
        )
        assert bad_disp.status_code == 400

        # Non-existent fake domain blocked via DNS MX (.invalid is RFC-reserved NXDOMAIN)
        bad_domain = client.post(
            "/v1/auth/signup",
            json={"email": "user@doesnotexist.invalid", "password": "password123"},
        )
        assert bad_domain.status_code == 400

        # Real Gmail domain passes MX & returns dev verification code
        ok = _signup(client, "omar.real@gmail.com", "Omar")
        assert ok["user"]["email_verified"] is False
        assert ok["dev_verification_code"] is not None

        # Verify 6-digit email code
        token = ok["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        ver = client.post(
            "/v1/auth/verify-email",
            headers=headers,
            json={"code": ok["dev_verification_code"]},
        )
        assert ver.status_code == 200
        assert ver.json()["email_verified"] is True


def test_password_reset_and_change_password():
    with TestClient(app) as client:
        _signup(client, "reset.me@gmail.com", "Reset User")

        forgot = client.post(
            "/v1/auth/forgot-password",
            json={"email": "reset.me@gmail.com"},
        )
        assert forgot.status_code == 200
        code = forgot.json()["dev_reset_code"]
        assert code is not None

        # Reset password
        res = client.post(
            "/v1/auth/reset-password",
            json={"email": "reset.me@gmail.com", "code": code, "new_password": "newpassword99"},
        )
        assert res.status_code == 200

        # Old password rejected, new password works
        old_login = client.post(
            "/v1/auth/login",
            json={"email": "reset.me@gmail.com", "password": "password123"},
        )
        assert old_login.status_code == 401
        new_login = client.post(
            "/v1/auth/login",
            json={"email": "reset.me@gmail.com", "password": "newpassword99"},
        )
        assert new_login.status_code == 200
        tok = new_login.json()["access_token"]

        # Change password while logged in
        chg = client.post(
            "/v1/auth/change-password",
            headers={"Authorization": f"Bearer {tok}"},
            json={"current_password": "newpassword99", "new_password": "finalpassword77"},
        )
        assert chg.status_code == 200


def test_free_vs_pro_quotas_strictly_enforced():
    with TestClient(app) as client:
        data = _signup(client, "quota@gmail.com", "Quota User")
        h = {"Authorization": f"Bearer {data['access_token']}"}

        # Free user blocked from >5 files in one batch
        too_many = client.post("/v1/usage/consume-run", headers=h, json={"file_count": 6})
        assert too_many.status_code == 403

        # Free user gets exactly 5 runs/day, 6th blocked with 429
        for _ in range(5):
            ok = client.post("/v1/usage/consume-run", headers=h, json={"file_count": 3})
            assert ok.status_code == 200
        sixth = client.post("/v1/usage/consume-run", headers=h, json={"file_count": 1})
        assert sixth.status_code == 429

        # Upgrade to Pro -> 200 files & unlimited runs work!
        client.post("/v1/billing/dev/simulate-upgrade", headers=h, json={"plan": "pro"})
        pro_run = client.post("/v1/usage/consume-run", headers=h, json={"file_count": 200})
        assert pro_run.status_code == 200
        assert pro_run.json()["remaining_runs_today"] is None


def test_recipes_free_limit_and_fork():
    with TestClient(app) as client:
        token = _signup(client, "free.recipes@gmail.com")["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        pub = client.get("/v1/recipes")
        assert pub.status_code == 200
        assert len(pub.json()) >= 3
        first_slug = pub.json()[0]["slug"]

        for i in range(3):
            r = client.post(
                "/v1/recipes",
                headers=headers,
                json={"title": f"My Recipe {i}", "nodes_json": [{"type": "stamp"}]},
            )
            assert r.status_code == 201

        # 4th recipe blocked on Free (both create AND fork)
        assert (
            client.post(
                "/v1/recipes",
                headers=headers,
                json={"title": "Blocked 4th", "nodes_json": [{"type": "stamp"}]},
            ).status_code
            == 403
        )
        assert client.post(f"/v1/recipes/{first_slug}/fork", headers=headers).status_code == 403

        # Invalid node rejected
        assert (
            client.post(
                "/v1/recipes",
                headers=headers,
                json={"title": "Bad", "nodes_json": [{"type": "invalid_step"}]},
            ).status_code
            == 422
        )

        # Delete 1 -> fork succeeds
        my_id = client.get("/v1/recipes/mine", headers=headers).json()[0]["id"]
        assert client.delete(f"/v1/recipes/{my_id}", headers=headers).status_code == 204
        assert client.post(f"/v1/recipes/{first_slug}/fork", headers=headers).status_code == 201


def test_team_pending_invites_sharing_and_webhooks():
    with TestClient(app) as client:
        owner = _signup(client, "owner.team@gmail.com", "Owner")
        oh = {"Authorization": f"Bearer {owner['access_token']}"}

        # Unverified user cannot call checkout yet
        unv = client.post(
            "/v1/billing/checkout",
            headers=oh,
            json={"plan": "pro", "billing_cycle": "yearly", "provider": "paypal"},
        )
        assert unv.status_code == 403

        # Verify email -> checkout returns sandbox_available in dev mode when merchant keys aren't set
        client.post("/v1/auth/verify-email", headers=oh, json={"code": owner["dev_verification_code"]})
        chk = client.post(
            "/v1/billing/checkout",
            headers=oh,
            json={"plan": "pro", "billing_cycle": "yearly", "provider": "paypal"},
        )
        assert chk.status_code == 200
        assert chk.json()["provider"] == "paypal"
        assert chk.json()["sandbox_available"] is True

        # Upgrade via signed LemonSqueezy webhook to Team
        payload = {
            "meta": {"event_name": "subscription_created"},
            "data": {
                "id": "sub_team_1",
                "attributes": {
                    "user_email": "owner.team@gmail.com",
                    "variant_name": "Inkpipe Team Yearly",
                    "customer_id": "cust_team",
                },
            },
        }
        raw = json.dumps(payload).encode("utf-8")
        sig = hmac.new(b"test-ls-secret", raw, hashlib.sha256).hexdigest()
        wh = client.post("/v1/billing/webhooks/lemonsqueezy", content=raw, headers={"X-Signature": sig})
        assert wh.status_code == 200
        assert client.get("/v1/auth/me", headers=oh).json()["plan"] == "team"

        # Create team & invite unregistered teammate
        client.post("/v1/teams", headers=oh, json={"name": "Cairo Studio"})
        inv = client.post("/v1/teams/invite", headers=oh, json={"email": "teammate.new@gmail.com"})
        assert inv.status_code == 200
        assert len(inv.json()["pending_invites"]) == 1

        # Teammate signs up -> auto-joins & gets Pro!
        mate = _signup(client, "teammate.new@gmail.com", "Mate")
        assert mate["user"]["plan"] == "pro"
        assert mate["user"]["team_role"] == "member"
        mh = {"Authorization": f"Bearer {mate['access_token']}"}

        # Owner shares recipe -> teammate sees it
        client.post(
            "/v1/recipes",
            headers=oh,
            json={"title": "Team Stamp", "nodes_json": [{"type": "stamp"}], "is_team_shared": True},
        )
        assert len(client.get("/v1/teams/recipes", headers=mh).json()) == 1

        # Remove teammate -> returns to free; delete account succeeds
        client.delete(f"/v1/teams/members/{mate['user']['id']}", headers=oh)
        assert client.get("/v1/auth/me", headers=mh).json()["plan"] == "free"
        assert client.delete("/v1/auth/me", headers=mh).status_code == 204
