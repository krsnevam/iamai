"""Data model (section 7 of the design doc), plus the operational tables the engines need."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ---------------------------------------------------------------- knowledge graph
class Module(Base):
    __tablename__ = "module"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    order: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String)
    summary: Mapped[str] = mapped_column(Text)
    tracks: Mapped[list] = mapped_column(JSON, default=list)


class Concept(Base):
    __tablename__ = "concept"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(Text)
    layer: Mapped[str] = mapped_column(String)  # foundation | nuance | frontier
    difficulty: Mapped[int] = mapped_column(Integer, default=1)
    module_id: Mapped[str | None] = mapped_column(ForeignKey("module.id"), nullable=True)
    order: Mapped[int] = mapped_column(Integer, default=0)


class ConceptPrereq(Base):
    __tablename__ = "concept_prereq"
    concept_id: Mapped[str] = mapped_column(ForeignKey("concept.id"), primary_key=True)
    prereq_id: Mapped[str] = mapped_column(ForeignKey("concept.id"), primary_key=True)


class Content(Base):
    """Explanations, runnable labs, failure-mode challenges and nuance challenges."""
    __tablename__ = "content"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    module_id: Mapped[str | None] = mapped_column(ForeignKey("module.id"), nullable=True)
    type: Mapped[str] = mapped_column(String)  # explanation | lab | challenge | nuance
    title: Mapped[str] = mapped_column(String)
    body: Mapped[str] = mapped_column(Text)  # markdown
    starter_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    check_code: Mapped[str | None] = mapped_column(Text, nullable=True)  # grading criteria (labs)
    solution_code: Mapped[str | None] = mapped_column(Text, nullable=True)  # never sent to learners
    criteria: Mapped[dict] = mapped_column(JSON, default=dict)  # grading criteria (nuance)
    hints: Mapped[list] = mapped_column(JSON, default=list)
    concept_ids: Mapped[list] = mapped_column(JSON, default=list)
    order: Mapped[int] = mapped_column(Integer, default=0)
    embedding: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)


class Question(Base):
    __tablename__ = "question"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    module_id: Mapped[str | None] = mapped_column(ForeignKey("module.id"), nullable=True)
    content_id: Mapped[str | None] = mapped_column(String, nullable=True)  # nuance reflection
    kind: Mapped[str] = mapped_column(String)  # mcq | explain
    prompt: Mapped[str] = mapped_column(Text)
    options: Mapped[list] = mapped_column(JSON, default=list)
    answer_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    why: Mapped[str] = mapped_column(Text, default="")  # shown after answering
    hint: Mapped[str] = mapped_column(Text, default="")
    rubric: Mapped[list] = mapped_column(JSON, default=list)  # [{point, any:[...]}]
    concept_ids: Mapped[list] = mapped_column(JSON, default=list)
    diagnostic: Mapped[bool] = mapped_column(Boolean, default=False)


# ---------------------------------------------------------------- frontier engine
class Source(Base):
    __tablename__ = "source"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    type: Mapped[str] = mapped_column(String)  # paper | survey | report | leaderboard
    external_id: Mapped[str] = mapped_column(String, unique=True)  # e.g. arxiv:2401.00001
    title: Mapped[str] = mapped_column(Text)
    authors: Mapped[list] = mapped_column(JSON, default=list)
    date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    venue: Mapped[str] = mapped_column(String, default="")
    url: Mapped[str] = mapped_column(String, default="")
    abstract: Mapped[str] = mapped_column(Text, default="")  # metadata only; no full text is stored
    categories: Mapped[list] = mapped_column(JSON, default=list)
    curated: Mapped[bool] = mapped_column(Boolean, default=False)
    peer_reviewed: Mapped[bool] = mapped_column(Boolean, default=False)
    language: Mapped[str] = mapped_column(String, default="en")
    region: Mapped[str] = mapped_column(String, default="unknown")
    extracted: Mapped[bool] = mapped_column(Boolean, default=False)
    ingested_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    claims: Mapped[list["Claim"]] = relationship(back_populates="source", cascade="all, delete-orphan")


class Claim(Base):
    __tablename__ = "claim"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("source.id"), index=True)
    type: Mapped[str] = mapped_column(String)  # result | limitation | open_question | future_work
    text: Mapped[str] = mapped_column(Text)  # the exact source passage
    start_char: Mapped[int] = mapped_column(Integer, default=0)  # offsets into source.abstract
    end_char: Mapped[int] = mapped_column(Integer, default=0)
    benchmark: Mapped[str | None] = mapped_column(String, nullable=True)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    self_reported: Mapped[bool] = mapped_column(Boolean, default=True)
    extractor: Mapped[str] = mapped_column(String, default="heuristic")
    embedding: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    problem_id: Mapped[str | None] = mapped_column(ForeignKey("open_problem.id"), nullable=True, index=True)
    similarity: Mapped[float] = mapped_column(Float, default=0)
    proposal_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # review item proposing a new problem
    reviewed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    source: Mapped[Source] = relationship(back_populates="claims")


class OpenProblem(Base):
    __tablename__ = "open_problem"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    definition: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String)  # capability | trust | societal
    area: Mapped[str] = mapped_column(String)  # e.g. reasoning, hallucination, inclusion
    status: Mapped[str] = mapped_column(String, default="open")  # open|partial|contested|largely_solved
    aliases: Mapped[list] = mapped_column(JSON, default=list)  # other names used in the literature
    keywords: Mapped[list] = mapped_column(JSON, default=list)  # regex fragments; a claim must hit one to attach
    tracks: Mapped[list] = mapped_column(JSON, default=list)
    compute: Mapped[str] = mapped_column(String, default="cpu")  # minimum useful compute for a starter project
    templates: Mapped[list] = mapped_column(JSON, default=list)  # starter-project templates that fit
    importance: Mapped[float] = mapped_column(Float, default=0)
    neglectedness: Mapped[float] = mapped_column(Float, default=0)
    tractability: Mapped[float] = mapped_column(Float, default=0)
    accessibility: Mapped[float] = mapped_column(Float, default=0)
    trend: Mapped[dict] = mapped_column(JSON, default=dict)
    origin: Mapped[str] = mapped_column(String, default="seed")  # seed | engine | split
    published: Mapped[bool] = mapped_column(Boolean, default=True)
    last_reviewed_by: Mapped[str | None] = mapped_column(String, nullable=True)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    embedding: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class ProblemConcept(Base):
    __tablename__ = "problem_concept"
    problem_id: Mapped[str] = mapped_column(ForeignKey("open_problem.id"), primary_key=True)
    concept_id: Mapped[str] = mapped_column(ForeignKey("concept.id"), primary_key=True)


class Benchmark(Base):
    __tablename__ = "benchmark"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String, unique=True)
    saturation_status: Mapped[str] = mapped_column(String, default="unknown")  # set by reviewers
    scores: Mapped[list] = mapped_column(JSON, default=list)  # [{date, score, claim_id, self_reported}]


class ReviewItem(Base):
    __tablename__ = "review_item"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kind: Mapped[str] = mapped_column(String)  # new_problem | status_change | project
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String, default="pending")  # pending|approved|rejected|merged
    note: Mapped[str] = mapped_column(Text, default="")
    resolved_by: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class ChangelogEntry(Base):
    __tablename__ = "changelog"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    problem_id: Mapped[str | None] = mapped_column(String, nullable=True, index=True)
    kind: Mapped[str] = mapped_column(String)  # added|status|evidence|merged|renamed|split|rejected
    summary: Mapped[str] = mapped_column(Text)
    label: Mapped[str] = mapped_column(String, default="believed")  # known | believed | unknown
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class PipelineRun(Base):
    __tablename__ = "pipeline_run"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    status: Mapped[str] = mapped_column(String, default="running")
    trigger: Mapped[str] = mapped_column(String, default="manual")
    stage: Mapped[str] = mapped_column(String, default="")
    stats: Mapped[dict] = mapped_column(JSON, default=dict)
    error: Mapped[str] = mapped_column(Text, default="")
    started_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class GoldLabel(Base):
    """Expert label for one sentence of a source abstract; the gold set for extractor evaluation."""
    __tablename__ = "gold_label"
    __table_args__ = (UniqueConstraint("source_id", "sentence_idx"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("source.id"), index=True)
    sentence_idx: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String)  # gap | result | none
    labelled_by: Mapped[str] = mapped_column(String, default="reviewer")


# Tables from earlier builds that held learner data. Dropped on startup: the server keeps no learner data.
LEGACY_LEARNER_TABLES = ("chat_message", "nuance_session", "submission", "lab_run", "evidence", "mastery", "project", "learner")
