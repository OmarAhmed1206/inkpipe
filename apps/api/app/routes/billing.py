import hashlib
import hmac
import json
import uuid
import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from ..audit import log_audit
from ..auth import get_current_user
from ..config import (
    ENV,
    LEMONSQUEEZY_PRO_CHECKOUT_URL,
    LEMONSQUEEZY_TEAM_CHECKOUT_URL,
    LEMONSQUEEZY_WEBHOOK_SECRET,
    PAYMOB_API_KEY,
    PAYMOB_HMAC_SECRET,
    PAYMOB_IFRAME_ID,
    PAYMOB_INTEGRATION_ID,
    PAYPAL_CLIENT_ID,
    PAYPAL_CLIENT_SECRET,
    PAYPAL_MODE,
    PAYPAL_WEBHOOK_ID,
)
from ..database import get_db
from ..models import BillingEvent, User
from ..schemas import CheckoutRequest, DevUpgradeRequest, UserOut

router = APIRouter(prefix="/v1/billing", tags=["Billing"])


def _verify_hmac_sha256(secret: str, raw_body: bytes, signature: str | None) -> bool:
    if not signature:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.strip().lower())


def _paypal_base_url() -> str:
    return "https://api-m.paypal.com" if PAYPAL_MODE == "live" else "https://api-m.sandbox.paypal.com"


def _downgrade_user_and_team(db: Session, user: User) -> None:
    """Downgrades a user to Free and releases team members if they owned a team."""
    if user.plan == "team" and user.team_id and user.team_role == "owner":
        members = (
            db.query(User)
            .filter(User.team_id == user.team_id, User.id != user.id)
            .all()
        )
        for m in members:
            if not m.billing_customer_id:
                m.plan = "free"
    user.plan = "free"


def _verify_paypal_webhook_signature(request: Request, payload: dict) -> bool:
    """Verifies PayPal webhook authenticity via PayPal's verification API when configured."""
    if not (PAYPAL_WEBHOOK_ID and PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET):
        return ENV != "production"
    base = _paypal_base_url()
    try:
        token_resp = httpx.post(
            f"{base}/v1/oauth2/token",
            auth=(PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET),
            data={"grant_type": "client_credentials"},
            timeout=8.0,
        )
        if token_resp.status_code != 200:
            return False
        access_token = token_resp.json()["access_token"]
        verify_resp = httpx.post(
            f"{base}/v1/notifications/verify-webhook-signature",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json={
                "auth_algo": request.headers.get("PAYPAL-AUTH-ALGO", ""),
                "cert_url": request.headers.get("PAYPAL-CERT-URL", ""),
                "transmission_id": request.headers.get("PAYPAL-TRANSMISSION-ID", ""),
                "transmission_sig": request.headers.get("PAYPAL-TRANSMISSION-SIG", ""),
                "transmission_time": request.headers.get("PAYPAL-TRANSMISSION-TIME", ""),
                "webhook_id": PAYPAL_WEBHOOK_ID,
                "webhook_event": payload,
            },
            timeout=8.0,
        )
        return (
            verify_resp.status_code == 200
            and verify_resp.json().get("verification_status") == "SUCCESS"
        )
    except Exception:
        return False


@router.get("/providers")
def list_payment_providers():
    return {
        "env": ENV,
        "providers": [
            {
                "id": "paypal",
                "name": "PayPal",
                "methods": ["PayPal Balance", "Linked Bank", "Debit / Credit Card"],
                "regions": "Global (USD)",
                "configured": bool(PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET),
            },
            {
                "id": "lemonsqueezy",
                "name": "Cards & Wallets (LemonSqueezy)",
                "methods": ["Visa", "Mastercard", "Apple Pay", "Google Pay", "PayPal"],
                "regions": "Global (USD · handles VAT automatically)",
                "configured": bool(LEMONSQUEEZY_PRO_CHECKOUT_URL),
            },
            {
                "id": "paymob",
                "name": "Egypt Local Pay (Paymob)",
                "methods": ["Egyptian Cards", "Meeza", "Vodafone / Orange Cash", "InstaPay"],
                "regions": "Egypt (EGP)",
                "configured": bool(PAYMOB_API_KEY and PAYMOB_INTEGRATION_ID and PAYMOB_IFRAME_ID),
            },
        ],
    }


@router.post("/checkout")
def create_checkout_session(
    body: CheckoutRequest,
    current_user: User = Depends(get_current_user),
):
    if not current_user.email_verified:
        raise HTTPException(
            status_code=403,
            detail="Please verify your email address first so we can send your billing receipt safely.",
        )

    amount_usd = (
        ("48.00" if body.billing_cycle == "yearly" else "6.00")
        if body.plan == "pro"
        else ("180.00" if body.billing_cycle == "yearly" else "19.00")
    )
    amount_egp_cents = (
        (144000 if body.billing_cycle == "yearly" else 14900)
        if body.plan == "pro"
        else (540000 if body.billing_cycle == "yearly" else 59900)
    )
    amount_egp_display = f"{amount_egp_cents // 100:,} EGP"

    def _sandbox_or_503(provider: str, label: str, amount_display: str):
        if ENV == "production":
            raise HTTPException(
                status_code=503,
                detail=f"{label} is temporarily unavailable. Please choose another payment method.",
            )
        return {
            "configured": False,
            "sandbox_available": True,
            "provider": provider,
            "provider_label": label,
            "plan": body.plan,
            "billing_cycle": body.billing_cycle,
            "amount_display": amount_display,
            "message": f"{label} merchant keys are not set in apps/api/.env yet — running Local Sandbox Checkout.",
        }

    if body.provider == "lemonsqueezy":
        base = LEMONSQUEEZY_TEAM_CHECKOUT_URL if body.plan == "team" else LEMONSQUEEZY_PRO_CHECKOUT_URL
        if not base:
            return _sandbox_or_503("lemonsqueezy", "Cards & Apple Pay (LemonSqueezy)", f"${amount_usd} USD")
        sep = "&" if "?" in base else "?"
        url = f"{base}{sep}checkout[email]={current_user.email}&checkout[custom][user_id]={current_user.id}"
        return {"configured": True, "provider": "lemonsqueezy", "checkout_url": url}

    if body.provider == "paypal":
        if not (PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET):
            return _sandbox_or_503("paypal", "PayPal", f"${amount_usd} USD")
        base = _paypal_base_url()
        token_resp = httpx.post(
            f"{base}/v1/oauth2/token",
            auth=(PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET),
            data={"grant_type": "client_credentials"},
            timeout=10.0,
        )
        if token_resp.status_code != 200:
            raise HTTPException(status_code=502, detail="Could not authenticate with PayPal.")
        access_token = token_resp.json()["access_token"]
        order_resp = httpx.post(
            f"{base}/v2/checkout/orders",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json={
                "intent": "CAPTURE",
                "purchase_units": [
                    {
                        "custom_id": f"{current_user.email}|{body.plan}",
                        "description": f"Inkpipe {body.plan.upper()} ({body.billing_cycle})",
                        "amount": {"currency_code": "USD", "value": amount_usd},
                    }
                ],
            },
            timeout=10.0,
        )
        if order_resp.status_code not in (200, 201):
            raise HTTPException(status_code=502, detail="Failed to create PayPal order.")
        links = order_resp.json().get("links", [])
        approve = next((l["href"] for l in links if l.get("rel") == "approve"), None)
        return {"configured": True, "provider": "paypal", "checkout_url": approve}

    if body.provider == "paymob":
        if not (PAYMOB_API_KEY and PAYMOB_INTEGRATION_ID and PAYMOB_IFRAME_ID):
            return _sandbox_or_503("paymob", "Egypt Local Pay (Paymob)", amount_egp_display)
        auth_resp = httpx.post(
            "https://accept.paymob.com/api/auth/tokens",
            json={"api_key": PAYMOB_API_KEY},
            timeout=10.0,
        )
        if auth_resp.status_code != 201:
            raise HTTPException(status_code=502, detail="Paymob auth failed.")
        pm_token = auth_resp.json()["token"]
        order_resp = httpx.post(
            "https://accept.paymob.com/api/ecommerce/orders",
            json={"auth_token": pm_token, "delivery_needed": False, "amount_cents": amount_egp_cents, "currency": "EGP", "items": []},
            timeout=10.0,
        )
        order_id = order_resp.json()["id"]
        key_resp = httpx.post(
            "https://accept.paymob.com/api/acceptance/payment_keys",
            json={
                "auth_token": pm_token,
                "amount_cents": amount_egp_cents,
                "expiration": 3600,
                "order_id": order_id,
                "billing_data": {
                    "email": current_user.email,
                    "first_name": current_user.full_name or "Inkpipe",
                    "last_name": "User",
                    "phone_number": "+201000000000",
                    "apartment": "NA", "floor": "NA", "street": "NA", "building": "NA",
                    "shipping_method": "NA", "postal_code": "NA", "city": "Cairo",
                    "country": "EG", "state": "Cairo",
                },
                "currency": "EGP",
                "integration_id": int(PAYMOB_INTEGRATION_ID),
            },
            timeout=10.0,
        )
        payment_key = key_resp.json()["token"]
        iframe_url = f"https://accept.paymob.com/api/acceptance/iframes/{PAYMOB_IFRAME_ID}?payment_token={payment_key}"
        return {"configured": True, "provider": "paymob", "checkout_url": iframe_url}

    raise HTTPException(status_code=400, detail="Unsupported payment provider.")


@router.post("/webhooks/lemonsqueezy")
async def lemonsqueezy_webhook(
    request: Request,
    x_signature: str | None = Header(default=None, alias="X-Signature"),
    db: Session = Depends(get_db),
):
    raw = await request.body()
    if not _verify_hmac_sha256(LEMONSQUEEZY_WEBHOOK_SECRET, raw, x_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook signature.")

    payload = json.loads(raw.decode("utf-8"))
    meta = payload.get("meta", {})
    event_type = meta.get("event_name", "unknown")
    data = payload.get("data", {})
    attrs = data.get("attributes", {})
    event_id = f"ls_{data.get('id', uuid.uuid4().hex)}_{event_type}"

    if db.query(BillingEvent).filter(BillingEvent.event_id == event_id).first():
        return {"status": "duplicate_ignored"}

    email = (attrs.get("user_email") or "").strip().lower()
    variant = (attrs.get("variant_name") or "").lower()
    user = db.query(User).filter(User.email == email).first() if email else None

    if user:
        if event_type in ("subscription_created", "subscription_updated", "order_created"):
            user.plan = "team" if "team" in variant else "pro"
            user.billing_provider = "lemonsqueezy"
            user.billing_customer_id = str(attrs.get("customer_id", ""))
        elif event_type in ("subscription_cancelled", "subscription_expired"):
            _downgrade_user_and_team(db, user)
        log_audit(db, action=f"billing.ls.{event_type}", actor_id=user.id, target_type="user", target_id=user.id, details={"plan": user.plan})

    db.add(
        BillingEvent(
            user_id=user.id if user else None,
            provider="lemonsqueezy",
            event_id=event_id,
            event_type=event_type,
            user_email=email or None,
            payload_json=payload,
        )
    )
    db.commit()
    return {"status": "ok", "event_type": event_type}


@router.post("/webhooks/paypal")
async def paypal_webhook(request: Request, db: Session = Depends(get_db)):
    raw = await request.body()
    payload = json.loads(raw.decode("utf-8"))
    if not _verify_paypal_webhook_signature(request, payload):
        raise HTTPException(status_code=401, detail="Invalid PayPal webhook signature.")

    event_id = f"pp_{payload.get('id', uuid.uuid4().hex)}"
    event_type = payload.get("event_type", "unknown")

    if db.query(BillingEvent).filter(BillingEvent.event_id == event_id).first():
        return {"status": "duplicate_ignored"}

    resource = payload.get("resource", {})
    custom_id = resource.get("custom_id") or ""
    email = ""
    plan = "pro"
    if "|" in custom_id:
        email, plan = custom_id.split("|", 1)
        email = email.strip().lower()
    else:
        email = (resource.get("subscriber", {}).get("email_address") or "").strip().lower()

    user = db.query(User).filter(User.email == email).first() if email else None
    if user:
        if event_type in ("PAYMENT.CAPTURE.COMPLETED", "BILLING.SUBSCRIPTION.ACTIVATED"):
            user.plan = "team" if plan == "team" else "pro"
            user.billing_provider = "paypal"
            user.billing_customer_id = str(resource.get("id", ""))
        elif event_type in ("BILLING.SUBSCRIPTION.CANCELLED", "BILLING.SUBSCRIPTION.EXPIRED"):
            _downgrade_user_and_team(db, user)
        log_audit(db, action=f"billing.paypal.{event_type}", actor_id=user.id, target_type="user", target_id=user.id, details={"plan": user.plan})

    db.add(
        BillingEvent(
            user_id=user.id if user else None,
            provider="paypal",
            event_id=event_id,
            event_type=event_type,
            user_email=email or None,
            payload_json=payload,
        )
    )
    db.commit()
    return {"status": "ok", "event_type": event_type}


@router.post("/webhooks/paymob")
async def paymob_webhook(
    request: Request,
    x_paymob_signature: str | None = Header(default=None, alias="X-Paymob-Signature"),
    db: Session = Depends(get_db),
):
    raw = await request.body()
    if not _verify_hmac_sha256(PAYMOB_HMAC_SECRET, raw, x_paymob_signature):
        raise HTTPException(status_code=401, detail="Invalid Paymob signature.")

    payload = json.loads(raw.decode("utf-8"))
    obj = payload.get("obj", {})
    tx_id = str(obj.get("id", uuid.uuid4().hex))
    event_id = f"paymob_{tx_id}"

    if db.query(BillingEvent).filter(BillingEvent.event_id == event_id).first():
        return {"status": "duplicate_ignored"}

    success = bool(obj.get("success", False))
    email = (obj.get("order", {}).get("shipping_data", {}).get("email") or "").strip().lower()
    plan = (obj.get("payment_key_claims", {}).get("plan") or "pro").lower()
    user = db.query(User).filter(User.email == email).first() if email else None

    if user and success:
        user.plan = "team" if plan == "team" else "pro"
        user.billing_provider = "paymob"
        user.billing_customer_id = f"paymob_{tx_id}"
        log_audit(db, action="billing.paymob.paid", actor_id=user.id, target_type="user", target_id=user.id, details={"plan": user.plan})

    db.add(
        BillingEvent(
            user_id=user.id if user else None,
            provider="paymob",
            event_id=event_id,
            event_type="transaction_processed",
            user_email=email or None,
            payload_json=payload,
        )
    )
    db.commit()
    return {"status": "ok", "success": success}


@router.post("/dev/simulate-upgrade", response_model=UserOut)
def dev_simulate_upgrade(
    body: DevUpgradeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if ENV == "production":
        raise HTTPException(status_code=404, detail="Not found.")
    if body.plan == "free":
        _downgrade_user_and_team(db, current_user)
    else:
        current_user.plan = body.plan
    current_user.billing_provider = "dev"
    log_audit(db, action="billing.dev_switch", actor_id=current_user.id, target_type="user", target_id=current_user.id, details={"plan": body.plan})
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
