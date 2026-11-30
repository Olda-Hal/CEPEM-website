import os
import asyncio
from typing import Any

from fastapi import FastAPI
from fastapi import HTTPException
from fastapi import Query
from fastapi.middleware.cors import CORSMiddleware
import httpx


def _env_list(name: str, default: str) -> list[str]:
    value = os.getenv(name, default)
    return [item.strip() for item in value.split(",") if item.strip()]


APP_HOST = os.getenv("APP_HOST", "http://localhost")
CORS_ALLOW_ORIGINS = _env_list(
    "CORS_ALLOW_ORIGINS",
    "http://localhost:3001,http://127.0.0.1:3001",
)
CORS_ALLOW_METHODS = _env_list("CORS_ALLOW_METHODS", "*")
CORS_ALLOW_HEADERS = _env_list("CORS_ALLOW_HEADERS", "*")
CORS_ALLOW_CREDENTIALS = os.getenv(
    "CORS_ALLOW_CREDENTIALS", "true").lower() == "true"
DATABASE_API_BASE_URL = os.getenv(
    "DATABASE_API_BASE_URL", "http://localhost:5001").rstrip("/")
# Every DatabaseAPI request must carry the shared service key. This backend
# holds it; it must never be exposed to the browser bundle.
DATABASE_API_SERVICE_KEY = os.getenv("DATABASE_API_SERVICE_KEY", "").strip()

app = FastAPI(title="CEPEM Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials=CORS_ALLOW_CREDENTIALS,
    allow_methods=CORS_ALLOW_METHODS,
    allow_headers=CORS_ALLOW_HEADERS,
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/message")
def message() -> dict[str, str]:
    return {
        "message": "Backend is running in Docker.",
        "app_host": APP_HOST,
    }


async def _request_database_api(method: str, path: str, payload: dict[str, Any] | None = None) -> Any:
    if not DATABASE_API_SERVICE_KEY:
        raise HTTPException(
            status_code=503,
            detail={
                "message": (
                    "DATABASE_API_SERVICE_KEY is not configured. Set it to the "
                    "same value as SERVICE_AUTH_KEY in the CEPEM deployment."
                ),
                "upstream": DATABASE_API_BASE_URL,
                "path": path,
            },
        )

    url = f"{DATABASE_API_BASE_URL}{path}"
    last_error: Exception | None = None

    for attempt in range(1, 4):
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                response = await client.request(
                    method,
                    url,
                    json=payload,
                    headers={"X-Service-Key": DATABASE_API_SERVICE_KEY},
                )

            if response.status_code >= 400:
                raise HTTPException(
                    status_code=response.status_code,
                    detail={
                        "database_api_error": response.text,
                        "path": path,
                        "upstream": DATABASE_API_BASE_URL,
                    },
                )

            if not response.text:
                return None
            return response.json()
        except HTTPException:
            raise
        except httpx.RequestError as exc:
            last_error = exc
            if attempt < 3:
                await asyncio.sleep(0.4 * attempt)

    raise HTTPException(
        status_code=503,
        detail={
            "message": "DatabaseAPI is not reachable",
            "upstream": DATABASE_API_BASE_URL,
            "path": path,
            "error": str(last_error) if last_error else "unknown",
        },
    )


@app.get("/api/clinics")
async def get_clinics() -> list[dict[str, Any]]:
    return await _request_database_api("GET", "/api/public/hospitals")


@app.get("/api/hospitals")
async def get_hospitals() -> list[dict[str, Any]]:
    return await _request_database_api("GET", "/api/public/hospitals")


@app.get("/api/clinics/{clinic_id}/services")
async def get_clinic_services(clinic_id: int, language: str = "cs") -> list[dict[str, Any]]:
    return await _request_database_api(
        "GET",
        f"/api/public/hospitals/{clinic_id}/examination-types?language={language}",
    )


@app.get("/api/clinics/{clinic_id}/booking-options")
async def get_clinic_booking_options(clinic_id: int, language: str = "cs") -> dict[str, Any]:
    services = await _request_database_api(
        "GET",
        f"/api/public/hospitals/{clinic_id}/examination-types?language={language}",
    )
    rooms = await _request_database_api("GET", f"/api/examinationrooms/{clinic_id}")

    room_results: list[dict[str, Any]] = []
    for room in rooms:
        doctors = await _request_database_api(
            "GET", f"/api/doctorexaminationrooms/room/{room['id']}/doctors"
        )
        room_results.append(
            {
                "id": room["id"],
                "name": room.get("name") or f"Room {room['id']}",
                "description": room.get("description"),
                "doctors": doctors,
            }
        )

    return {
        "clinicId": clinic_id,
        "services": services,
        "rooms": room_results,
    }


@app.get("/api/hospitals/{hospital_id}/examination-types")
async def get_hospital_examination_types(
    hospital_id: int, language: str = "cs"
) -> list[dict[str, Any]]:
    return await _request_database_api(
        "GET",
        f"/api/public/hospitals/{hospital_id}/examination-types?language={language}",
    )


@app.get("/api/hospitals/{hospital_id}/slots")
async def get_reservation_slots(
    hospital_id: int,
    from_: str | None = Query(default=None, alias="from"),
    to: str | None = None,
    language: str = "cs",
) -> list[dict[str, Any]]:
    query_parts: list[str] = [f"language={language}"]
    if from_:
        query_parts.append(f"from={from_}")
    if to:
        query_parts.append(f"to={to}")

    query_string = "&".join(query_parts)
    return await _request_database_api(
        "GET",
        f"/api/public/hospitals/{hospital_id}/slots?{query_string}",
    )


@app.get("/api/reservations/slots/hospital/{hospital_id}")
async def get_reservation_slots_compat(
    hospital_id: int,
    from_: str | None = Query(default=None, alias="from"),
    to: str | None = None,
    status: str | None = None,
    language: str = "cs",
) -> list[dict[str, Any]]:
    """Backwards-compatible alias for older frontend builds."""
    return await get_reservation_slots(hospital_id, from_, to, language)


@app.post("/api/hospitals/{hospital_id}/slots/{slot_id}/book")
async def book_reservation_slot(
    hospital_id: int,
    slot_id: int,
    payload: dict[str, Any],
    language: str = "cs",
) -> Any:
    return await _request_database_api(
        "POST",
        f"/api/public/hospitals/{hospital_id}/slots/{slot_id}/book?language={language}",
        payload,
    )


@app.post("/api/reservations/slots/{slot_id}/block")
async def block_reservation_slot_compat(
    slot_id: int,
    payload: dict[str, Any],
    hospitalId: int = Query(...),
    language: str = "cs",
) -> Any:
    """Backwards-compatible alias; requires the hospital id as a query param."""
    return await book_reservation_slot(hospitalId, slot_id, payload, language)
