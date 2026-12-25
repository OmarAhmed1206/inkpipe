import os
from dotenv import load_dotenv

load_dotenv()

ENV = os.getenv("ENV", "development")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./inkpipe.db")
JWT_SECRET = os.getenv("JWT_SECRET", "inkpipe-dev-secret-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "168"))  # 7 days

FRONTEND_ORIGINS = [
    o.strip()
    for o in os.getenv("FRONTEND_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if o.strip()
]

# Email delivery (Resend, Brevo HTTPS API, or SMTP)
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "")
EMAIL_FROM = os.getenv("EMAIL_FROM", "Inkpipe <no-reply@inkpipe.app>")
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
SKIP_MX_CHECK = os.getenv("SKIP_MX_CHECK", "0") == "1"

# Payment Providers
LEMONSQUEEZY_WEBHOOK_SECRET = os.getenv("LEMONSQUEEZY_WEBHOOK_SECRET", "dev-ls-secret")
LEMONSQUEEZY_PRO_CHECKOUT_URL = os.getenv("LEMONSQUEEZY_PRO_CHECKOUT_URL", "")
LEMONSQUEEZY_TEAM_CHECKOUT_URL = os.getenv("LEMONSQUEEZY_TEAM_CHECKOUT_URL", "")

PAYPAL_CLIENT_ID = os.getenv("PAYPAL_CLIENT_ID", "")
PAYPAL_CLIENT_SECRET = os.getenv("PAYPAL_CLIENT_SECRET", "")
PAYPAL_WEBHOOK_ID = os.getenv("PAYPAL_WEBHOOK_ID", "")
PAYPAL_MODE = os.getenv("PAYPAL_MODE", "sandbox")  # sandbox | live

PAYMOB_API_KEY = os.getenv("PAYMOB_API_KEY", "")
PAYMOB_HMAC_SECRET = os.getenv("PAYMOB_HMAC_SECRET", "dev-paymob-secret")
PAYMOB_INTEGRATION_ID = os.getenv("PAYMOB_INTEGRATION_ID", "")
PAYMOB_IFRAME_ID = os.getenv("PAYMOB_IFRAME_ID", "")

# Strict Plan Quotas
FREE_MAX_FILES_PER_BATCH = 5
FREE_MAX_DAILY_RUNS = 5
FREE_MAX_CLOUD_RECIPES = 3
PRO_MAX_FILES_PER_BATCH = 250
TEAM_MAX_SEATS = 5
