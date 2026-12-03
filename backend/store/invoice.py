from decimal import Decimal
import io
import os

from django.conf import settings
from PIL import Image, ImageDraw, ImageFont


def _load_font(size, bold=False):
    candidates = [
        '/Library/Fonts/Arial Unicode.ttf',
        '/System/Library/Fonts/HelveticaNeue.ttc',
        '/System/Library/Fonts/Avenir Next.ttc',
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def _fmt_rs(value):
    try:
        num = int(round(Decimal(value)))
    except Exception:
        return f'Rs. {value}'
    s = str(num)
    if len(s) <= 3:
        return f'Rs. {s}'
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.insert(0, rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.insert(0, rest)
    return f"Rs. {','.join(groups)},{last3}"


def generate_order_invoice_pdf(order):
    """Render an A4 burgundy-and-gold Zivaah retail invoice as valid PDF bytes."""
    W, H = 1240, 1754
    BURGUNDY = (43, 6, 17)
    BURGUNDY_SOFT = (78, 14, 34)
    GOLD = (212, 175, 106)
    GOLD_LIGHT = (244, 226, 188)
    IVORY = (250, 246, 240)
    WARM_STRIP = (243, 236, 226)
    INK = (29, 13, 18)
    MUTED = (110, 88, 95)
    GREEN = (25, 93, 56)

    page = Image.new('RGB', (W, H), (255, 255, 255))
    draw = ImageDraw.Draw(page)

    f_title = _load_font(34, bold=True)
    f_h2 = _load_font(24, bold=True)
    f_body = _load_font(20)
    f_small = _load_font(17)
    f_tiny = _load_font(15)

    # Top Velvet Header Banner
    draw.rectangle([0, 0, W, 220], fill=BURGUNDY)
    draw.rectangle([0, 214, W, 220], fill=GOLD)

    logo_path = os.path.join(settings.BASE_DIR, 'static', 'images', 'zivaah-logo-gold.png')
    if os.path.exists(logo_path):
        logo = Image.open(logo_path).convert('RGBA')
        ratio = 82 / logo.height
        nw = int(logo.width * ratio)
        logo = logo.resize((nw, 82), Image.Resampling.LANCZOS)
        page.paste(logo, (68, 52), logo)
    else:
        draw.text((68, 72), 'ZIVAAH', fill=GOLD_LIGHT, font=f_title)

    draw.text((68, 152), 'Zivaah Workwear & Everyday Casuals', fill=GOLD_LIGHT, font=f_small)

    draw.text((W - 430, 56), 'RETAIL & TAX INVOICE', fill=GOLD_LIGHT, font=f_title)
    draw.text((W - 430, 106), f'Invoice / Order #: {order.order_number}', fill=(255, 255, 255), font=f_body)
    draw.text(
        (W - 430, 140),
        f'Date: {order.created_at.strftime("%d %b %Y, %I:%M %p")}',
        fill=GOLD_LIGHT,
        font=f_small,
    )

    # Address & Payment Summary Cards
    y = 265
    draw.rounded_rectangle([64, y, 600, y + 235], radius=14, fill=IVORY, outline=GOLD, width=2)
    draw.rounded_rectangle([636, y, W - 64, y + 235], radius=14, fill=IVORY, outline=GOLD, width=2)

    draw.text((92, y + 22), 'BILLED & SHIPPED TO', fill=BURGUNDY_SOFT, font=f_small)
    draw.text((92, y + 54), order.full_name, fill=INK, font=f_h2)
    draw.text((92, y + 92), order.address_line[:52], fill=INK, font=f_small)
    draw.text((92, y + 122), f'{order.city}, {order.state} - {order.pincode}', fill=INK, font=f_small)
    draw.text((92, y + 158), f'Phone: {order.phone}', fill=MUTED, font=f_small)
    draw.text((92, y + 188), f'Email: {order.email}', fill=MUTED, font=f_small)

    draw.text((666, y + 22), 'ORDER & PAYMENT DETAILS', fill=BURGUNDY_SOFT, font=f_small)
    draw.text((666, y + 54), 'Zivaah Workwear & Casuals', fill=INK, font=f_h2)
    draw.text((666, y + 94), f'Payment Method: {order.get_payment_method_display()}', fill=INK, font=f_small)
    draw.text((666, y + 126), f'Order Status: {order.status}', fill=GREEN, font=f_small)
    promo_lbl = order.promo_code if order.promo_code else 'None'
    draw.text((666, y + 158), f'Promo Applied: {promo_lbl}', fill=MUTED, font=f_small)
    draw.text((666, y + 188), 'Support: zivaah.co@gmail.com', fill=MUTED, font=f_small)

    # Items Table Header
    ty = 550
    draw.rectangle([64, ty, W - 64, ty + 54], fill=BURGUNDY)
    draw.text((84, ty + 14), '#', fill=GOLD_LIGHT, font=f_small)
    draw.text((145, ty + 14), 'DRESS SILHOUETTE', fill=GOLD_LIGHT, font=f_small)
    draw.text((690, ty + 14), 'SIZE', fill=GOLD_LIGHT, font=f_small)
    draw.text((790, ty + 14), 'QTY', fill=GOLD_LIGHT, font=f_small)
    draw.text((885, ty + 14), 'UNIT PRICE', fill=GOLD_LIGHT, font=f_small)
    draw.text((1045, ty + 14), 'AMOUNT', fill=GOLD_LIGHT, font=f_small)

    ry = ty + 62
    for idx, item in enumerate(order.items.all(), start=1):
        if idx % 2 == 0:
            draw.rectangle([64, ry - 4, W - 64, ry + 52], fill=WARM_STRIP)
        name_text = item.dress_name[:42] + ('...' if len(item.dress_name) > 42 else '')
        draw.text((84, ry + 10), str(idx), fill=INK, font=f_body)
        draw.text((145, ry + 10), name_text, fill=INK, font=f_body)
        draw.text((695, ry + 10), str(item.size), fill=INK, font=f_body)
        draw.text((800, ry + 10), str(item.quantity), fill=INK, font=f_body)
        draw.text((885, ry + 10), _fmt_rs(item.unit_price), fill=INK, font=f_body)
        draw.text((1045, ry + 10), _fmt_rs(item.line_total), fill=INK, font=f_body)
        ry += 60
        if ry > 1250:
            break

    draw.line([(64, ry + 12), (W - 64, ry + 12)], fill=GOLD, width=2)

    # Totals Box
    sy = max(ry + 45, 980)
    if sy > 1360:
        sy = ry + 30
    bx1, bx2 = 720, W - 64
    draw.rounded_rectangle([bx1, sy, bx2, sy + 245], radius=14, fill=IVORY, outline=GOLD, width=2)

    draw.text((bx1 + 28, sy + 24), 'Subtotal', fill=MUTED, font=f_body)
    draw.text((bx2 - 175, sy + 24), _fmt_rs(order.subtotal), fill=INK, font=f_body)

    if order.discount_amount > 0:
        draw.text((bx1 + 28, sy + 64), f'Promo ({order.promo_code})', fill=GREEN, font=f_body)
        draw.text((bx2 - 175, sy + 64), f'-{_fmt_rs(order.discount_amount)}', fill=GREEN, font=f_body)
    else:
        draw.text((bx1 + 28, sy + 64), 'Discount', fill=MUTED, font=f_body)
        draw.text((bx2 - 175, sy + 64), 'Rs. 0', fill=MUTED, font=f_body)

    ship_txt = 'FREE' if order.shipping_fee == 0 else _fmt_rs(order.shipping_fee)
    draw.text((bx1 + 28, sy + 104), 'Express Shipping', fill=MUTED, font=f_body)
    draw.text((bx2 - 175, sy + 104), ship_txt, fill=INK, font=f_body)

    draw.rectangle([bx1 + 16, sy + 158, bx2 - 16, sy + 224], fill=BURGUNDY)
    draw.text((bx1 + 32, sy + 178), 'TOTAL PAID', fill=GOLD_LIGHT, font=f_h2)
    draw.text((bx2 - 185, sy + 178), _fmt_rs(order.total_amount), fill=(255, 255, 255), font=f_h2)

    # Footer Note
    draw.line([(64, H - 135), (W - 64, H - 135)], fill=GOLD, width=1)
    draw.text(
        (68, H - 110),
        'Thank you for choosing Zivaah. Enjoy 14-day hassle-free size exchanges on all office & casual wear.',
        fill=BURGUNDY_SOFT,
        font=f_small,
    )
    draw.text(
        (68, H - 78),
        'Contact: zivaah.co@gmail.com  |  Phone/WhatsApp: +91 83300 72698, +91 94000 37023, +91 77363 82335',
        fill=MUTED,
        font=f_tiny,
    )

    out = io.BytesIO()
    page.save(out, format='PDF', resolution=150.0)
    return out.getvalue()
