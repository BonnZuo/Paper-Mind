import json
import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import httpx

load_dotenv()

COZE_API_TOKEN = os.getenv("COZE_API_TOKEN", "")
COZE_FILE_UPLOAD_URL = "https://api.coze.cn/v1/files/upload"
COZE_WORKFLOW_RUN_URL = "https://api.coze.cn/v1/workflow/run"
WORKFLOW_ID = "7638916426510876699"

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
    file: Optional[UploadFile] = File(None),
):
    if not COZE_API_TOKEN:
        raise HTTPException(status_code=500, detail="COZE_API_TOKEN 未配置，请检查 .env 文件")

    headers_auth = {"Authorization": f"Bearer {COZE_API_TOKEN}"}
    file_id: Optional[str] = None

    async with httpx.AsyncClient(timeout=120.0) as client:
        # Step 1: Upload file to Coze if provided
        if file is not None and file.filename:
            content = await file.read()
            try:
                upload_resp = await client.post(
                    COZE_FILE_UPLOAD_URL,
                    headers=headers_auth,
                    files={"file": (file.filename, content, file.content_type or "application/octet-stream")},
                )
                upload_resp.raise_for_status()
                upload_data = upload_resp.json()
                file_id = upload_data["data"]["id"]
            except httpx.HTTPStatusError as e:
                detail = f"Coze 文件上传失败: {e.response.status_code}"
                try:
                    detail = e.response.json().get("msg", detail)
                except Exception:
                    pass
                raise HTTPException(status_code=502, detail=detail)
            except (KeyError, TypeError):
                raise HTTPException(status_code=502, detail="Coze 文件上传响应结构异常")

        # Step 2: Run Coze workflow
        parameters: dict = {"input": user_input}
        if file_id:
            parameters["files"] = [{"id": file_id}]

        payload = {
            "workflow_id": WORKFLOW_ID,
            "parameters": parameters,
        }
        headers_json = {**headers_auth, "Content-Type": "application/json"}

        try:
            wf_resp = await client.post(
                COZE_WORKFLOW_RUN_URL,
                json=payload,
                headers=headers_json,
            )
            wf_resp.raise_for_status()
            wf_data = wf_resp.json()
        except httpx.ConnectError:
            raise HTTPException(status_code=502, detail="Coze API 不可达")
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Coze API 请求超时")
        except httpx.HTTPStatusError as e:
            detail = f"Coze API 错误: {e.response.status_code}"
            try:
                detail = e.response.json().get("msg", detail)
            except Exception:
                pass
            raise HTTPException(status_code=502, detail=detail)

    # Step 3: Check Coze response code and parse output
    coze_code = wf_data.get("code")
    if coze_code and coze_code != 0:
        coze_msg = wf_data.get("msg", "Coze 平台错误")
        raise HTTPException(status_code=502, detail=f"Coze 工作流执行失败 (code={coze_code}): {coze_msg}")

    try:
        raw_data = wf_data.get("data")
        if raw_data is None:
            output = wf_data.get("output", "工作流未返回内容")
        elif isinstance(raw_data, str):
            parsed = json.loads(raw_data)
            # Try common output field names, fall back to first non-empty value
            output = (
                parsed.get("output")
                or parsed.get("output2")
                or parsed.get("output1")
            )
            if not output:
                # Take the first non-empty value from any key starting with 'output'
                for k, v in parsed.items():
                    if k.startswith("output") and v:
                        output = v
                        break
            output = output or "工作流未返回内容"
        else:
            output = str(raw_data.get("output", raw_data))
    except (json.JSONDecodeError, TypeError):
        output = str(wf_data.get("data", "工作流返回解析失败"))

    return {"answer": str(output), "status": "success"}
