from datetime import timedelta
import html
import json
import os
import re
import threading
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import close_old_connections
from django.utils import timezone

from .models import CustomerProfile, Dress, OfferNotificationLog


def normalize_whatsapp_number(raw_phone):
    """Normalize Indian/international numbers into digits-only WhatsApp format (e.g. 919847012345)."""
    digits = re.sub(r'\D', '', str(raw_phone or ''))
    if not digits:
        return ''
    if len(digits) == 10 and digits[0] in '6789':
        return '91' + digits
    if len(digits) == 11 and digits.startswith('0'):
        return '91' + digits[1:]
    if len(digits) < 10:
        return ''
    return digits


def resolve_store_url(request=None):
    if request is not None:
        origin = (request.headers.get('Origin') or '').strip().rstrip('/')
        if origin.startswith('http://') or origin.startswith('https://'):
            return origin
    return getattr(settings, 'FRONTEND_STORE_URL', 'https://zivaah.co').rstrip('/')


def build_whatsapp_link(raw_phone, message_text):
    digits = normalize_whatsapp_number(raw_phone)
    encoded = urllib.parse.quote(message_text or '')
    if digits:
        return f'https://wa.me/{digits}?text={encoded}'
    return f'https://wa.me/?text={encoded}'


def get_notification_channel_status():
    resend_ok = bool(os.environ.get('RESEND_API_KEY'))
    brevo_ok = bool(os.environ.get('BREVO_API_KEY'))
    smtp_ok = bool(
        getattr(settings, 'EMAIL_HOST', '')
        and getattr(settings, 'EMAIL_HOST_USER', '')
        and getattr(settings, 'EMAIL_HOST_PASSWORD', '')
    )
    if resend_ok:
        email_provider = 'Resend API (Active)'
    elif brevo_ok:
        email_provider = 'Brevo API (Active)'
    elif smtp_ok:
        email_provider = 'SMTP Email (Active)'
    else:
        email_provider = 'Not Configured (Preview Mode)'

    wa_ok = bool(
        os.environ.get('WHATSAPP_ACCESS_TOKEN')
        and os.environ.get('WHATSAPP_PHONE_NUMBER_ID')
    )
    return {
        'email_configured': resend_ok or brevo_ok or smtp_ok,
        'email_provider': email_provider,
        'whatsapp_configured': wa_ok,
        'whatsapp_provider': 'Meta WhatsApp Cloud API (Active)' if wa_ok else '1-Click WhatsApp Mode (Preview)',
    }


def _top_featured_offers():
    qs = Dress.objects.filter(is_active=True, is_flash_deal=True)
    if not qs.exists():
        qs = Dress.objects.filter(is_active=True)
    return [
        {
            'name': d.name,
            'price': int(d.price),
            'mrp': int(d.mrp),
            'discount': d.discount_percent,
            'slug': d.slug,
            'fabric': d.fabric,
        }
        for d in qs[:3]
    ]


def build_offer_copy(recipient_name, headline, body_text, promo_code, store_url, dresses=None):
    first_name = (recipient_name or 'Patron').split()[0]
    promo = (promo_code or 'ZIVAAH15').strip().upper()
    shop_url = f'{store_url}/shop.html?tag=flash'
    dresses = dresses if dresses is not None else _top_featured_offers()

    deals_lines = '\n'.join(
        f"• {d['name']} — ₹{d['price']:,}" + (f" ({d['discount']}% OFF)" if d['discount'] > 0 else '')
        for d in dresses
    )

    wa_text = (
        f"✨ *ZIVAAH ATELIER — EXCLUSIVE OFFER FOR {first_name.upper()}* ✨\n\n"
        f"{headline}\n"
        f"{body_text}\n\n"
        f"🎁 *Extra Privilege Code:* *{promo}*\n"
        f"🚚 Free Express Shipping above ₹1,499\n"
        + (f"\n*Curated Picks Right Now:*\n{deals_lines}\n" if deals_lines else '')
        + f"\nShop Now 👉 {shop_url}"
        + "\n\n📸 Instagram: https://www.instagram.com/zivaah.co"
        + "\n📞 Helpdesk: +91 83300 72698 | +91 94000 37023 | +91 77363 82335"
    )

    cards_html = ''.join(
        f"""
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #efe6da;">
            <strong style="color:#2b0611;font-size:15px;">{html.escape(d['name'])}</strong><br/>
            <span style="color:#745d64;font-size:13px;">{html.escape(d['fabric'])} &bull; </span>
            <strong style="color:#5c1329;font-size:14px;">&#8377;{d['price']:,}</strong>
            {f'<span style="color:#195d38;font-weight:700;font-size:12px;"> ({d["discount"]}% OFF)</span>' if d['discount'] > 0 else ''}
          </td>
        </tr>
        """
        for d in dresses
    )

    email_html = f"""
    <!DOCTYPE html>
    <html>
    <body style="margin:0;padding:24px;background:#faf6f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1d0d12;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #d4af6a;border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#2b0611,#180208);padding:26px 24px;text-align:center;color:#f4e2bc;">
            <div style="font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#d4af6a;">ZIVAAH WORKWEAR &amp; CASUALS</div>
            <h1 style="margin:8px 0 0;font-size:26px;font-weight:600;color:#ffffff;">{html.escape(headline)}</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:24px;">
            <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi <strong>{html.escape(first_name)}</strong>,</p>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#3e2c32;">{html.escape(body_text)}</p>
            <div style="background:#faf6f0;border:1.5px dashed #b0863e;border-radius:12px;padding:16px;text-align:center;margin-bottom:20px;">
              <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#745d64;">APPLY AT CHECKOUT</div>
              <div style="font-size:24px;font-weight:700;letter-spacing:0.12em;color:#2b0611;margin:6px 0;">{html.escape(promo)}</div>
              <div style="font-size:12px;color:#5c1329;">Extra savings + Free Express Shipping above &#8377;1,499</div>
            </div>
            {f'<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;border:1px solid #efe6da;border-radius:10px;">{cards_html}</table>' if cards_html else ''}
            <div style="text-align:center;">
              <a href="{html.escape(shop_url)}" style="display:inline-block;background:#2b0611;color:#f4e2bc;text-decoration:none;padding:13px 28px;border-radius:999px;font-size:13px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">Explore Offer Edit &rarr;</a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="background:#f2ebe1;padding:16px 24px;text-align:center;font-size:12px;color:#745d64;line-height:1.6;">
            <strong>Zivaah</strong> &bull; <a href="mailto:zivaah.co@gmail.com" style="color:#5c1329;">zivaah.co@gmail.com</a><br/>
            Call / WhatsApp: +91 83300 72698 &bull; +91 94000 37023 &bull; +91 77363 82335<br/>
            <a href="https://www.instagram.com/zivaah.co" style="color:#5c1329;font-weight:600;">Instagram</a> &bull;
            <a href="https://www.facebook.com/share/19fn7Dytcu/?mibextid=wwXIfr" style="color:#5c1329;font-weight:600;">Facebook</a> &bull;
            <a href="https://www.youtube.com/@Zivaah-clothing" style="color:#5c1329;font-weight:600;">YouTube</a>
          </td>
        </tr>
      </table>
    </body>
    </html>
    """
    return wa_text, email_html


def _send_email(to_email, subject, plain_text, html_body):
    resend_key = os.environ.get('RESEND_API_KEY', '').strip()
    brevo_key = os.environ.get('BREVO_API_KEY', '').strip()
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'Zivaah Studio <zivaah.co@gmail.com>')

    if resend_key:
        try:
            payload = json.dumps({
                'from': os.environ.get('RESEND_FROM_EMAIL', 'Zivaah <onboarding@resend.dev>'),
                'to': [to_email],
                'subject': subject,
                'text': plain_text,
                'html': html_body,
            }).encode('utf-8')
            req = urllib.request.Request(
                'https://api.resend.com/emails',
                data=payload,
                headers={
                    'Authorization': f'Bearer {resend_key}',
                    'Content-Type': 'application/json',
                },
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if 200 <= resp.status < 300:
                    return 'SENT', 'resend', ''
                return 'FAILED', 'resend', f'HTTP {resp.status}'
        except Exception as exc:
            return 'FAILED', 'resend', str(exc)[:300]

    if brevo_key:
        try:
            sender_email = os.environ.get('BREVO_SENDER_EMAIL') or getattr(settings, 'EMAIL_HOST_USER', '') or 'zivaah.co@gmail.com'
            payload = json.dumps({
                'sender': {'name': 'Zivaah Atelier', 'email': sender_email},
                'to': [{'email': to_email}],
                'subject': subject,
                'textContent': plain_text,
                'htmlContent': html_body,
            }).encode('utf-8')
            req = urllib.request.Request(
                'https://api.brevo.com/v3/smtp/email',
                data=payload,
                headers={
                    'api-key': brevo_key,
                    'Content-Type': 'application/json',
                },
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if 200 <= resp.status < 300:
                    return 'SENT', 'brevo', ''
                return 'FAILED', 'brevo', f'HTTP {resp.status}'
        except Exception as exc:
            return 'FAILED', 'brevo', str(exc)[:300]

    if getattr(settings, 'EMAIL_HOST', '') and getattr(settings, 'EMAIL_HOST_USER', '') and getattr(settings, 'EMAIL_HOST_PASSWORD', ''):
        try:
            msg = EmailMultiAlternatives(subject, plain_text, from_email, [to_email])
            msg.attach_alternative(html_body, 'text/html')
            msg.send(fail_silently=False)
            return 'SENT', 'smtp', ''
        except Exception as exc:
            return 'FAILED', 'smtp', str(exc)[:300]

    return 'SIMULATED', 'email_preview_only', 'Set RESEND_API_KEY, BREVO_API_KEY, or SMTP env vars on Render for live delivery.'


def _send_whatsapp(raw_phone, message_text, template_params=None):
    digits = normalize_whatsapp_number(raw_phone)
    if not digits:
        return 'FAILED', 'wa_no_number', 'Valid mobile number required.'

    wa_token = os.environ.get('WHATSAPP_ACCESS_TOKEN', '').strip()
    phone_id = os.environ.get('WHATSAPP_PHONE_NUMBER_ID', '').strip()
    template_name = os.environ.get('WHATSAPP_TEMPLATE_NAME', '').strip()

    if wa_token and phone_id:
        try:
            if template_name:
                body = {
                    'messaging_product': 'whatsapp',
                    'to': digits,
                    'type': 'template',
                    'template': {
                        'name': template_name,
                        'language': {'code': os.environ.get('WHATSAPP_TEMPLATE_LANG', 'en')},
                    },
                }
                if template_params and os.environ.get('WHATSAPP_TEMPLATE_HAS_PARAMS', '').lower() in ('1', 'true'):
                    body['template']['components'] = [
                        {
                            'type': 'body',
                            'parameters': [{'type': 'text', 'text': str(p)} for p in template_params],
                        }
                    ]
            else:
                body = {
                    'messaging_product': 'whatsapp',
                    'to': digits,
                    'type': 'text',
                    'text': {'preview_url': True, 'body': message_text},
                }
            req = urllib.request.Request(
                f'https://graph.facebook.com/v21.0/{phone_id}/messages',
                data=json.dumps(body).encode('utf-8'),
                headers={
                    'Authorization': f'Bearer {wa_token}',
                    'Content-Type': 'application/json',
                },
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if 200 <= resp.status < 300:
                    return 'SENT', 'meta_whatsapp', ''
                return 'FAILED', 'meta_whatsapp', f'HTTP {resp.status}'
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode('utf-8', errors='ignore')[:300]
            return 'FAILED', 'meta_whatsapp', f'HTTP {exc.code}: {err_body}'
        except Exception as exc:
            return 'FAILED', 'meta_whatsapp', str(exc)[:300]

    return 'SIMULATED', 'wa_me_ready', 'Set WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID for automatic sending, or click Open WhatsApp in Admin.'


def _deliver_batch(targets, subject, headline, body_text, promo_code, store_url, trigger, channels, dresses):
    try:
        for t in targets:
            name = t.get('name') or 'Zivaah Patron'
            email = (t.get('email') or '').strip()
            phone = (t.get('phone') or '').strip()
            user_id = t.get('user_id')

            wa_text, email_html = build_offer_copy(name, headline, body_text, promo_code, store_url, dresses=dresses)

            if 'EMAIL' in channels and email:
                st, prov, err = _send_email(email, subject, wa_text, email_html)
                OfferNotificationLog.objects.create(
                    user_id=user_id,
                    recipient_name=name,
                    recipient_email=email,
                    channel='EMAIL',
                    trigger=trigger,
                    subject=subject,
                    message_preview=wa_text[:500],
                    promo_code=promo_code,
                    status=st,
                    provider=prov,
                    error_detail=err,
                )

            if 'WHATSAPP' in channels and normalize_whatsapp_number(phone):
                st, prov, err = _send_whatsapp(phone, wa_text, template_params=[name.split()[0], promo_code])
                OfferNotificationLog.objects.create(
                    user_id=user_id,
                    recipient_name=name,
                    recipient_phone=phone,
                    channel='WHATSAPP',
                    trigger=trigger,
                    subject=subject,
                    message_preview=wa_text[:500],
                    promo_code=promo_code,
                    status=st,
                    provider=prov,
                    error_detail=err,
                )
    finally:
        close_old_connections()


def dispatch_login_welcome_offers(user, store_url, trigger='LOGIN', force=False):
    if not user:
        return False
    profile, _ = CustomerProfile.objects.get_or_create(user=user)
    if not profile.offers_opt_in:
        return False

    now = timezone.now()
    if not force and trigger == 'LOGIN' and profile.last_offer_sent_at:
        if now - profile.last_offer_sent_at < timedelta(hours=24):
            return False

    profile.last_offer_sent_at = now
    profile.save(update_fields=['last_offer_sent_at'])

    if trigger == 'WELCOME':
        subject = 'Welcome to Zivaah! Unlock 15% Off + Workwear Flash Offers'
        headline = 'Welcome to the Zivaah Circle — Enjoy 15% Off Today!'
        body_text = (
            'Thank you for joining Zivaah! As a member privilege, take 15% off your first '
            'workwear or casual dress with code ZIVAAH15, or 20% off curated styles with WORKWEAR20.'
        )
        promo = 'ZIVAAH15'
    else:
        subject = 'Exclusive Zivaah Offers Waiting For You — Up to 20% Off'
        headline = 'Welcome Back — Today’s Member Workwear Privileges'
        body_text = (
            'Good to see you back at Zivaah! Here are today’s flash savings on tailored shirt dresses, '
            'wrap midis, and breathable linen silhouettes just for you.'
        )
        promo = 'WORKWEAR20'

    targets = [{
        'user_id': user.id,
        'name': user.get_full_name() or user.username,
        'email': user.email,
        'phone': profile.phone,
    }]
    dresses = _top_featured_offers()
    channels = ('EMAIL', 'WHATSAPP')

    if getattr(settings, 'SYNC_NOTIFICATIONS', False):
        _deliver_batch(targets, subject, headline, body_text, promo, store_url, trigger, channels, dresses)
    else:
        threading.Thread(
            target=_deliver_batch,
            args=(targets, subject, headline, body_text, promo, store_url, trigger, channels, dresses),
            daemon=True,
        ).start()
    return True


def dispatch_campaign_broadcast(targets, subject, headline, body_text, promo_code, store_url, channels):
    dresses = _top_featured_offers()
    if getattr(settings, 'SYNC_NOTIFICATIONS', False):
        _deliver_batch(targets, subject, headline, body_text, promo_code, store_url, 'CAMPAIGN', channels, dresses)
    else:
        threading.Thread(
            target=_deliver_batch,
            args=(targets, subject, headline, body_text, promo_code, store_url, 'CAMPAIGN', channels, dresses),
            daemon=True,
        ).start()


def dispatch_newsletter_welcome(email, store_url):
    targets = [{'user_id': None, 'name': 'VIP Subscriber', 'email': email, 'phone': ''}]
    dresses = _top_featured_offers()
    subject = 'Welcome to Zivaah! Your 15% Off Code ZIVAAH15 Inside'
    headline = 'Welcome to the Workday Edit — Unlock 15% Off'
    body_text = 'Thank you for subscribing to Zivaah! Apply code ZIVAAH15 on your favourite workwear or casual dress.'
    if getattr(settings, 'SYNC_NOTIFICATIONS', False):
        _deliver_batch(targets, subject, headline, body_text, 'ZIVAAH15', store_url, 'NEWSLETTER', ('EMAIL',), dresses)
    else:
        threading.Thread(
            target=_deliver_batch,
            args=(targets, subject, headline, body_text, 'ZIVAAH15', store_url, 'NEWSLETTER', ('EMAIL',), dresses),
            daemon=True,
        ).start()
