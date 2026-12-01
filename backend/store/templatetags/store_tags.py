from decimal import Decimal
from django import template

register = template.Library()


@register.filter
def inr(value):
    """Format numeric price cleanly as Indian Rupees (e.g. ₹6,490)."""
    try:
        num = int(round(Decimal(value)))
    except Exception:
        return f'₹{value}'
    s = str(num)
    if len(s) <= 3:
        return f'₹{s}'
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.insert(0, rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.insert(0, rest)
    return f"₹{','.join(groups)},{last3}"

