import os
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
import httpx

DIFY_API_KEY = os.getenv("DIFY_API_KEY", "app-hNH5mbXo0AFVALOx35zDvVgd")
DIFY_CHAT_URL = "http://localhost/v1/chat-messages"
DIFY_FILES_URL = "http://localhost/v1/files/upload"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/chat")
async def chat(
    user_input: str = Form(...),
    files: list[UploadFile] = File(default=[]),
):
    file_objs = []

    # If no files uploaded, create a default placeholder
    if not files:
        DEFAULT_CONTENT = ("这是一个 PaperMind 学术智能体的占位文档。"
                          "PaperMind 可以帮助你分析论文、总结知识点、解释概念。"
                          "请告诉我你需要什么帮助。").encode("utf-8")
        files = [("placeholder.md", DEFAULT_CONTENT, "text/markdown")]

    async with httpx.AsyncClient(timeout=60.0) as client:
        # Upload files to Dify
        for f in files:
            if isinstance(f, tuple):
                filename, content, mime = f
            else:
                content = await f.read()
                filename = f.filename or "upload"
                mime = f.content_type or "application/octet-stream"
            try:
                upload_resp = await client.post(
                    DIFY_FILES_URL,
                    data={"user": "abc-123"},
                    files={"file": (filename, content, mime)},
                    headers={"Authorization": f"Bearer {DIFY_API_KEY}"},
                )
                upload_resp.raise_for_status()
                file_id = upload_resp.json()["id"]
                file_objs.append({
                    "transfer_method": "local_file",
                    "upload_file_id": file_id,
                    "type": "document",
                })
            except httpx.HTTPStatusError as e:
                raise HTTPException(
                    status_code=502,
                    detail=f"文件上传失败: {e.response.status_code}",
                )

        # Build chat-messages payload
        payload: dict = {
            "inputs": {
                "query1": user_input,
            },
            "query": user_input,
            "response_mode": "blocking",
            "user": "abc-123",
            "conversation_id": "",
        }
        if file_objs:
            payload["inputs"]["files1"] = file_objs
            payload["files"] = file_objs

        headers = {
            "Authorization": f"Bearer {DIFY_API_KEY}",
            "Content-Type": "application/json",
        }

        try:
            response = await client.post(DIFY_CHAT_URL, json=payload, headers=headers)
            response.raise_for_status()
            data = response.json()
        except httpx.ConnectError:
            raise HTTPException(status_code=502, detail="Dify 服务不可达")
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Dify 请求超时")
        except httpx.HTTPStatusError as e:
            detail = f"Dify API 返回错误: {e.response.status_code}"
            try:
                err_body = e.response.json()
                dify_msg = err_body.get("message", "")
                if dify_msg:
                    detail = f"Dify 错误: {dify_msg}"
            except Exception:
                pass
            raise HTTPException(status_code=502, detail=detail)

    answer = data.get("answer", "Chatflow 未返回内容")
    return {"answer": str(answer), "status": "success"}
