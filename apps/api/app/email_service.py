import logging
import smtplib
from email.message import EmailMessage
import dns.resolver
import dns.exception
import httpx
from email_validator import EmailNotValidError, validate_email

from .config import (
    BREVO_API_KEY,
    EMAIL_FROM,
    ENV,
    RESEND_API_KEY,
    SKIP_MX_CHECK,
    SMTP_HOST,
    SMTP_PASS,
    SMTP_PORT,
    SMTP_USER,
)

logger = logging.getLogger("inkpipe.email")

DISPOSABLE_DOMAINS = {
    "mailinator.com",
    "tempmail.com",
    "temp-mail.org",
    "10minutemail.com",
    "guerrillamail.com",
    "sharklasers.com",
    "yopmail.com",
    "trashmail.com",
    "getnada.com",
    "maildrop.cc",
    "fakeinbox.com",
    "dispostable.com",
    "throwawaymail.com",
    "mintemail.com",
    "mohmal.com",
}


def validate_real_email(raw_email: str) -> str:
    """
    Validates email format, blocks disposable burner domains, and checks live DNS MX
    records so only genuine domains (e.g., gmail.com, outlook.com, university/company
    domains) can register.
    """
    cleaned = raw_email.strip().lower()
    try:
        info = validate_email(cleaned, check_deliverability=False)
        normalized = info.normalized.lower()
        domain = info.domain.lower()
    except EmailNotValidError as exc:
        raise ValueError(f"Invalid email address: {exc}") from exc

    if domain in DISPOSABLE_DOMAINS:
        raise ValueError("Temporary or disposable email addresses are not allowed. Please use a real email like Gmail or your work/university email.")

    if SKIP_MX_CHECK:
        return normalized

    try:
        mx_records = dns.resolver.resolve(domain, "MX", lifetime=3.5)
        if not mx_records:
            raise ValueError(f"The email domain '@{domain}' cannot receive emails.")
    except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
        # RFC 5321 allows fallback to A record only if MX is absent, but NXDOMAIN means domain doesn't exist
        try:
            a_records = dns.resolver.resolve(domain, "A", lifetime=3.0)
            if not a_records:
                raise ValueError(f"The email domain '@{domain}' does not exist or cannot receive mail.")
        except Exception as exc:
            raise ValueError(
                f"The email domain '@{domain}' does not appear to be a real mail domain. Check for typos (e.g. gmail.com)."
            ) from exc
    except dns.exception.Timeout:
        # Don't lock out valid users during a transient DNS timeout
        logger.warning("DNS MX lookup timed out for domain=%s", domain)
    except Exception as exc:
        logger.warning("DNS MX check error for domain=%s: %s", domain, exc)

    return normalized


def send_email(to_email: str, subject: str, html_body: str, text_body: str) -> bool:
    """
    Sends transactional emails via Resend (HTTPS), Brevo (HTTPS), or SMTP.
    Uses HTTPS (port 443) providers first because Render Free blocks raw SMTP ports (587/465).
    """
    if RESEND_API_KEY and "onboarding@resend.dev" not in EMAIL_FROM:
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
                json={
                    "from": EMAIL_FROM,
                    "to": [to_email],
                    "subject": subject,
                    "html": html_body,
                    "text": text_body,
                },
                timeout=8.0,
            )
            if resp.status_code in (200, 201):
                return True
            logger.error("Resend rejected email (%s): %s", resp.status_code, resp.text)
        except Exception as exc:
            logger.error("Resend email failed: %s", exc)

    if BREVO_API_KEY:
        try:
            sender_email = SMTP_USER or (EMAIL_FROM.split("<")[-1].rstrip(">").strip() if "@" in EMAIL_FROM else "")
            resp = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json"},
                json={
                    "sender": {"name": "Inkpipe", "email": sender_email},
                    "to": [{"email": to_email}],
                    "subject": subject,
                    "htmlContent": html_body,
                    "textContent": text_body,
                },
                timeout=8.0,
            )
            if resp.status_code in (200, 201, 202):
                return True
            logger.error("Brevo rejected email (%s): %s", resp.status_code, resp.text)
        except Exception as exc:
            logger.error("Brevo email failed: %s", exc)

    if SMTP_HOST and SMTP_USER and SMTP_PASS:
        try:
            from_addr = EMAIL_FROM if "onboarding@resend.dev" not in EMAIL_FROM else f"Inkpipe <{SMTP_USER}>"
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = from_addr
            msg["To"] = to_email
            msg.set_content(text_body)
            msg.add_alternative(html_body, subtype="html")
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
                server.starttls()
                server.login(SMTP_USER, SMTP_PASS)
                server.send_message(msg)
            return True
        except Exception as exc:
            logger.error("SMTP email failed: %s", exc)
            return False

    if ENV != "production":
        logger.info("[DEV EMAIL] To=%s | Subject=%s | Body=%s", to_email, subject, text_body)
    return False
