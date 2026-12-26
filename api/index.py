"""Vercel ASGI entrypoint for the Habitat HTTP handler.

The local application predates ASGI and implements its routes with
``http.server``. This adapter translates one ASGI request into the same
HTTP request format, runs the existing handler in a worker thread, and
returns its response without duplicating the route logic.
"""

from __future__ import annotations

import asyncio
from io import BytesIO
from pathlib import Path
import sys

from fastapi import FastAPI, Request
from starlette.responses import Response


PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT / "backend" / "src"))

from sensor_store import Handler  # noqa: E402


class _OpenBytesIO(BytesIO):
    """Keep the captured response readable after handler cleanup."""

    def close(self):
        self.flush()


class _VercelSocket:
    """Minimal socket facade consumed by BaseHTTPRequestHandler."""

    def __init__(self, request_bytes: bytes):
        self._request = _OpenBytesIO(request_bytes)
        self.response = _OpenBytesIO()

    def makefile(self, mode, *args, **kwargs):
        return self._request if "r" in mode else self.response

    def close(self):
        return None


class _VercelServer:
    server_name = "vercel"
    server_port = 443


def _run_handler(request_bytes: bytes) -> tuple[int, list[tuple[str, str]], bytes]:
    socket = _VercelSocket(request_bytes)
    Handler(socket, ("vercel", 0), _VercelServer())
    raw_response = socket.response.getvalue()
    head, separator, body = raw_response.partition(b"\r\n\r\n")
    if not separator:
        return 500, [("content-type", "text/plain; charset=utf-8")], b"Invalid handler response"

    lines = head.decode("iso-8859-1").split("\r\n")
    status = int(lines[0].split(" ", 2)[1])
    headers = []
    for line in lines[1:]:
        if not line:
            continue
        name, value = line.split(":", 1)
        headers.append((name.lower(), value.strip()))
    return status, headers, body


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.api_route("/{path:path}", methods=["GET", "HEAD", "POST", "OPTIONS"])
async def handle_request(request: Request) -> Response:
    target = request.url.path
    if request.url.query:
        target += f"?{request.url.query}"
    body = await request.body()
    lines = [
        f"{request.method} {target} HTTP/1.1",
        f"Host: {request.headers.get('host', 'vercel')}",
    ]
    lines.extend(f"{name}: {value}" for name, value in request.headers.items() if name.lower() != "host")
    request_bytes = ("\r\n".join(lines) + "\r\n\r\n").encode() + body
    status, headers, response_body = await asyncio.to_thread(_run_handler, request_bytes)
    return Response(content=response_body, status_code=status, headers=dict(headers))
