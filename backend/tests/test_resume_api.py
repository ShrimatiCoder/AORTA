import io
import uuid
import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError
from storage3.utils import StorageException

from app.main import app
from app import auth, supabase_client

client = TestClient(app)

USER_1 = "11111111-1111-1111-1111-111111111111"
USER_2 = "22222222-2222-2222-2222-222222222222"


def make_valid_pdf_bytes(text: str = "John Doe Software Engineer Experience") -> bytes:
    import pymupdf
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((50, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def make_valid_docx_bytes(text: str = "Jane Doe Backend Developer Experience") -> bytes:
    import docx
    doc = docx.Document()
    doc.add_paragraph(text)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Realistic SDK Mock Doubles (isolated strictly in tests)
# ---------------------------------------------------------------------------

class MockAPIResponse:
    def __init__(self, data=None, count=None):
        self.data = data if data is not None else []
        self.count = count if count is not None else len(self.data)


class MockQueryBuilder:
    def __init__(self, table):
        self.table = table
        self.filters = []
        self.selected_cols = None
        self.action = "select"
        self.insert_data = None

    def select(self, cols="*"):
        self.selected_cols = cols
        self.action = "select"
        return self

    def eq(self, column, value):
        self.filters.append((column, value))
        return self

    def order(self, column, desc=False):
        return self

    def insert(self, data):
        self.action = "insert"
        self.insert_data = data
        return self

    def delete(self):
        self.action = "delete"
        return self

    def execute(self):
        if self.table.force_db_error:
            raise APIError({"message": "Database query execution error", "code": "PGRST000"})

        if self.action == "insert":
            if self.table.force_insert_error:
                raise APIError({"message": "Database insert constraint violation", "code": "23505"})
            self.table.records.append(self.insert_data)
            return MockAPIResponse(data=[self.insert_data], count=1)

        elif self.action == "select":
            res = list(self.table.records)
            for col, val in self.filters:
                res = [r for r in res if r.get(col) == val]
            if self.selected_cols and self.selected_cols != "*":
                cols = [c.strip() for c in self.selected_cols.split(",")]
                res = [{k: r[k] for k in cols if k in r} for r in res]
            return MockAPIResponse(data=res, count=len(res))

        elif self.action == "delete":
            if self.table.force_delete_error:
                raise APIError({"message": "Database delete constraint failure", "code": "PGRST500"})
            to_delete = []
            remaining = []
            for r in self.table.records:
                match = True
                for col, val in self.filters:
                    if r.get(col) != val:
                        match = False
                        break
                if match:
                    to_delete.append(r)
                else:
                    remaining.append(r)
            self.table.records = remaining
            return MockAPIResponse(data=to_delete, count=len(to_delete))

        return MockAPIResponse(data=[], count=0)


class MockTable:
    def __init__(self, name="resumes"):
        self.name = name
        self.records = []
        self.force_insert_error = False
        self.force_db_error = False
        self.force_delete_error = False

    def select(self, *args, **kwargs):
        builder = MockQueryBuilder(self)
        return builder.select(*args, **kwargs)

    def insert(self, data):
        builder = MockQueryBuilder(self)
        return builder.insert(data)

    def delete(self):
        builder = MockQueryBuilder(self)
        return builder.delete()


class MockStorage:
    def __init__(self):
        self.uploaded = {}
        self.removed = []
        self.force_upload_error = False
        self.force_remove_error = False

    def from_(self, bucket_name: str):
        assert bucket_name == "resumes"
        return self

    def upload(self, path: str, file: bytes, file_options: dict = None):
        if self.force_upload_error:
            raise StorageException("Simulated storage upload failure")
        self.uploaded[path] = file
        return {"Key": path}

    def remove(self, paths: list):
        if self.force_remove_error:
            raise StorageException("Simulated storage remove failure")
        self.removed.extend(paths)
        for p in paths:
            self.uploaded.pop(p, None)
        return [{"name": p} for p in paths]


class MockSupabase:
    def __init__(self):
        self.storage = MockStorage()
        self.tables = {"resumes": MockTable("resumes")}

    def from_(self, table_name: str):
        return self.tables.setdefault(table_name, MockTable(table_name))


@pytest.fixture(autouse=True)
def setup_mock_supabase(monkeypatch):
    mock_sb = MockSupabase()
    monkeypatch.setattr(supabase_client, "supabase", mock_sb)
    app.dependency_overrides.clear()
    yield mock_sb
    app.dependency_overrides.clear()


def set_authenticated_user(user_id: str):
    async def override_auth(request: Request) -> Request:
        request.state.user_id = user_id
        return request
    app.dependency_overrides[auth.auth_middleware] = override_auth


# ---------------------------------------------------------------------------
# 1. Successful PDF upload
# ---------------------------------------------------------------------------
def test_upload_pdf_success():
    set_authenticated_user(USER_1)
    pdf_bytes = make_valid_pdf_bytes("Full Stack Software Engineer")
    files = {"file": ("resume.pdf", pdf_bytes, "application/pdf")}
    response = client.post("/api/resumes/", files=files)
    assert response.status_code == 200
    json_data = response.json()
    assert json_data["status"] == "ok"
    assert "resume_id" in json_data

    # Verify storage upload and DB record
    table = supabase_client.supabase.from_("resumes")
    assert len(table.records) == 1
    record = table.records[0]
    assert record["user_id"] == USER_1
    assert record["file_type"] == "pdf"
    assert record["storage_path"] == f"{USER_1}/{json_data['resume_id']}.pdf"
    assert "Full Stack Software Engineer" in record["extracted_text"]


# ---------------------------------------------------------------------------
# 2. Successful DOCX upload
# ---------------------------------------------------------------------------
def test_upload_docx_success():
    set_authenticated_user(USER_1)
    docx_bytes = make_valid_docx_bytes("Backend Systems Developer Experience")
    files = {
        "file": (
            "resume.docx",
            docx_bytes,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
    }
    response = client.post("/api/resumes/", files=files)
    assert response.status_code == 200
    json_data = response.json()
    assert json_data["status"] == "ok"
    assert "resume_id" in json_data

    table = supabase_client.supabase.from_("resumes")
    assert len(table.records) == 1
    record = table.records[0]
    assert record["user_id"] == USER_1
    assert record["file_type"] == "docx"
    assert record["storage_path"] == f"{USER_1}/{json_data['resume_id']}.docx"
    assert "Backend Systems Developer Experience" in record["extracted_text"]


# ---------------------------------------------------------------------------
# 3. Rejection of oversized files
# ---------------------------------------------------------------------------
def test_upload_oversized_file():
    set_authenticated_user(USER_1)
    oversized = b"%PDF-" + b"0" * (5 * 1024 * 1024 + 10)
    files = {"file": ("large.pdf", oversized, "application/pdf")}
    response = client.post("/api/resumes/", files=files)
    assert response.status_code == 400
    assert "File exceeds 5 MB" in response.json()["detail"]


# ---------------------------------------------------------------------------
# 4. Rejection of unsupported file types
# ---------------------------------------------------------------------------
def test_upload_unsupported_file_types():
    set_authenticated_user(USER_1)
    txt_bytes = b"Just plain text"
    files = {"file": ("resume.txt", txt_bytes, "text/plain")}
    response = client.post("/api/resumes/", files=files)
    assert response.status_code == 400
    assert "Unsupported file type" in response.json()["detail"]

    png_bytes = b"\x89PNG\r\n\x1a\n"
    files_png = {"file": ("photo.png", png_bytes, "image/png")}
    response_png = client.post("/api/resumes/", files=files_png)
    assert response_png.status_code == 400


# ---------------------------------------------------------------------------
# 5. Rejection of invalid file signatures or malformed documents
# ---------------------------------------------------------------------------
def test_upload_invalid_signatures_or_malformed():
    set_authenticated_user(USER_1)

    # 1. PDF extension but wrong signature
    fake_pdf = b"NOT_A_PDF_HEADER"
    response_fake_sig = client.post(
        "/api/resumes/",
        files={"file": ("fake.pdf", fake_pdf, "application/pdf")}
    )
    assert response_fake_sig.status_code == 400
    assert "Invalid PDF file signature" in response_fake_sig.json()["detail"]

    # 2. PDF signature but corrupt binary
    corrupt_pdf = b"%PDF-1.4\ncorrupted garbage binary data that cannot be parsed"
    response_corrupt_pdf = client.post(
        "/api/resumes/",
        files={"file": ("corrupt.pdf", corrupt_pdf, "application/pdf")}
    )
    assert response_corrupt_pdf.status_code == 400
    assert "Corrupted or invalid PDF" in response_corrupt_pdf.json()["detail"]

    # 3. DOCX extension but wrong signature
    fake_docx = b"NOT_A_DOCX_HEADER"
    response_fake_docx = client.post(
        "/api/resumes/",
        files={
            "file": (
                "fake.docx",
                fake_docx,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            )
        }
    )
    assert response_fake_docx.status_code == 400
    assert "Invalid DOCX file signature" in response_fake_docx.json()["detail"]

    # 4. DOCX signature (PK\x03\x04) but corrupt zip contents
    corrupt_docx = b"PK\x03\x04corrupted zip payload"
    response_corrupt_docx = client.post(
        "/api/resumes/",
        files={
            "file": (
                "corrupt.docx",
                corrupt_docx,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            )
        }
    )
    assert response_corrupt_docx.status_code == 400
    assert "Corrupted or invalid DOCX" in response_corrupt_docx.json()["detail"]


# ---------------------------------------------------------------------------
# 6. Rejection of missing and invalid authentication
# ---------------------------------------------------------------------------
def test_missing_and_invalid_authentication():
    # Clear any dependency overrides to test production auth middleware
    app.dependency_overrides.clear()
    pdf_bytes = make_valid_pdf_bytes("Sample")
    files = {"file": ("test.pdf", pdf_bytes, "application/pdf")}

    # 1. Missing Authorization header
    res_missing = client.post("/api/resumes/", files=files)
    assert res_missing.status_code == 401
    assert "Missing Authorization header" in res_missing.json()["detail"]

    # 2. Invalid auth scheme
    res_basic = client.post(
        "/api/resumes/",
        files=files,
        headers={"Authorization": "Basic dXNlcjpwYXNz"}
    )
    assert res_basic.status_code == 401
    assert "Invalid auth scheme" in res_basic.json()["detail"]

    # 3. Unverified / dummy token (no shortcuts accepted)
    res_dummy = client.post(
        "/api/resumes/",
        files=files,
        headers={"Authorization": f"Bearer fake-token-for-{USER_1}"}
    )
    assert res_dummy.status_code == 401


# ---------------------------------------------------------------------------
# 7. User-scoped resume listing
# ---------------------------------------------------------------------------
def test_user_scoped_resume_listing():
    set_authenticated_user(USER_1)
    table = supabase_client.supabase.from_("resumes")
    table.records = [
        {
            "id": "r1",
            "user_id": USER_1,
            "title": "User 1 Resume",
            "file_name": "resume1.pdf",
            "file_size": 12000,
            "file_type": "pdf",
            "storage_path": f"{USER_1}/r1.pdf",
            "processing_status": "completed",
            "extraction_status": "completed",
            "extracted_text": "SENSITIVE_TEXT_USER_1",
            "word_count": 50,
            "is_primary": True,
            "is_demo_data": False,
            "created_at": "2026-11-01T10:00:00Z",
            "updated_at": "2026-11-01T10:00:00Z",
        },
        {
            "id": "r2-demo",
            "user_id": USER_1,
            "title": "Demo Resume",
            "file_name": "demo.pdf",
            "file_size": 10000,
            "file_type": "pdf",
            "storage_path": f"{USER_1}/demo.pdf",
            "is_demo_data": True,
        },
        {
            "id": "r3",
            "user_id": USER_2,
            "title": "User 2 Resume",
            "file_name": "user2.pdf",
            "file_size": 15000,
            "file_type": "pdf",
            "storage_path": f"{USER_2}/r3.pdf",
            "is_demo_data": False,
        },
    ]

    response = client.get("/api/resumes/")
    assert response.status_code == 200
    resumes = response.json()["resumes"]
    assert len(resumes) == 1
    assert resumes[0]["id"] == "r1"
    assert resumes[0]["user_id"] == USER_1
    # Ensure raw extracted text is not exposed in list endpoint
    assert "extracted_text" not in resumes[0]


# ---------------------------------------------------------------------------
# 8. Successful deletion of an owned resume
# ---------------------------------------------------------------------------
def test_delete_owned_resume_success():
    set_authenticated_user(USER_1)
    table = supabase_client.supabase.from_("resumes")
    resume_id = str(uuid.uuid4())
    storage_path = f"{USER_1}/{resume_id}.pdf"
    table.records = [
        {"id": resume_id, "user_id": USER_1, "storage_path": storage_path}
    ]
    supabase_client.supabase.storage.uploaded[storage_path] = b"data"

    response = client.delete(f"/api/resumes/{resume_id}")
    assert response.status_code == 200
    assert response.json()["status"] == "deleted"

    # Confirm deleted from storage and database
    assert storage_path in supabase_client.supabase.storage.removed
    assert len(table.records) == 0


# ---------------------------------------------------------------------------
# 9. Rejection of deletion of another user's resume
# ---------------------------------------------------------------------------
def test_delete_other_user_resume_rejected():
    set_authenticated_user(USER_2)
    table = supabase_client.supabase.from_("resumes")
    resume_id = str(uuid.uuid4())
    storage_path = f"{USER_1}/{resume_id}.pdf"
    table.records = [
        {"id": resume_id, "user_id": USER_1, "storage_path": storage_path}
    ]
    supabase_client.supabase.storage.uploaded[storage_path] = b"data"

    response = client.delete(f"/api/resumes/{resume_id}")
    # Non-revealing 404
    assert response.status_code == 404
    assert "Resume not found" in response.json()["detail"]

    # Confirm NOT removed from storage or database
    assert storage_path not in supabase_client.supabase.storage.removed
    assert len(table.records) == 1


# ---------------------------------------------------------------------------
# 10. Rejection of unsafe or mismatched Storage path
# ---------------------------------------------------------------------------
def test_delete_mismatched_or_unsafe_storage_path():
    set_authenticated_user(USER_1)
    table = supabase_client.supabase.from_("resumes")

    # Mismatched user directory path
    res_id_1 = str(uuid.uuid4())
    mismatched_path = f"{USER_2}/{res_id_1}.pdf"
    table.records = [
        {"id": res_id_1, "user_id": USER_1, "storage_path": mismatched_path}
    ]
    response = client.delete(f"/api/resumes/{res_id_1}")
    assert response.status_code == 400
    assert "Invalid or unsafe storage path" in response.json()["detail"]
    assert mismatched_path not in supabase_client.supabase.storage.removed

    # Directory traversal path
    res_id_2 = str(uuid.uuid4())
    traversal_path = f"{USER_1}/../../etc/passwd"
    table.records = [
        {"id": res_id_2, "user_id": USER_1, "storage_path": traversal_path}
    ]
    response_trav = client.delete(f"/api/resumes/{res_id_2}")
    assert response_trav.status_code == 400
    assert "Invalid or unsafe storage path" in response_trav.json()["detail"]


# ---------------------------------------------------------------------------
# 11. Cleanup after metadata insertion failure
# ---------------------------------------------------------------------------
def test_cleanup_after_metadata_insertion_failure():
    set_authenticated_user(USER_1)
    table = supabase_client.supabase.from_("resumes")
    table.force_insert_error = True

    pdf_bytes = make_valid_pdf_bytes("Cleanup Test")
    files = {"file": ("test.pdf", pdf_bytes, "application/pdf")}
    response = client.post("/api/resumes/", files=files)
    assert response.status_code == 500
    assert "Failed to persist resume metadata" in response.json()["detail"]

    # Verify that storage cleanup occurred
    storage = supabase_client.supabase.storage
    assert len(storage.removed) == 1
    assert storage.removed[0].startswith(f"{USER_1}/")


# ---------------------------------------------------------------------------
# 12. Handling of Storage and database failures
# ---------------------------------------------------------------------------
def test_storage_and_database_failures():
    set_authenticated_user(USER_1)
    table = supabase_client.supabase.from_("resumes")
    storage = supabase_client.supabase.storage

    # 1. Storage upload failure
    storage.force_upload_error = True
    pdf_bytes = make_valid_pdf_bytes("Storage Fail")
    files = {"file": ("test.pdf", pdf_bytes, "application/pdf")}
    response_up_fail = client.post("/api/resumes/", files=files)
    assert response_up_fail.status_code == 500
    assert "Failed to upload file to storage" in response_up_fail.json()["detail"]
    assert len(table.records) == 0
    storage.force_upload_error = False

    # 2. Storage delete failure
    res_id = str(uuid.uuid4())
    storage_path = f"{USER_1}/{res_id}.pdf"
    table.records = [
        {"id": res_id, "user_id": USER_1, "storage_path": storage_path}
    ]
    storage.force_remove_error = True
    response_del_storage_fail = client.delete(f"/api/resumes/{res_id}")
    assert response_del_storage_fail.status_code == 500
    assert "Failed to delete resume storage object" in response_del_storage_fail.json()["detail"]
    # DB record must NOT be deleted if storage deletion failed
    assert len(table.records) == 1
    storage.force_remove_error = False

    # 3. Database delete failure
    table.force_delete_error = True
    response_del_db_fail = client.delete(f"/api/resumes/{res_id}")
    assert response_del_db_fail.status_code == 500
    assert "Failed to delete resume metadata" in response_del_db_fail.json()["detail"]


# ---------------------------------------------------------------------------
# 13. Direct JWT verification unit tests
# ---------------------------------------------------------------------------
def test_jwt_verification_valid_token(monkeypatch):
    import asyncio
    import time
    from jose import jwt
    from fastapi.security import HTTPAuthorizationCredentials
    from app.auth import verify_supabase_jwt

    secret = "test-jwt-secret-key-32-bytes-long!!"
    supabase_url = "https://project.supabase.co"
    monkeypatch.setenv("SUPABASE_JWT_SECRET", secret)
    monkeypatch.setenv("SUPABASE_URL", supabase_url)

    expected_uid = str(uuid.uuid4())
    payload = {
        "sub": expected_uid,
        "iss": f"{supabase_url}/auth/v1",
        "exp": int(time.time()) + 3600,
    }
    token = jwt.encode(payload, secret, algorithm="HS256")
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)

    verified_uid = asyncio.run(verify_supabase_jwt(creds))
    assert verified_uid == expected_uid


def test_jwt_verification_expired_token(monkeypatch):
    import asyncio
    import time
    from jose import jwt
    from fastapi import HTTPException
    from fastapi.security import HTTPAuthorizationCredentials
    from app.auth import verify_supabase_jwt

    secret = "test-jwt-secret-key-32-bytes-long!!"
    monkeypatch.setenv("SUPABASE_JWT_SECRET", secret)

    payload = {
        "sub": str(uuid.uuid4()),
        "exp": int(time.time()) - 3600,  # Expired
    }
    token = jwt.encode(payload, secret, algorithm="HS256")
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(verify_supabase_jwt(creds))
    assert exc_info.value.status_code == 401
    assert "expired" in exc_info.value.detail.lower()


def test_jwt_verification_tampered_signature(monkeypatch):
    import asyncio
    import time
    from jose import jwt
    from fastapi import HTTPException
    from fastapi.security import HTTPAuthorizationCredentials
    from app.auth import verify_supabase_jwt

    secret = "test-jwt-secret-key-32-bytes-long!!"
    wrong_secret = "different-secret-key-32-bytes-long!!"
    monkeypatch.setenv("SUPABASE_JWT_SECRET", secret)

    payload = {
        "sub": str(uuid.uuid4()),
        "exp": int(time.time()) + 3600,
    }
    token = jwt.encode(payload, wrong_secret, algorithm="HS256")
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(verify_supabase_jwt(creds))
    assert exc_info.value.status_code == 401
    assert "invalid" in exc_info.value.detail.lower()
