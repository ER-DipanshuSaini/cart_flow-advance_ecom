from datetime import timedelta

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import Coalesce, TruncDate, TruncMonth
from django.utils import timezone

from accounts.models import User
from catalog.models import Product
from config.store_config import LIMITED_STOCK_DISPLAY_THRESHOLD

from .models import Order, OrderItem

DAILY_PERIOD_DAYS = {"7D": 7, "1M": 30}
MONTHLY_PERIOD_MONTHS = {"6M": 6, "1Y": 12}
DEFAULT_ALL_MIN_MONTHS = 6

PENDING_DISPATCH_STATUSES = [Order.Status.CONFIRMED, Order.Status.PACKAGE]
IN_PROGRESS_STATUSES = [
    Order.Status.CONFIRMED,
    Order.Status.PACKAGE,
    Order.Status.DISPATCH,
]
EXCEPTION_STATUSES = [
    Order.Status.CANCELLED,
    Order.Status.RETURN_INITIATED,
    Order.Status.RETURN_PICKUP,
    Order.Status.RETURN_COMPLETE,
]
NON_REVENUE_STATUSES = [Order.Status.CANCELLED, Order.Status.RETURN_COMPLETE]


def shift_month(year: int, month: int, delta_months: int) -> tuple[int, int]:
    """Return (year, month) shifted by delta_months calendar months."""
    total = year * 12 + (month - 1) + delta_months
    return total // 12, (total % 12) + 1


def period_since(period: str, now_local):
    """Return local start datetime for a period key, or None for All."""
    today_start = now_local.replace(hour=0, minute=0, second=0, microsecond=0)
    if period in DAILY_PERIOD_DAYS:
        return today_start - timedelta(days=DAILY_PERIOD_DAYS[period] - 1)
    if period in MONTHLY_PERIOD_MONTHS:
        months_back = MONTHLY_PERIOD_MONTHS[period] - 1
        start_y, start_m = shift_month(now_local.year, now_local.month, -months_back)
        return today_start.replace(year=start_y, month=start_m, day=1)
    return None


def _build_daily_series(bucket_map: dict, today_start, total_days: int) -> list[dict]:
    series = []
    for offset in range(total_days - 1, -1, -1):
        day_dt = today_start - timedelta(days=offset)
        key = day_dt.strftime("%Y-%m-%d")
        series.append(
            bucket_map.get(
                key,
                {
                    "date": key,
                    "label": day_dt.strftime("%d %b"),
                    "value": 0.0,
                    "count": 0,
                },
            )
        )
    return series


def _build_monthly_series(
    base_qs, bucket_map: dict, today_start, period: str
) -> list[dict]:
    end_ym = (today_start.year, today_start.month)
    if period in MONTHLY_PERIOD_MONTHS:
        start_ym = shift_month(
            today_start.year, today_start.month, -(MONTHLY_PERIOD_MONTHS[period] - 1)
        )
    else:
        default_start = shift_month(
            today_start.year, today_start.month, -(DEFAULT_ALL_MIN_MONTHS - 1)
        )
        earliest_dt = (
            base_qs.order_by("created_at").values_list("created_at", flat=True).first()
        )
        if earliest_dt:
            earliest_local = timezone.localtime(earliest_dt)
            start_ym = min((earliest_local.year, earliest_local.month), default_start)
        else:
            start_ym = default_start

    total_months = (end_ym[0] - start_ym[0]) * 12 + (end_ym[1] - start_ym[1]) + 1
    series = []
    for offset in range(total_months):
        y, m = shift_month(start_ym[0], start_ym[1], offset)
        month_dt = today_start.replace(year=y, month=m, day=1)
        key = month_dt.strftime("%Y-%m")
        series.append(
            bucket_map.get(
                key,
                {
                    "date": key,
                    "label": month_dt.strftime("%b %Y"),
                    "value": 0.0,
                    "count": 0,
                },
            )
        )
    return series


def build_order_time_series(
    base_qs, period: str = "All", exclude_return_complete: bool = False
) -> list[dict]:
    """Build continuous daily (7D/1M) or monthly (6M/1Y/All) order value & count buckets."""
    now_local = timezone.localtime(timezone.now())
    today_start = now_local.replace(hour=0, minute=0, second=0, microsecond=0)
    since = period_since(period, now_local)
    period_qs = base_qs.filter(created_at__gte=since) if since else base_qs

    use_daily = period in DAILY_PERIOD_DAYS
    trunc_fn = TruncDate("created_at") if use_daily else TruncMonth("created_at")
    excluded_statuses = (
        NON_REVENUE_STATUSES if exclude_return_complete else [Order.Status.CANCELLED]
    )

    grouped = (
        period_qs.annotate(bucket=trunc_fn)
        .values("bucket")
        .annotate(
            count=Count("id"),
            value=Sum("total", filter=~Q(status__in=excluded_statuses)),
        )
        .order_by("bucket")
    )

    bucket_map = {}
    for row in grouped:
        bucket = row["bucket"]
        if not bucket:
            continue
        key = bucket.strftime("%Y-%m-%d") if use_daily else bucket.strftime("%Y-%m")
        bucket_map[key] = {
            "date": key,
            "label": bucket.strftime("%d %b")
            if use_daily
            else bucket.strftime("%b %Y"),
            "value": float(row["value"] or 0),
            "count": int(row["count"] or 0),
        }

    if use_daily:
        return _build_daily_series(bucket_map, today_start, DAILY_PERIOD_DAYS[period])
    return _build_monthly_series(base_qs, bucket_map, today_start, period)


def get_admin_orders_analytics(period: str = "All") -> dict:
    """Compute KPIs and order value series for the Admin Orders page."""
    base_qs = Order.objects.all()
    kpis_agg = base_qs.aggregate(
        total_orders=Count("id"),
        pending_count=Count("id", filter=Q(status__in=PENDING_DISPATCH_STATUSES)),
        dispatched_count=Count("id", filter=Q(status=Order.Status.DISPATCH)),
        delivered_count=Count("id", filter=Q(status=Order.Status.DELIVERED)),
        gross_total=Sum("total", filter=~Q(status=Order.Status.CANCELLED)),
    )
    return {
        "period": period,
        "kpis": {
            "total_orders": int(kpis_agg["total_orders"] or 0),
            "pending_count": int(kpis_agg["pending_count"] or 0),
            "dispatched_count": int(kpis_agg["dispatched_count"] or 0),
            "delivered_count": int(kpis_agg["delivered_count"] or 0),
            "gross_total": f"{kpis_agg['gross_total'] or 0:.2f}",
        },
        "series": build_order_time_series(base_qs, period),
    }


def build_fulfillment_mix(base_qs, period: str = "All") -> dict:
    """Compute Delivered, In Progress, and Exception order counts & percentages."""
    now_local = timezone.localtime(timezone.now())
    since = period_since(period, now_local)
    qs = base_qs.filter(created_at__gte=since) if since else base_qs
    agg = qs.aggregate(
        total=Count("id"),
        delivered_count=Count("id", filter=Q(status=Order.Status.DELIVERED)),
        in_progress_count=Count("id", filter=Q(status__in=IN_PROGRESS_STATUSES)),
        exception_count=Count("id", filter=Q(status__in=EXCEPTION_STATUSES)),
    )
    total = int(agg["total"] or 0)
    delivered = int(agg["delivered_count"] or 0)
    in_progress = int(agg["in_progress_count"] or 0)
    exception = int(agg["exception_count"] or 0)
    denom = max(total, 1)
    delivered_pct = round((delivered / denom) * 100)
    in_progress_pct = round((in_progress / denom) * 100)
    exception_pct = max(0, 100 - delivered_pct - in_progress_pct) if total > 0 else 0
    return {
        "total": total,
        "delivered_count": delivered,
        "in_progress_count": in_progress,
        "exception_count": exception,
        "delivered_pct": delivered_pct,
        "in_progress_pct": in_progress_pct,
        "exception_pct": exception_pct,
    }


def get_overview_kpis(base_qs) -> dict:
    """Compute executive KPI metrics across orders, customers, and inventory."""
    valid_filter = ~Q(status__in=NON_REVENUE_STATUSES)
    orders_agg = base_qs.aggregate(
        total_orders=Count("id"),
        valid_orders=Count("id", filter=valid_filter),
        net_revenue=Sum("total", filter=valid_filter),
        pending_dispatch_count=Count(
            "id", filter=Q(status__in=PENDING_DISPATCH_STATUSES)
        ),
    )
    net_revenue = float(orders_agg["net_revenue"] or 0)
    valid_orders = int(orders_agg["valid_orders"] or 0)
    aov = round(net_revenue / valid_orders) if valid_orders > 0 else 0

    customers_qs = User.objects.filter(user_type=User.UserType.CUSTOMER).annotate(
        order_count=Count("orders")
    )
    total_customers = customers_qs.count()
    active_customers = customers_qs.filter(status=User.AccountStatus.ACTIVE).count()
    repeat_customers = customers_qs.filter(order_count__gt=1).count()
    repeat_rate = (
        round((repeat_customers / total_customers) * 100) if total_customers > 0 else 0
    )

    products_qs = Product.objects.annotate(
        total_stock=Coalesce(Sum("sizes__colors__qty"), 0)
    )
    total_products = products_qs.count()
    low_stock_count = products_qs.filter(
        total_stock__lte=LIMITED_STOCK_DISPLAY_THRESHOLD
    ).count()

    return {
        "net_revenue": f"{net_revenue:.2f}",
        "aov": aov,
        "total_orders": int(orders_agg["total_orders"] or 0),
        "pending_dispatch_count": int(orders_agg["pending_dispatch_count"] or 0),
        "total_customers": total_customers,
        "active_customers": active_customers,
        "repeat_rate": repeat_rate,
        "total_products": total_products,
        "low_stock_count": low_stock_count,
    }


def get_top_selling_products(limit: int = 4) -> list[dict]:
    """Return top-selling products ranked by net revenue."""
    top_items_qs = (
        OrderItem.objects.filter(~Q(order__status__in=NON_REVENUE_STATUSES))
        .values("product_id", "product_title")
        .annotate(
            units=Sum("quantity"),
            revenue=Sum(F("unit_price") * F("quantity")),
        )
        .order_by("-revenue")[:limit]
    )
    prod_ids = [r["product_id"] for r in top_items_qs if r["product_id"]]
    prod_map = {
        p.id: p
        for p in Product.objects.select_related("catalog")
        .prefetch_related("images")
        .filter(id__in=prod_ids)
    }
    results = []
    for row in top_items_qs:
        prod = prod_map.get(row["product_id"])
        img = prod.images.first() if prod else None
        results.append(
            {
                "id": row["product_id"],
                "title": prod.title if prod else row["product_title"],
                "category": prod.catalog.name
                if prod and prod.catalog
                else "Collection",
                "image_url": img.image.url if img and img.image else None,
                "units": int(row["units"] or 0),
                "revenue": float(row["revenue"] or 0),
            }
        )
    return results


def get_recent_orders_queryset(base_qs, limit: int = 5):
    """Return prefetched queryset for the most recent orders."""
    return base_qs.select_related("user", "address").prefetch_related("items")[:limit]
