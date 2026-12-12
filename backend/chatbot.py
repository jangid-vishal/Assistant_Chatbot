import os
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq
from time import sleep
from pypdf import PdfReader
from fastapi import FastAPI
from pydantic import BaseModel
import json
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")

if not my_api_key:
    raise ValueError("api key error")

client = Groq(api_key=my_api_key)

model = "openai/gpt-oss-120b"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://assistant-chatbot-frontend.onrender.com/"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def read_pdf(file_path):
    render = PdfReader(file_path)
    text = ""
    for page in render.pages:
        page_text = page.extract_text()
        if page_text:
            text += page_text + "\n"
    return text

class Experience(BaseModel):
    company: str | None = None
    role: str | None = None
    duration: str | None = None
    description: str | None = None
    skills_used: list[str] = []

class Resume(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None

    total_experience_years: float | None = None

    skills: list[str] = []
    experiences: list[Experience] = []
    education: list[str] = []
    projects: list[str] = []
    certifications: list[str] = []

resume_schema = Resume.model_json_schema()

class ChatRequest(BaseModel):
    question: str

def ask_candidate(question:str,resume:Resume):
    system_prompt = f"""
    You are an AI assistant representing a job candidate.

    Below is everything you know about the candidate.

    {resume.model_dump_json(indent=2)}
    portfolio_link:https://vishal-jangid.vercel.app/
    linkedin_link: https://www.linkedin.com/in/vishal-jangid-42577a335/
    github_link: https://github.com/jangid-vishal

    Rules:

    1. Answer only using this information.

    2. Never hallucinate.

    3. If information is unavailable,
    say

    "I don't have enough information to answer that."

    4. Be professional.

    5. Answer as if HR is interviewing this candidate.
    """
    sys_message = {
        "role": "system",
        "content": system_prompt
    }

    user_message = {
        "role": "user",
        "content": question
    }

    messages = [sys_message, user_message]

    stream = client.chat.completions.create(model=model, messages=messages, stream=True)

    full_response = ""
    for chunk in stream:
        content = chunk.choices[0].delta.content
        if content:
            print(content, end="", flush=True) # Prints live as it streams
            full_response += content
    print() # Adds a newline at the end
    return full_response


def parse_resume(resume_text):
    system_prompt=f"""
     You are an expert resume parser.

    Extract information from the resume based on its meaning,
    not only based on exact section headings.

    Different resumes may use different headings.

    For example:
    - Experience
    - Professional Experience
    - Work History
    - Employment
    - Internships

    These may all contain relevant experience.

    Skills may also appear in the skills section, work experience,
    internships or projects.

    Return ONLY valid JSON matching this schema:

    {resume_schema}

    Important rules:

    1. Do not invent information.
    2. If a value is not available, return null.
    3. If a list has no information, return an empty list.
    4. Include internships inside experiences.
    5. Extract skills mentioned across the entire resume.
    """
    user_prompt = f"""
    Parse the following resume:

    {resume_text}
    """

    system_message = {
        "role": "system",
        "content": system_prompt
    }

    user_message = {
        "role": "user",
        "content": user_prompt
    }
    message = [system_message, user_message]

    response_format = {
        "type": "json_object"
    }
    response = client.chat.completions.create(model=model, messages=message, response_format=response_format)
    data = json.loads(response.choices[0].message.content)
    return Resume(**data)

candidate_resume = None

@app.on_event("startup")
def load_candidate_resume():
    global candidate_resume

    resume_text = read_pdf(
        Path(__file__).parent / "1_oct.pdf"
    )

    candidate_resume = parse_resume(resume_text)

    print("Resume loaded successfully!")


@app.get("/")
def home():
    return {
        "message": "Vishal's AI assistant"
    }

@app.post("/chat")
def chat(request: ChatRequest):

    answer = ask_candidate(
        request.question,
        candidate_resume
    )

    return {
        "answer": answer
    }

