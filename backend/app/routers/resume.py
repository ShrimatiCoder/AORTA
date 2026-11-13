import io
import os
import uuid
import logging
from typing import List, Dict, Any

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError
from storage3.utils import StorageException

from .. import auth
from .. import supabase_client

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/resumes",
    tags=["resumes"],
    dependencies=[Depends(auth.auth_middleware)]
)

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
ALLOWED_EXTENSIONS = {".pdf", ".docx"}
ALLOWED_MIME_TYPES = {
    ".pdf": {"application/pdf", "application/x-pdf", "binary/octet-stream"},
    ".docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
        "application/octet-stream",
        "application/x-zip-compressed",
    },
}


def _validate_file_metadata(filename: str, content_type: str, file_bytes: bytes) -> str:
    """Validate file extension, size, MIME type, and magic bytes signature."""
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename is required."
        )

    _, ext = os.path.splitext(filename.lower())
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Only PDF and DOCX are allowed."
        )

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File exceeds 5 MB size limit."
        )

    # Validate MIME type if provided
    normalized_content_type = (content_type or "").lower().split(";")[0].strip()
    if normalized_content_type and normalized_content_type not in ALLOWED_MIME_TYPES.get(ext, set()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"MIME type '{normalized_content_type}' is not supported for extension '{ext}'."
        )

    # Validate magic bytes file signature
    if ext == ".pdf":
        if not file_bytes.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid PDF file signature."
            )
    elif ext == ".docx":
        # ZIP magic bytes PK\x03\x04
        if not file_bytes.startswith(b"PK\x03\x04"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid DOCX file signature."
            )

    return ext


def _extract_document_text(file_bytes: bytes, ext: str) -> str:
    """Validate document structure and extract text without OCR."""
    if ext == ".pdf":
        try:
            import pymupdf  # PyMuPDF
            doc = pymupdf.open(stream=file_bytes, filetype="pdf")
            if doc.is_encrypted:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Encrypted PDF files are not supported."
                )
            text_pages = [page.get_text() for page in doc]
            return "\n".join(text_pages).strip()
        except HTTPException:
            raise
        except Exception as e:
            logger.warning("Corrupted or unreadable PDF document: %s", type(e).__name__)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Corrupted or invalid PDF document structure."
            ) from e

    elif ext == ".docx":
        try:
            import docx
            doc = docx.Document(io.BytesIO(file_bytes))
            text_paragraphs = [p.text for p in doc.paragraphs if p.text]
            return "\n".join(text_paragraphs).strip()
        except Exception as e:
            logger.warning("Corrupted or unreadable DOCX document: %s", type(e).__name__)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Corrupted or invalid DOCX document structure."
            ) from e

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported file extension."
    )


@router.post("/", response_class=JSONResponse)
async def upload_resume(request: Request, file: UploadFile = File(...)):
    """Upload a PDF/DOCX resume, extract text, store binary in Storage, and save metadata in DB."""
    user_id = getattr(request.state, "user_id", None)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required."
        )

    file_bytes = await file.read()
    ext = _validate_file_metadata(file.filename or "", file.content_type or "", file_bytes)
    extracted_text = _extract_document_text(file_bytes, ext)

    resume_id = str(uuid.uuid4())
    storage_path = f"{user_id}/{resume_id}{ext}"
    mime_type = "application/pdf" if ext == ".pdf" else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    # 1. Upload to Supabase Storage
    try:
        supabase_client.supabase.storage.from_("resumes").upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": mime_type}
        )
    except (StorageException, Exception) as e:
        logger.error("Storage upload failed for resume %s: %s", resume_id, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to upload file to storage."
        ) from e

    # 2. Persist resume metadata to database
    metadata = {
        "id": resume_id,
        "user_id": user_id,
        "title": os.path.splitext(file.filename or "resume")[0],
        "file_name": file.filename or f"resume{ext}",
        "file_size": len(file_bytes),
        "file_type": ext.lstrip("."),
        "storage_path": storage_path,
        "processing_status": "completed",
        "extraction_status": "completed",
        "extracted_text": extracted_text,
        "extracted_snippet": extracted_text[:200],
        "word_count": len(extracted_text.split()),
        "is_primary": False,
        "error_message": None,
        "is_demo_data": False,
    }

    try:
        supabase_client.supabase.from_("resumes").insert(metadata).execute()
    except (APIError, Exception) as e:
        logger.error("Database insert failed for resume %s: %s", resume_id, e)
        # Safe cleanup: attempt removal of uploaded Storage object
        try:
            supabase_client.supabase.storage.from_("resumes").remove([storage_path])
        except Exception as cleanup_err:
            logger.error("Storage cleanup failed for path %s: %s", storage_path, cleanup_err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist resume metadata."
        ) from e

    return {"status": "ok", "resume_id": resume_id}


@router.get("/", response_class=JSONResponse)
async def list_resumes(request: Request):
    """Retrieve all non-demo resumes owned by the authenticated user without leaking raw resume text."""
    user_id = getattr(request.state, "user_id", None)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required."
        )

    try:
        response = (
            supabase_client.supabase.from_("resumes")
            .select("id, user_id, title, file_name, file_size, file_type, storage_path, processing_status, extraction_status, word_count, is_primary, created_at, updated_at")
            .eq("user_id", user_id)
            .eq("is_demo_data", False)
            .order("created_at", desc=True)
            .execute()
        )
        data = response.data if hasattr(response, "data") else (response.get("data", []) if isinstance(response, dict) else [])
        return {"resumes": data}
    except (APIError, Exception) as e:
        logger.error("Failed to list resumes for user %s: %s", user_id, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve resumes."
        ) from e


@router.delete("/{resume_id}", response_class=JSONResponse)
async def delete_resume(resume_id: str, request: Request):
    """Delete a resume object from Storage and its metadata from Database, enforcing user ownership."""
    user_id = getattr(request.state, "user_id", None)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required."
        )

    # 1. Retrieve the record scoped by both resume ID and authenticated user ID
    try:
        response = (
            supabase_client.supabase.from_("resumes")
            .select("id, user_id, storage_path")
            .eq("id", resume_id)
            .eq("user_id", user_id)
            .execute()
        )
        records = response.data if hasattr(response, "data") else (response.get("data", []) if isinstance(response, dict) else [])
    except (APIError, Exception) as e:
        logger.error("Database query failed during resume deletion check: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database query error."
        ) from e

    if not records:
        # Return 404 to avoid leaking existence of another user's resource
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found."
        )

    record = records[0]
    storage_path = (record.get("storage_path") or "").strip()

    # 2. Validate stored path belongs to authenticated user's folder and has no directory traversal
    parts = storage_path.split("/")
    if len(parts) != 2 or parts[0] != user_id or not parts[1] or ".." in parts[1] or "\\" in parts[1]:
        logger.error("Unsafe storage path '%s' for user '%s'", storage_path, user_id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or unsafe storage path."
        )

    # 3. Delete from Supabase Storage first
    try:
        supabase_client.supabase.storage.from_("resumes").remove([storage_path])
    except (StorageException, Exception) as e:
        logger.error("Failed to remove storage object '%s': %s", storage_path, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete resume storage object."
        ) from e

    # 4. Delete the database metadata only after successful Storage deletion
    try:
        supabase_client.supabase.from_("resumes").delete().eq("id", resume_id).eq("user_id", user_id).execute()
    except (APIError, Exception) as e:
        logger.error("Failed to delete resume metadata for '%s': %s", resume_id, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete resume metadata."
        ) from e

    return {"status": "deleted", "resume_id": resume_id}
