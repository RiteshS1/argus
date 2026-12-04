"""In-memory publish/subscribe for live batch progress (feeds Server-Sent Events).

The batch runner works in a **background thread**, while SSE clients are
**asyncio** coroutines on the server's event loop. asyncio objects aren't
thread-safe, so `publish` never touches a subscriber's queue directly: it
asks that subscriber's loop to do it via `loop.call_soon_threadsafe`.

Every event is also kept in a per-batch history. A browser that connects
late (or reconnects) first replays the history, so the scan view can always
rebuild the full state.

Scale-up path: with several server processes this would become Redis
pub/sub, because in-memory state only reaches clients of the same process.
"""

from __future__ import annotations

import asyncio
import threading
from collections import defaultdict
from collections.abc import AsyncIterator
from typing import Any

Event = dict[str, Any]
TERMINAL_EVENTS = {"batch_done", "batch_failed"}


class EventBus:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._history: dict[int, list[Event]] = defaultdict(list)
        self._subscribers: dict[int, list[tuple[asyncio.AbstractEventLoop, asyncio.Queue]]] = (
            defaultdict(list)
        )

    def publish(self, batch_id: int, event: Event) -> None:
        """Record an event and push it to every live subscriber (any thread)."""
        with self._lock:
            self._history[batch_id].append(event)
            for loop, queue in self._subscribers[batch_id]:
                loop.call_soon_threadsafe(queue.put_nowait, event)

    def has_history(self, batch_id: int) -> bool:
        with self._lock:
            return bool(self._history.get(batch_id))

    async def subscribe(self, batch_id: int) -> AsyncIterator[Event]:
        """Yield past events, then live ones, until the batch finishes."""
        loop, queue = asyncio.get_running_loop(), asyncio.Queue()
        # Copy history and register under the same lock: no event can slip
        # between "what we replayed" and "what we'll receive live".
        with self._lock:
            past = list(self._history[batch_id])
            self._subscribers[batch_id].append((loop, queue))
        try:
            for event in past:
                yield event
                if event["type"] in TERMINAL_EVENTS:
                    return
            while True:
                event = await queue.get()
                yield event
                if event["type"] in TERMINAL_EVENTS:
                    return
        finally:
            with self._lock:
                self._subscribers[batch_id].remove((loop, queue))
