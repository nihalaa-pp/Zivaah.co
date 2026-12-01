from django.contrib import admin

from .models import (
    Cart,
    CartItem,
    Category,
    Collection,
    CustomerProfile,
    Dress,
    DressGalleryImage,
    DressReel,
    DressVariant,
    HeroBanner,
    NewsletterSubscriber,
    OfferNotificationLog,
    Order,
    OrderItem,
    Review,
    WishlistItem,
)


class DressVariantInline(admin.TabularInline):
    model = DressVariant
    extra = 1


class DressGalleryInline(admin.TabularInline):
    model = DressGalleryImage
    extra = 1


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'display_order', 'is_featured')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Collection)
class CollectionAdmin(admin.ModelAdmin):
    list_display = ('name', 'accent_badge', 'display_order', 'is_active')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(HeroBanner)
class HeroBannerAdmin(admin.ModelAdmin):
    list_display = ('title', 'eyebrow', 'display_order', 'is_active')


@admin.register(Dress)
class DressAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'sku',
        'category',
        'price',
        'mrp',
        'is_trending',
        'is_new_arrival',
        'is_active',
    )
    list_filter = ('category', 'collection', 'occasion', 'fabric', 'is_trending', 'is_active')
    search_fields = ('name', 'sku', 'fabric', 'color_name')
    prepopulated_fields = {'slug': ('name',)}
    inlines = [DressVariantInline, DressGalleryInline]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('dress', 'reviewer_name', 'rating', 'created_at')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_number', 'full_name', 'total_amount', 'payment_method', 'status', 'created_at')
    inlines = [OrderItemInline]


@admin.register(DressReel)
class DressReelAdmin(admin.ModelAdmin):
    list_display = ('title', 'dress', 'duration_label', 'views_count', 'is_active', 'display_order')
    list_filter = ('is_active',)


admin.site.register(Cart)
admin.site.register(CartItem)
admin.site.register(WishlistItem)
admin.site.register(NewsletterSubscriber)
admin.site.register(CustomerProfile)
admin.site.register(OfferNotificationLog)
