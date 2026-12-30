import hmac
import os

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.models.crm import Customer, Document
from app.models.user import User
from app.routes.auth import get_current_user
from app.schemas.crm import AssistantRequest, CustomerData, DocumentTextRequest, SearchRequest, TextRequest
from app.services import ai_provider, crm_service, document_service


def authenticated_user(request: Request, user: User = Depends(get_current_user)) -> User:
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.cookies.get(settings.ACCESS_COOKIE_NAME):
        cookie = request.cookies.get(settings.CSRF_COOKIE_NAME) or ""
        header = request.headers.get(settings.CSRF_HEADER_NAME) or ""
        if not cookie or not header or not hmac.compare_digest(cookie.encode(), header.encode()):
            raise HTTPException(status_code=403, detail="CSRF validation failed.")
    return user


router = APIRouter(prefix="/api/crm", tags=["CRM AI"])


@router.get("/status")
def status(user: User = Depends(authenticated_user)):
    return ai_provider.status_info()


@router.post("/extract")
def extract(payload: TextRequest, user: User = Depends(authenticated_user)):
    return crm_service.extract_customer(payload.text)


@router.get("/customers")
def list_customers(db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    rows = db.execute(
        select(Customer).where(Customer.user_id == user.id).order_by(Customer.id.desc())
    ).scalars().all()
    return [crm_service.serialize_customer(c) for c in rows]


@router.post("/customers", status_code=201)
def create_customer(payload: CustomerData, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    customer = Customer(user_id=user.id, **payload.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return crm_service.serialize_customer(customer)


@router.delete("/customers/{customer_id}")
def delete_customer(customer_id: int, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    customer = db.execute(
        select(Customer).where(Customer.id == customer_id, Customer.user_id == user.id)
    ).scalar_one_or_none()
    if customer is None:
        raise HTTPException(status_code=404, detail="Customer not found.")
    db.delete(customer)
    db.commit()
    return {"message": "Customer deleted."}


@router.post("/assistant")
def assistant(payload: AssistantRequest, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    return crm_service.assistant(db, user.id, payload.message, payload.history)


@router.get("/documents")
def list_documents(db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    rows = db.execute(
        select(Document).where(Document.user_id == user.id).order_by(Document.id.desc())
    ).scalars().all()
    return [document_service.serialize_document(d) for d in rows]


@router.post("/documents/text", status_code=201)
def create_text_document(payload: DocumentTextRequest, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    doc = document_service.add_document(db, user.id, payload.title, payload.content)
    return document_service.serialize_document(doc)


@router.post("/documents/upload", status_code=201)
def upload_document(file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    filename = (file.filename or "document").replace("\\", "/").split("/")[-1]
    data = file.file.read(document_service.MAX_FILE_BYTES + 1)
    content = document_service.extract_file(filename, data)
    title = os.path.basename(filename)[:255] or "document"
    doc = document_service.add_document(db, user.id, title, content)
    return document_service.serialize_document(doc)


@router.post("/documents/{document_id}/reindex")
def reindex(document_id: int, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    return document_service.serialize_document(document_service.reindex_document(db, user.id, document_id))


@router.delete("/documents/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    document_service.delete_document(db, user.id, document_id)
    return {"message": "Document deleted."}


@router.post("/search")
def search(payload: SearchRequest, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    return document_service.search(db, user.id, payload.query, payload.top_k, payload.document_id)


@router.post("/ask")
def ask(payload: SearchRequest, db: Session = Depends(get_db), user: User = Depends(authenticated_user)):
    return document_service.answer(db, user.id, payload.query, payload.top_k, payload.document_id)
