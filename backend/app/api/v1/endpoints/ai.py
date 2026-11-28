import time
import httpx
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, get_optional_current_user
from app.core.config import settings
from app.core.security import AuthenticatedUser
from app.models.student import StudentProfile
from app.schemas.prep import (
    RAGQueryRequest,
    RAGQueryResponse,
    ChatMessageRequest,
    ChatMessageResponse,
    QuizGenerateRequest,
    FlashcardRequest,
    MindMapRequest,
)
from app.services.rag_engine import RAGEngine
from app.services.question_generator import QuestionGeneratorService
from app.services.llm_provider import get_llm_provider, benchmark_model_against_recruitment_corpus

router = APIRouter()

@router.post("/chat", response_model=ChatMessageResponse)
def ai_chat_guidance(
    req: ChatMessageRequest,
    db: Session = Depends(get_db),
    current_user: Optional[AuthenticatedUser] = Depends(get_optional_current_user),
):
    """
    Interactive AI guidance and doubt assistant for Indian government competitive exams.
    Combines RAG context with LLM synthesis.
    """
    rag = RAGEngine(db)
    rag_result = rag.ask_rag_query(req.query, exam_code=req.exam_code)

    reply_text = rag_result["answer"]
    citations = [f"{c['document_title']} (Page {c['page_number']})" for c in rag_result.get("citations", [])]

    suggested = [
        "What is the statutory age limit and relaxation for my category?",
        "Compare syllabus overlap between SSC CGL and IBPS PO.",
        "How is KSET Paper 1 Teaching Aptitude structured?",
    ]

    return ChatMessageResponse(
        reply=reply_text,
        citations=citations,
        suggested_followups=suggested,
        provider=rag_result.get("provider", "govexa_ai"),
    )


@router.post("/rag/query", response_model=RAGQueryResponse)
def query_rag_knowledge_base(
    req: RAGQueryRequest,
    db: Session = Depends(get_db),
):
    """
    Search official recruitment gazettes and syllabi with strict citation referencing.
    Guarantees state of ignorance when facts are not supported by retrieved evidence.
    """
    rag = RAGEngine(db)
    res = rag.ask_rag_query(req.query, exam_code=req.exam_code, doc_type=req.doc_type)
    return RAGQueryResponse(
        answer=res["answer"],
        is_supported_by_evidence=res["is_supported_by_evidence"],
        citations=res.get("citations", []),
        confidence_score=res.get("confidence_score", 0.9),
        provider=res.get("provider", "govexa_rag_engine"),
        latency_ms=res.get("latency_ms", 120),
    )


@router.post("/tools/quiz-generate")
def generate_quiz_from_text(
    req: QuizGenerateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[AuthenticatedUser] = Depends(get_optional_current_user),
):
    """Generate objective multiple-choice practice questions from official text."""
    svc = QuestionGeneratorService(db)
    questions = svc.generate_quiz_from_document(
        document_text=req.context_text,
        exam_code=req.exam_code,
        topic=req.topic,
        count=req.count,
        difficulty=req.difficulty,
        save_to_db=True,
    )
    return {"success": True, "count": len(questions), "questions": questions}


@router.post("/tools/flashcards")
def generate_flashcards(
    req: FlashcardRequest,
    db: Session = Depends(get_db),
):
    """Generate revision flashcard deck from document text."""
    svc = QuestionGeneratorService(db)
    cards = svc.generate_flashcards(
        text=req.context_text,
        topic=req.topic,
        count=req.count,
    )
    return {"success": True, "cards": cards}


@router.post("/tools/mindmap")
def generate_mindmap_tree(
    req: MindMapRequest,
    db: Session = Depends(get_db),
):
    """Generate hierarchical concept node tree for mind mapping."""
    svc = QuestionGeneratorService(db)
    tree = svc.generate_mind_map(
        text=req.context_text,
        topic=req.topic,
    )
    return {"success": True, "tree": tree}


@router.get("/benchmark")
def benchmark_active_llm():
    """
    Benchmark the active AI model against fixed public recruitment documents.
    Measures factual accuracy, schema validity, latency, and token efficiency.
    """
    results = benchmark_model_against_recruitment_corpus()
    return {"success": True, "benchmark": results}


@router.get("/status")
def get_ai_and_gemini_status():
    """
    Diagnostic endpoint to test and verify Google Gemini API key connectivity and model status.
    Automatically queries ModelService.ListModels to detect active models for this key.
    """
    has_key = bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip())
    masked_key = None
    if has_key:
        raw_key = settings.GEMINI_API_KEY.strip()
        masked_key = f"{raw_key[:4]}...{raw_key[-4:]}" if len(raw_key) > 8 else "***"

    live_test: Dict[str, Any] = {
        "status": "NOT_CONFIGURED",
        "message": "GEMINI_API_KEY environment variable is not configured in Render.",
    }
    available_models: List[str] = []

    if has_key:
        api_key = settings.GEMINI_API_KEY.strip()
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        }

        # Step 1: Query ListModels to see what models this key has access to
        try:
            with httpx.Client(timeout=10.0) as client:
                models_res = client.get(
                    f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}",
                    headers=headers,
                )
                if models_res.status_code == 200:
                    models_data = models_res.json().get("models", [])
                    excluded_tokens = ("tts", "image", "audio", "robotics", "computer-use", "embedding", "aqa")
                    available_models = [
                        m["name"].replace("models/", "")
                        for m in models_data
                        if "generateContent" in m.get("supportedGenerationMethods", [])
                        and not any(tok in m["name"].lower() for tok in excluded_tokens)
                    ]
        except Exception as e:
            available_models = []

        # Step 2: Try models in priority order
        candidates = [settings.GEMINI_MODEL, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest", "gemini-1.5-flash-latest", "gemini-pro"]
        if available_models:
            candidates = [m for m in available_models if "flash" in m] + available_models + candidates

        # Deduplicate while preserving order
        seen = set()
        models_to_test = []
        for m in candidates:
            if m and m not in seen:
                seen.add(m)
                models_to_test.append(m)

        for model_name in models_to_test[:5]:
            test_url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
            payload = {
                "contents": [{"parts": [{"text": "Reply with only: OK"}]}],
                "generationConfig": {"maxOutputTokens": 10, "temperature": 0.0},
            }
            start = time.time()
            try:
                with httpx.Client(timeout=10.0) as client:
                    res = client.post(test_url, json=payload, headers=headers)
                    latency = int((time.time() - start) * 1000)
                    if res.status_code == 200:
                        data = res.json()
                        candidates_list = data.get("candidates", [])
                        reply_text = ""
                        if candidates_list:
                            parts = candidates_list[0].get("content", {}).get("parts", [])
                            reply_text = parts[0].get("text", "").strip() if parts else ""
                        live_test = {
                            "status": "CONNECTED_AND_RECEIVING_DATA",
                            "http_code": 200,
                            "latency_ms": latency,
                            "working_model": model_name,
                            "gemini_test_reply": reply_text or "OK",
                            "message": f"Google Gemini is connected and returning data successfully using model '{model_name}'!",
                        }
                        break
                    elif res.status_code in (400, 404):
                        continue  # Try next text-capable model
                    else:
                        live_test = {
                            "status": "API_ERROR",
                            "http_code": res.status_code,
                            "latency_ms": latency,
                            "model": model_name,
                            "error_details": res.json() if "application/json" in res.headers.get("content-type", "") else res.text[:300],
                            "message": f"Google Gemini API returned HTTP {res.status_code} for model '{model_name}'.",
                        }
                        break
            except Exception as e:
                live_test = {
                    "status": "CONNECTION_FAILED",
                    "error": str(e),
                    "message": "Could not reach Google Generative Language API endpoint.",
                }
                break

    return {
        "gemini_configured": has_key,
        "gemini_key_preview": masked_key,
        "configured_model": settings.GEMINI_MODEL,
        "llm_provider_mode": settings.LLM_PROVIDER,
        "available_models_for_key": available_models[:10],
        "live_ping": live_test,
    }

