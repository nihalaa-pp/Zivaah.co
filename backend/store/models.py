from decimal import Decimal
import re
import uuid

from django.conf import settings
from django.db import models
from django.urls import reverse


def extract_video_embed_url(raw_url):
    """Convert YouTube / YouTube Shorts / Vimeo links into embeddable iframe URLs."""
    if not raw_url:
        return ''
    url = raw_url.strip()
    yt_match = re.search(
        r'(?:youtube\.com/(?:watch\?v=|shorts/|embed/)|youtu\.be/)([A-Za-z0-9_-]{6,})',
        url,
    )
    if yt_match:
        vid = yt_match.group(1)
        return f'https://www.youtube.com/embed/{vid}?autoplay=1&mute=1&loop=1&playlist={vid}&rel=0'
    vimeo_match = re.search(r'vimeo\.com/(?:video/)?(\d+)', url)
    if vimeo_match:
        vid = vimeo_match.group(1)
        return f'https://player.vimeo.com/video/{vid}?autoplay=1&muted=1&loop=1'
    return ''


class Category(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    subtitle = models.CharField(max_length=160, blank=True)
    image = models.ImageField(upload_to='categories/', blank=True, null=True)
    display_order = models.PositiveIntegerField(default=0)
    is_featured = models.BooleanField(default=True)

    class Meta:
        ordering = ['display_order', 'name']
        verbose_name_plural = 'Categories'

    def __str__(self):
        return self.name


class Collection(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    tagline = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    accent_badge = models.CharField(max_length=60, default='SIGNATURE EDIT')
    banner_image = models.ImageField(upload_to='collections/', blank=True, null=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class HeroBanner(models.Model):
    eyebrow = models.CharField(max_length=80)
    title = models.CharField(max_length=140)
    subtitle = models.CharField(max_length=260)
    cta_text = models.CharField(max_length=50, default='Explore Collection')
    cta_url = models.CharField(max_length=200, default='/shop/')
    secondary_cta_text = models.CharField(max_length=50, blank=True)
    secondary_cta_url = models.CharField(max_length=200, blank=True)
    badge_text = models.CharField(max_length=50, blank=True)
    image = models.ImageField(upload_to='banners/')
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.title


class Dress(models.Model):
    name = models.CharField(max_length=220)
    slug = models.SlugField(max_length=220, unique=True)
    sku = models.CharField(max_length=60, unique=True)
    brand_line = models.CharField(max_length=150, default='ZIVAAH ATELIER')
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='dresses')
    collection = models.ForeignKey(
        Collection, on_delete=models.SET_NULL, null=True, blank=True, related_name='dresses'
    )
    short_description = models.CharField(max_length=500)
    description = models.TextField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    mrp = models.DecimalField(max_digits=10, decimal_places=2)
    fabric = models.CharField(max_length=160)
    occasion = models.CharField(max_length=200)
    fit_type = models.CharField(max_length=160, default='Tailored Flared Fit')
    neckline = models.CharField(max_length=160, default='Sculpted Sweetheart')
    care_instructions = models.CharField(max_length=500, default='Dry Clean Only')
    color_name = models.CharField(max_length=120)
    color_hex = models.CharField(max_length=7, default='#4E0E22')
    primary_image = models.ImageField(upload_to='dresses/')
    secondary_image = models.ImageField(upload_to='dresses/', blank=True, null=True)
    video = models.FileField(upload_to='dresses/videos/', blank=True, null=True)
    video_url = models.URLField(blank=True)
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=Decimal('4.8'))
    review_count = models.PositiveIntegerField(default=18)
    is_trending = models.BooleanField(default=False)
    is_new_arrival = models.BooleanField(default=False)
    is_bestseller = models.BooleanField(default=False)
    is_flash_deal = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_trending', '-created_at']
        verbose_name_plural = 'Dresses'

    def __str__(self):
        return self.name

    @property
    def discount_percent(self):
        if self.mrp and self.mrp > self.price:
            return int(round(((self.mrp - self.price) / self.mrp) * 100))
        return 0

    @property
    def savings(self):
        if self.mrp and self.mrp > self.price:
            return self.mrp - self.price
        return Decimal('0.00')

    def get_absolute_url(self):
        return reverse('store:dress_detail', args=[self.slug])

    @property
    def active_reel(self):
        return self.reels.filter(is_active=True).first()

    @property
    def video_src(self):
        if self.video:
            return self.video.url
        if self.video_url and not extract_video_embed_url(self.video_url):
            return self.video_url
        reel = self.active_reel
        if reel and reel.direct_video_src:
            return reel.direct_video_src
        return ''

    @property
    def video_embed_url(self):
        if self.video_url:
            embed = extract_video_embed_url(self.video_url)
            if embed:
                return embed
        reel = self.active_reel
        if reel and reel.embed_url:
            return reel.embed_url
        return ''

    @property
    def has_video(self):
        return bool(self.video_src or self.video_embed_url)


class DressReel(models.Model):
    title = models.CharField(max_length=140)
    caption = models.CharField(max_length=240, blank=True)
    dress = models.ForeignKey(
        Dress, on_delete=models.SET_NULL, null=True, blank=True, related_name='reels'
    )
    video_file = models.FileField(upload_to='reels/', blank=True, null=True)
    video_url = models.URLField(blank=True)
    thumbnail = models.ImageField(upload_to='reels/thumbs/', blank=True, null=True)
    duration_label = models.CharField(max_length=20, default='0:15')
    views_count = models.PositiveIntegerField(default=140)
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['display_order', '-created_at']

    def __str__(self):
        return self.title

    @property
    def poster_url(self):
        if self.thumbnail:
            return self.thumbnail.url
        if self.dress and self.dress.primary_image:
            return self.dress.primary_image.url
        return ''

    @property
    def embed_url(self):
        return extract_video_embed_url(self.video_url)

    @property
    def direct_video_src(self):
        if self.video_file:
            return self.video_file.url
        if self.video_url and not self.embed_url:
            return self.video_url
        return ''


class DressVariant(models.Model):
    SIZE_CHOICES = [
        ('XS', 'XS'),
        ('S', 'S'),
        ('M', 'M'),
        ('L', 'L'),
        ('XL', 'XL'),
        ('XXL', 'XXL'),
    ]
    dress = models.ForeignKey(Dress, on_delete=models.CASCADE, related_name='variants')
    size = models.CharField(max_length=5, choices=SIZE_CHOICES)
    stock = models.PositiveIntegerField(default=10)

    class Meta:
        unique_together = ('dress', 'size')
        ordering = ['id']

    def __str__(self):
        return f'{self.dress.name} ({self.size})'


class DressGalleryImage(models.Model):
    dress = models.ForeignKey(Dress, on_delete=models.CASCADE, related_name='gallery_images')
    image = models.ImageField(upload_to='dresses/')
    caption = models.CharField(max_length=120, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['display_order', 'id']


class Review(models.Model):
    dress = models.ForeignKey(Dress, on_delete=models.CASCADE, related_name='reviews')
    reviewer_name = models.CharField(max_length=100)
    rating = models.PositiveIntegerField(default=5)
    title = models.CharField(max_length=120)
    comment = models.TextField()
    verified_purchase = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.reviewer_name} - {self.dress.name}'


class Cart(models.Model):
    FREE_SHIPPING_THRESHOLD = Decimal('1499.00')
    STANDARD_SHIPPING = Decimal('99.00')
    PROMO_CODES = {
        'ZIVAAH15': Decimal('0.15'),
        'WORKWEAR20': Decimal('0.20'),
        'CASUAL10': Decimal('0.10'),
    }

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='bag',
    )
    session_key = models.CharField(max_length=64, unique=True, null=True, blank=True, db_index=True)
    promo_code = models.CharField(max_length=30, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        if self.user_id:
            return f'Bag (user:{self.user_id})'
        return f'Bag ({(self.session_key or "")[:8]})'

    @property
    def item_count(self):
        return sum(item.quantity for item in self.items.all())

    @property
    def subtotal(self):
        total = sum((item.line_total for item in self.items.select_related('dress')), Decimal('0.00'))
        return total

    @property
    def discount_rate(self):
        return self.PROMO_CODES.get(self.promo_code.upper(), Decimal('0.00'))

    @property
    def discount_amount(self):
        return (self.subtotal * self.discount_rate).quantize(Decimal('0.01'))

    @property
    def taxable_subtotal(self):
        return max(Decimal('0.00'), self.subtotal - self.discount_amount)

    @property
    def shipping_fee(self):
        if self.item_count == 0:
            return Decimal('0.00')
        if self.taxable_subtotal >= self.FREE_SHIPPING_THRESHOLD:
            return Decimal('0.00')
        return self.STANDARD_SHIPPING

    @property
    def total(self):
        return self.taxable_subtotal + self.shipping_fee

    @property
    def free_shipping_remaining(self):
        if self.taxable_subtotal >= self.FREE_SHIPPING_THRESHOLD:
            return Decimal('0.00')
        return self.FREE_SHIPPING_THRESHOLD - self.taxable_subtotal

    @property
    def free_shipping_progress(self):
        if self.FREE_SHIPPING_THRESHOLD <= 0:
            return 100
        pct = int(min(100, (self.taxable_subtotal / self.FREE_SHIPPING_THRESHOLD) * 100))
        return pct


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    dress = models.ForeignKey(Dress, on_delete=models.CASCADE)
    size = models.CharField(max_length=5, default='M')
    quantity = models.PositiveIntegerField(default=1)

    class Meta:
        unique_together = ('cart', 'dress', 'size')

    @property
    def line_total(self):
        return self.dress.price * self.quantity


class WishlistItem(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='wishlist_items',
    )
    session_key = models.CharField(max_length=64, blank=True, default='', db_index=True)
    dress = models.ForeignKey(Dress, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'dress'],
                condition=models.Q(user__isnull=False),
                name='uniq_wishlist_user_dress',
            ),
        ]
        ordering = ['-created_at']


class Order(models.Model):
    PAYMENT_CHOICES = [
        ('UPI', 'UPI / Instant Pay'),
        ('CARD', 'Credit / Debit Card'),
        ('COD', 'Cash on Delivery'),
    ]

    order_number = models.CharField(max_length=24, unique=True, blank=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders',
    )
    session_key = models.CharField(max_length=64, db_index=True)
    full_name = models.CharField(max_length=140)
    email = models.EmailField()
    phone = models.CharField(max_length=20)
    address_line = models.CharField(max_length=255)
    city = models.CharField(max_length=80)
    state = models.CharField(max_length=80)
    pincode = models.CharField(max_length=12)
    payment_method = models.CharField(max_length=12, choices=PAYMENT_CHOICES, default='UPI')
    promo_code = models.CharField(max_length=30, blank=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=24, default='CONFIRMED')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.order_number:
            self.order_number = f'ZVH-{uuid.uuid4().hex[:8].upper()}'
        super().save(*args, **kwargs)

    def __str__(self):
        return self.order_number


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    dress = models.ForeignKey(Dress, on_delete=models.SET_NULL, null=True)
    dress_name = models.CharField(max_length=180)
    size = models.CharField(max_length=5)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    @property
    def line_total(self):
        return self.unit_price * self.quantity


class NewsletterSubscriber(models.Model):
    email = models.EmailField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.email


class CustomerProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='customer_profile'
    )
    phone = models.CharField(max_length=20, blank=True)
    address_line = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=80, blank=True)
    state = models.CharField(max_length=80, blank=True)
    pincode = models.CharField(max_length=12, blank=True)
    offers_opt_in = models.BooleanField(default=True)
    last_offer_sent_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.user.username} profile'


class OfferNotificationLog(models.Model):
    CHANNEL_CHOICES = [
        ('EMAIL', 'Email'),
        ('WHATSAPP', 'WhatsApp'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='offer_logs',
    )
    recipient_name = models.CharField(max_length=140, blank=True)
    recipient_email = models.EmailField(blank=True)
    recipient_phone = models.CharField(max_length=30, blank=True)
    channel = models.CharField(max_length=16, choices=CHANNEL_CHOICES)
    trigger = models.CharField(max_length=32, default='LOGIN')
    subject = models.CharField(max_length=180)
    message_preview = models.TextField()
    promo_code = models.CharField(max_length=30, blank=True)
    status = models.CharField(max_length=20, default='PENDING')
    provider = models.CharField(max_length=40, blank=True)
    error_detail = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        target = self.recipient_email or self.recipient_phone or self.recipient_name
        return f'{self.channel} ({self.status}) -> {target}'


class AuthToken(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='auth_tokens'
    )
    key = models.CharField(max_length=64, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.key:
            self.key = uuid.uuid4().hex + uuid.uuid4().hex[:16]
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.user.username} ({self.key[:8]}...)'


class StoredMediaFile(models.Model):
    """Stores uploaded product/banner media bytes in DB so uploads survive ephemeral container resets."""

    name = models.CharField(max_length=255, unique=True)
    content_type = models.CharField(max_length=120, default='application/octet-stream')
    data = models.BinaryField()
    size = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.name} ({self.size} bytes)'
