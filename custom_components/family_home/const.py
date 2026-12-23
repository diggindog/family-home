"""Configuration for Family Home."""

DOMAIN = "family_home"
PANEL_PATH = "family-home"
ASSET_PATH = "/family_home_assets"
ENTITY_FIELDS = {
    "calendar": ("calendar", "calendar.family"),
    "dinner": ("sensor", "sensor.dinner_tonight"),
    "grocery": ("todo", "todo.google_keep_grocery"),
    "costco": ("todo", "todo.google_keep_costco"),
    "light": ("light", "light.living_room_light"),
    "skips": ("sensor", "sensor.choreops_daily_skips"),
}
