from decimal import Decimal

from django.test import TestCase
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import identify_hasher
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from .models import Category, DeliveryZone, Product, Review


@override_settings(MIDDLEWARE=[
    middleware for middleware in settings.MIDDLEWARE
    if middleware != "whitenoise.middleware.WhiteNoiseMiddleware"
])
class AdminAuthenticationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = get_user_model().objects.create_user(
            username="auth-test-admin",
            email="auth-test-admin@example.com",
            password="Sufficiently-Strong-Test-Password-41",
            is_staff=True,
        )

    def csrf_token(self):
        response = self.client.get("/api/auth/csrf/")
        self.assertEqual(response.status_code, 200)
        return response.json()["csrfToken"]

    def login(self, username=None, password="Sufficiently-Strong-Test-Password-41"):
        return self.client.post(
            "/api/admin/login/",
            {"username": username or self.user.username, "password": password},
            format="json",
            HTTP_X_CSRFTOKEN=self.csrf_token(),
        )

    def test_valid_password_opens_dashboard_and_session_survives_refresh(self):
        response = self.login()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["username"], self.user.username)

        for _ in range(2):
            dashboard = self.client.get("/api/admin/dashboard/stats/")
            self.assertEqual(dashboard.status_code, 200)

    def test_wrong_password_is_rejected_without_authenticating(self):
        response = self.login(password="definitely-the-wrong-password")
        self.assertEqual(response.status_code, 400)
        self.assertNotIn("sessionid", self.client.cookies)

    def test_non_staff_user_cannot_login_to_admin(self):
        customer = get_user_model().objects.create_user(
            username="auth-test-customer",
            password="Sufficiently-Strong-Test-Password-41",
        )
        response = self.login(username=customer.username)
        self.assertEqual(response.status_code, 403)
        dashboard = self.client.get("/api/admin/dashboard/stats/")
        self.assertEqual(dashboard.status_code, 403)

    def test_unauthenticated_user_cannot_open_dashboard(self):
        response = self.client.get("/api/admin/dashboard/stats/")
        self.assertEqual(response.status_code, 403)

    def test_staff_mutations_require_csrf_after_login(self):
        self.assertEqual(self.login().status_code, 200)
        response = self.client.post(
            "/api/admin/products/",
            {},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

        response = self.client.post(
            "/api/admin/products/",
            {},
            format="json",
            HTTP_X_CSRFTOKEN=self.csrf_token(),
        )
        self.assertEqual(response.status_code, 400)

    def test_logout_clears_session_and_password_is_hashed(self):
        self.assertEqual(self.login().status_code, 200)
        response = self.client.post(
            "/api/auth/logout/",
            {},
            format="json",
            HTTP_X_CSRFTOKEN=self.csrf_token(),
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get("/api/admin/dashboard/stats/").status_code, 403)

        self.user.refresh_from_db()
        self.assertNotEqual(self.user.password, "Sufficiently-Strong-Test-Password-41")
        self.assertEqual(identify_hasher(self.user.password).algorithm, "pbkdf2_sha256")
        self.assertTrue(self.user.check_password("Sufficiently-Strong-Test-Password-41"))


@override_settings(MIDDLEWARE=[
    middleware for middleware in settings.MIDDLEWARE
    if middleware != "whitenoise.middleware.WhiteNoiseMiddleware"
])
class StoreApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        category = Category.objects.create(name="Furniture", slug="furniture")
        self.product = Product.objects.create(category=category, name="Shelf", slug="shelf", price=Decimal("1000"), discount_price=Decimal("800"), stock=5, is_active=True)
        self.zone = DeliveryZone.objects.create(name="Dhaka", charge=Decimal("80"))

    def test_health_reports_database(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["database"], "ok")

    def test_order_uses_discount_and_delivery_charge(self):
        response = self.client.post("/api/orders/", {"customer_name": "Test", "email": "test@example.com", "phone": "01700000000", "address": "Dhaka", "delivery_zone_id": self.zone.id, "payment_method": "cod", "items": [{"product_id": self.product.id, "quantity": 2}]}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["total"], "1680.00")
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)

    def test_unapproved_reviews_are_not_public(self):
        Review.objects.create(product=self.product, customer_name="Pending", rating=1, comment="hidden")
        Review.objects.create(product=self.product, customer_name="Approved", rating=5, comment="visible", is_approved=True)
        response = self.client.get("/api/products/shelf/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["customer_name"] for item in response.json()["reviews"]], ["Approved"])
