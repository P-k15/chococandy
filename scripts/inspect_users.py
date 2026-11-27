from pathlib import Path
import sys, os, django
backend_dir = Path(r'C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\backend')
sys.path.insert(0, str(backend_dir))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.dev')
django.setup()

from django.contrib.auth import get_user_model
from apps.accounts.models import CustomerProfile
User = get_user_model()
for uid in [10, 11]:
    u = User.objects.get(id=uid)
    prof = CustomerProfile.objects.filter(user=u).first()
    print(f'User {u.id}: username={u.username}, email={u.email}, first_name="{u.first_name}", last_name="{u.last_name}", is_staff={u.is_staff}')
    if prof:
        print(f'   Profile: phone={prof.phone_number}, dob={prof.date_of_birth}')
    else:
        print('   No CustomerProfile')
