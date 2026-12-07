import json
import os
from pathlib import Path
from typing import Dict, List

from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel
from openai import OpenAI

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
KB_PATH = BASE_DIR / "data" / "kb" / "faq_ko.json"

CHAT_MODEL = os.getenv("CHAT_MODEL", "gpt-4.1-mini")
EMBED_MODEL = os.getenv("EMBED_MODEL", "text-embedding-3-small")
MAX_CONTEXT_CHUNKS = int(os.getenv("MAX_CONTEXT_CHUNKS", "4"))

client = OpenAI()
app = FastAPI(title="Goodsboys CS Chatbot API")

KB_ITEMS: List[Dict[str, str]] = []
KB_VECTORS: List[List[float]] = []


class ChatRequest(BaseModel):
    question: str


class ChatResponse(BaseModel):
    answer: str
    sources: List[Dict[str, str]]


def load_kb() -> List[Dict[str, str]]:
    if not KB_PATH.exists():
        raise FileNotFoundError(f"KB file not found: {KB_PATH}")
    return json.loads(KB_PATH.read_text(encoding="utf-8"))


def get_embedding(text: str) -> List[float]:
    response = client.embeddings.create(model=EMBED_MODEL, input=text)
    return response.data[0].embedding


def cosine_similarity(a: List[float], b: List[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = sum(x * x for x in a) ** 0.5
    norm_b = sum(y * y for y in b) ** 0.5
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def build_prompt(question: str, docs: List[Dict[str, str]]) -> str:
    context_blocks = []
    for i, d in enumerate(docs, start=1):
        block = (
            f"문서{i}\n"
            f"- category: {d['category']}\n"
            f"- title: {d['title']}\n"
            f"- source: {d['source']}\n"
            f"- content: {d['content']}"
        )
        context_blocks.append(block)

    context = "\n\n".join(context_blocks)

    return f"""
당신은 쇼핑몰 고객센터 챗봇입니다.
규칙:
1) 반드시 아래 제공된 문서 근거로만 답하세요.
2) 모르면 추측하지 말고 '정확한 확인을 위해 상담원 연결이 필요합니다.'라고 답하세요.
3) 답변은 존댓말, 핵심 3줄 이내 요약 + 필요 시 상세 안내 2~4줄.
4) 마지막에 '근거:' 줄로 참고한 문서 title만 콤마로 나열하세요.

[질문]
{question}

[문서]
{context}
""".strip()


def retrieve(question: str, top_k: int = 4) -> List[Dict[str, str]]:
    q_emb = get_embedding(question)
    scored = []

    for idx, item in enumerate(KB_ITEMS):
        score = cosine_similarity(q_emb, KB_VECTORS[idx])
        scored.append((score, item))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored[:top_k]]


@app.on_event("startup")
def startup() -> None:
    global KB_ITEMS, KB_VECTORS
    KB_ITEMS = load_kb()
    KB_VECTORS = []

    for item in KB_ITEMS:
        text = f"[{item['category']}] {item['title']}\n{item['content']}"
        KB_VECTORS.append(get_embedding(text))


@app.get("/health")
def health() -> Dict[str, str]:
    return {
        "status": "ok",
        "kb_items": str(len(KB_ITEMS)),
    }


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    top_docs = retrieve(req.question, top_k=MAX_CONTEXT_CHUNKS)
    prompt = build_prompt(req.question, top_docs)

    completion = client.chat.completions.create(
        model=CHAT_MODEL,
        temperature=0.2,
        messages=[
            {"role": "system", "content": "당신은 신뢰 가능한 한국어 CS 챗봇입니다."},
            {"role": "user", "content": prompt},
        ],
    )

    answer = completion.choices[0].message.content or "답변을 생성하지 못했습니다."
    sources = [{"title": d["title"], "source": d["source"]} for d in top_docs]
    return ChatResponse(answer=answer, sources=sources)
