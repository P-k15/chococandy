import os
import sys
import json
import django

sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'backend'))
os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings.dev'
django.setup()

from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()
user = User.objects.filter(is_staff=True).first()
if not user:
    print(json.dumps({'error': 'No staff user found'}))
    sys.exit(1)

refresh = RefreshToken.for_user(user)
tokens = {
    'access': str(refresh.access_token),
    'refresh': str(refresh),
    'user': {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'role': 'admin' if user.is_superuser else 'staff'
    }
}
print(json.dumps(tokens))
