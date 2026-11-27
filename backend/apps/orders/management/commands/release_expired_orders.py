"""Expire unpaid pending Razorpay orders and release their finite inventory reservations."""
from django.core.management.base import BaseCommand

from apps.orders.services import release_expired_pending_orders


class Command(BaseCommand):
    help = 'Expire stale pending Razorpay orders past payment_expires_at and release reserved stock.'

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            '--limit',
            type=int,
            default=200,
            help='Maximum number of expired pending orders to sweep per invocation.',
        )

    def handle(self, *args, **options) -> None:
        limit = max(1, int(options['limit']))
        released = release_expired_pending_orders(limit=limit)
        self.stdout.write(self.style.SUCCESS(f'Expired and released {released} pending order(s).'))
