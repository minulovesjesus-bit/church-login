from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from backend.core.auth import get_current_user
from backend.core.errors import ApiError
from backend.identity.models import AuthenticatedUser
from backend.identity.router import get_identity_repository
from backend.main import app
from backend.students.router import get_student_service
from backend.students.service import StudentService


def actor():
    return AuthenticatedUser(user_id=uuid4(), email="admin@example.test", provider="email", email_verified=True)


@pytest.mark.parametrize("role", [None, "teacher"])
async def test_service_rejects_non_admin_before_deleting(role):
    repository = AsyncMock()
    repository.active_staff_role.return_value = role
    with pytest.raises(ApiError) as error:
        await StudentService(repository).delete_student(actor(), uuid4())
    assert error.value.status_code == 403
    repository.delete_student_account.assert_not_awaited()


@pytest.mark.parametrize("result,code", [("not_found", 404), ("protected", 409), ("forbidden", 403)])
async def test_service_preserves_database_authorization_and_conflict_results(result, code):
    repository = AsyncMock()
    repository.active_staff_role.return_value = "admin"
    repository.delete_student_account.return_value = result
    with pytest.raises(ApiError) as error:
        await StudentService(repository).delete_student(actor(), uuid4())
    assert error.value.status_code == code


@pytest.mark.parametrize("role,status", [(None, 403), ("teacher", 403), ("admin", 204)])
async def test_delete_endpoint_requires_admin_and_uses_verified_actor(client, role, status):
    user = actor()
    target = uuid4()
    identity = AsyncMock()
    identity.staff_role.return_value = role
    service = AsyncMock()
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_identity_repository] = lambda: identity
    app.dependency_overrides[get_student_service] = lambda: service
    try:
        response = await client.delete(f"/api/admin/students/{target}")
        assert response.status_code == status
        if status == 204:
            service.delete_student.assert_awaited_once_with(user, target)
            assert response.content == b""
        else:
            service.delete_student.assert_not_awaited()
    finally:
        app.dependency_overrides.clear()


async def test_delete_requires_authentication(client):
    response = await client.delete(f"/api/admin/students/{uuid4()}")
    assert response.status_code == 401
