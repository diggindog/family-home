"""Keep dashboard appearance preferences scoped to the authenticated account."""

from asyncio import Lock
import re

from aiohttp import web

from homeassistant.components.http import KEY_HASS_USER, HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_DEFAULT = {
    "mode": "auto",
    "palette": "indigo",
    "lightAccent": "#4441A8",
    "darkAccent": "#B9B9FF",
}
_HEX = re.compile(r"#[0-9a-fA-F]{6}")


class AppearanceStore:
    """Serialize updates to the shared preferences file."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._storage = Store[dict[str, dict[str, str]]](hass, 1, f"{DOMAIN}.appearance")
        self._users: dict[str, dict[str, str]] | None = None
        self._lock = Lock()

    async def _load(self) -> dict[str, dict[str, str]]:
        if self._users is None:
            self._users = await self._storage.async_load() or {}
        return self._users

    async def get(self, user_id: str) -> dict[str, str]:
        async with self._lock:
            users = await self._load()
            return {**_DEFAULT, **users.get(user_id, {})}

    async def set(self, user_id: str, appearance: dict[str, str]) -> None:
        async with self._lock:
            users = await self._load()
            updated = {**users, user_id: appearance}
            await self._storage.async_save(updated)
            self._users = updated


def _valid(value: object) -> bool:
    return (
        isinstance(value, dict)
        and value.keys() == _DEFAULT.keys()
        and value["mode"] in ("auto", "light", "dark")
        and value["palette"] in ("indigo", "ocean", "plum", "custom")
        and all(
            isinstance(value[key], str) and _HEX.fullmatch(value[key])
            for key in ("lightAccent", "darkAccent")
        )
    )


class AppearanceView(HomeAssistantView):
    """Expose preferences for the account associated with the request."""

    url = "/api/family_home/appearance"
    name = "api:family_home:appearance"
    requires_auth = True

    def __init__(self, store: AppearanceStore) -> None:
        self._store = store

    async def get(self, request: web.Request) -> web.Response:
        appearance = await self._store.get(request[KEY_HASS_USER].id)
        return web.json_response(appearance, headers={"Cache-Control": "no-store"})

    async def post(self, request: web.Request) -> web.Response:
        try:
            appearance = await request.json()
        except ValueError as err:
            raise web.HTTPBadRequest(text="Invalid appearance settings.") from err
        if not _valid(appearance):
            raise web.HTTPBadRequest(text="Invalid appearance settings.")

        await self._store.set(request[KEY_HASS_USER].id, appearance)
        return web.json_response(appearance, headers={"Cache-Control": "no-store"})
