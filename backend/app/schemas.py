from pydantic import BaseModel, Field


class LearnerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class OnboardIn(BaseModel):
    goals: list[str] = []
    background: str = ""
    compute_budget: str = "cpu"
    hours_per_week: int = Field(5, ge=1, le=60)
    language: str = "English"
    answers: dict[str, int | None] = {}


class RunIn(BaseModel):
    code: str = Field(max_length=40_000)


class AnswerIn(BaseModel):
    choice: int | None = None
    text: str | None = Field(None, max_length=6000)


class TutorIn(BaseModel):
    thread: str = "general"
    message: str = Field(min_length=1, max_length=4000)


class NuanceMessageIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    document: str | None = Field(None, max_length=8000)


class BenchIn(BaseModel):
    which: str
    items: list[dict] = []


class NuanceSubmitIn(BaseModel):
    flag: int | None = None
    judgements: dict[str, bool] = {}
    reflection: str = Field("", max_length=4000)
