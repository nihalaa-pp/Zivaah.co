from django.urls import path

from . import api_views, manage_api_views

app_name = 'store'

urlpatterns = [
    # Storefront Public & Customer APIs
    path('api/bootstrap/', api_views.store_bootstrap_api, name='store_bootstrap_api'),
    path('api/home/', api_views.home_api, name='home_api'),
    path('api/shop/', api_views.shop_api, name='shop_api'),
    path('api/dresses/<slug:slug>/', api_views.dress_detail_api, name='dress_detail_api'),
    path('api/dresses/<slug:slug>/review/', api_views.dress_review_api, name='dress_review_api'),
    path('api/reels/', api_views.reels_api, name='reels_api'),
    path('api/reels/<int:pk>/view/', api_views.reel_view_count_api, name='reel_view_count_api'),
    path('api/atelier/', api_views.atelier_api, name='atelier_api'),
    path('api/search/', api_views.search_suggest_api, name='search_suggest_api'),

    # Bag & Wishlist APIs
    path('api/bag/', api_views.bag_api, name='bag_api'),
    path('api/bag/add/', api_views.bag_add_api, name='bag_add_api'),
    path('api/bag/update/', api_views.bag_update_api, name='bag_update_api'),
    path('api/bag/promo/', api_views.bag_promo_api, name='bag_promo_api'),
    path('api/wishlist/', api_views.wishlist_api, name='wishlist_api'),
    path('api/wishlist/toggle/', api_views.wishlist_toggle_api, name='wishlist_toggle_api'),

    # Checkout, Orders & PDF Invoice APIs
    path('api/checkout/summary/', api_views.checkout_summary_api, name='checkout_summary_api'),
    path('api/checkout/', api_views.checkout_submit_api, name='checkout_submit_api'),
    path('api/orders/<str:order_number>/', api_views.order_detail_api, name='order_detail_api'),
    path('api/orders/<str:order_number>/invoice.pdf', api_views.order_invoice_pdf_api, name='order_invoice_pdf_api'),

    # Customer Auth & My Orders
    path('api/auth/login/', api_views.auth_login_api, name='auth_login_api'),
    path('api/auth/register/', api_views.auth_register_api, name='auth_register_api'),
    path('api/auth/logout/', api_views.auth_logout_api, name='auth_logout_api'),
    path('api/account/orders/', api_views.my_orders_api, name='my_orders_api'),
    path('api/account/preferences/', api_views.account_preferences_api, name='account_preferences_api'),

    # Chatbot & Newsletter
    path('api/chatbot/', api_views.chatbot_api, name='chatbot_api'),
    path('api/newsletter/', api_views.newsletter_api, name='newsletter_api'),

    # Store Admin APIs (Bearer Token protected)
    path('api/manage/login/', manage_api_views.manage_login_api, name='manage_login_api'),
    path('api/manage/logout/', manage_api_views.manage_logout_api, name='manage_logout_api'),
    path('api/manage/dashboard/', manage_api_views.manage_dashboard_api, name='manage_dashboard_api'),
    path('api/manage/dresses/', manage_api_views.manage_dresses_api, name='manage_dresses_api'),
    path('api/manage/dresses/<int:pk>/', manage_api_views.manage_dress_detail_api, name='manage_dress_detail_api'),
    path('api/manage/dresses/<int:pk>/toggle/', manage_api_views.manage_dress_toggle_api, name='manage_dress_toggle_api'),
    path('api/manage/reels/', manage_api_views.manage_reels_api, name='manage_reels_api'),
    path('api/manage/reels/<int:pk>/', manage_api_views.manage_reel_detail_api, name='manage_reel_detail_api'),
    path('api/manage/categories/', manage_api_views.manage_categories_api, name='manage_categories_api'),
    path('api/manage/categories/<str:entity>/<int:pk>/', manage_api_views.manage_category_delete_api, name='manage_category_delete_api'),
    path('api/manage/banners/', manage_api_views.manage_banners_api, name='manage_banners_api'),
    path('api/manage/banners/<int:pk>/', manage_api_views.manage_banner_action_api, name='manage_banner_action_api'),
    path('api/manage/orders/', manage_api_views.manage_orders_api, name='manage_orders_api'),
    path('api/manage/orders/<int:pk>/', manage_api_views.manage_order_detail_api, name='manage_order_detail_api'),
    path('api/manage/campaigns/', manage_api_views.manage_campaigns_api, name='manage_campaigns_api'),
]
