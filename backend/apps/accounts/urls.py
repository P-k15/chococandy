"""URL routing for /api/auth/ endpoints."""
from django.urls import path

from .views import (
    ChangePasswordView,
    ChococandyTokenRefreshView,
    CocodlyTokenRefreshView,
    CurrentUserProfileView,
    ForgotPasswordView,
    LoginView,
    LogoutView,
    RegisterView,
    ResetPasswordView,
)

app_name = 'accounts'

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('token/refresh/', ChococandyTokenRefreshView.as_view(), name='auth-token-refresh'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('me/', CurrentUserProfileView.as_view(), name='auth-me'),
    path('password/forgot/', ForgotPasswordView.as_view(), name='auth-password-forgot'),
    path('password/reset/', ResetPasswordView.as_view(), name='auth-password-reset'),
    path('password/change/', ChangePasswordView.as_view(), name='auth-password-change'),
]
