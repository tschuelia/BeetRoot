from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .models import (
    Bed,
    Opening,
    PlantCatalogItem,
    PlantPlacement,
    Project,
    UnplacedPlantPlacement,
)
from .schemas import (
    PlantCatalogItemPayload,
    ProjectPayload,
    ProjectSummaryPayload,
)
from .seed import seed_catalog


def serialize_catalog_item(item: PlantCatalogItem) -> PlantCatalogItemPayload:
    return PlantCatalogItemPayload(
        id=item.id,
        name=item.name,
        category=item.category,
        emoji=item.emoji,
        color=item.color,
        plantingRadiusCm=item.planting_radius_cm,
        goodPartners=[link.partner_id for link in item.good_partner_links],
        badPartners=[link.partner_id for link in item.bad_partner_links],
    )


def serialize_project(project: Project) -> ProjectPayload:
    return ProjectPayload(
        id=project.id,
        name=project.name,
        createdAt=project.created_at,
        updatedAt=project.updated_at,
        isSetupComplete=project.is_setup_complete,
        balcony={
            "widthCm": project.balcony_width_cm,
            "depthCm": project.balcony_depth_cm,
        },
        beds=[
            {
                "id": bed.id,
                "name": bed.name,
                "xCm": bed.x_cm,
                "yCm": bed.y_cm,
                "widthCm": bed.width_cm,
                "depthCm": bed.depth_cm,
                "plants": [
                    {
                        "id": plant.id,
                        "catalogItemId": plant.catalog_item_id,
                        "xCm": plant.x_cm,
                        "yCm": plant.y_cm,
                    }
                    for plant in bed.plants
                ],
            }
            for bed in project.beds
        ],
        unplacedPlants=[
            {
                "id": plant.id,
                "catalogItemId": plant.catalog_item_id,
                "xCm": plant.x_cm,
                "yCm": plant.y_cm,
            }
            for plant in project.unplaced_plants
        ],
        openings=[
            {
                "id": opening.id,
                "kind": opening.kind,
                "wall": opening.wall,
                "offsetCm": opening.offset_cm,
                "widthCm": opening.width_cm,
                "clearanceDepthCm": opening.clearance_depth_cm,
            }
            for opening in project.openings
        ],
    )


def project_query(db: Session):
    return db.query(Project).options(
        selectinload(Project.beds).selectinload(Bed.plants),
        selectinload(Project.openings),
        selectinload(Project.unplaced_plants),
    )


def upsert_project(db: Session, payload: ProjectPayload) -> Project:
    project = project_query(db).filter(Project.id == payload.id).one_or_none()
    if project is None:
        project = Project(id=payload.id)
        db.add(project)
        project.created_at = payload.createdAt
    else:
        project.beds.clear()
        project.openings.clear()
        project.unplaced_plants.clear()
        db.flush()

    project.name = payload.name
    project.is_setup_complete = payload.isSetupComplete
    project.balcony_width_cm = payload.balcony.widthCm
    project.balcony_depth_cm = payload.balcony.depthCm

    project.beds = [
        Bed(
            id=bed.id,
            name=bed.name,
            x_cm=bed.xCm,
            y_cm=bed.yCm,
            width_cm=bed.widthCm,
            depth_cm=bed.depthCm,
            created_order=index,
            plants=[
                PlantPlacement(
                    id=plant.id,
                    catalog_item_id=plant.catalogItemId,
                    x_cm=plant.xCm,
                    y_cm=plant.yCm,
                    created_order=plant_index,
                )
                for plant_index, plant in enumerate(bed.plants)
            ],
        )
        for index, bed in enumerate(payload.beds)
    ]
    project.openings = [
        Opening(
            id=opening.id,
            kind=opening.kind,
            wall=opening.wall,
            offset_cm=opening.offsetCm,
            width_cm=opening.widthCm,
            clearance_depth_cm=opening.clearanceDepthCm,
            created_order=index,
        )
        for index, opening in enumerate(payload.openings)
    ]
    project.unplaced_plants = [
        UnplacedPlantPlacement(
            id=plant.id,
            catalog_item_id=plant.catalogItemId,
            x_cm=plant.xCm,
            y_cm=plant.yCm,
            created_order=index,
        )
        for index, plant in enumerate(payload.unplacedPlants)
    ]

    db.commit()
    db.refresh(project)
    return project_query(db).filter(Project.id == payload.id).one()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    if settings.bootstrap_seed_catalog:
        with SessionLocal() as session:
            seed_catalog(session)
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/catalog/plants", response_model=list[PlantCatalogItemPayload])
def list_catalog_items(db: Session = Depends(get_db)):
    items = db.scalars(
        select(PlantCatalogItem).options(
            selectinload(PlantCatalogItem.good_partner_links),
            selectinload(PlantCatalogItem.bad_partner_links),
        ).order_by(PlantCatalogItem.name.asc())
    ).all()
    return [serialize_catalog_item(item) for item in items]


@app.get("/projects", response_model=list[ProjectSummaryPayload])
def list_projects(db: Session = Depends(get_db)):
    projects = db.scalars(select(Project).order_by(Project.updated_at.desc())).all()
    return [
        ProjectSummaryPayload(
            id=project.id,
            name=project.name,
            createdAt=project.created_at,
            updatedAt=project.updated_at,
            isSetupComplete=project.is_setup_complete,
        )
        for project in projects
    ]


@app.get("/projects/{project_id}", response_model=ProjectPayload)
def get_project(project_id: str, db: Session = Depends(get_db)):
    project = project_query(db).filter(Project.id == project_id).one_or_none()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return serialize_project(project)


@app.post("/projects", response_model=ProjectPayload, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectPayload, db: Session = Depends(get_db)):
    existing = db.scalar(select(Project.id).where(Project.id == payload.id))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Project already exists.")
    return serialize_project(upsert_project(db, payload))


@app.put("/projects/{project_id}", response_model=ProjectPayload)
def update_project(
    project_id: str,
    payload: ProjectPayload,
    db: Session = Depends(get_db),
):
    if payload.id != project_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Project ID mismatch.")
    return serialize_project(upsert_project(db, payload))


@app.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: str, db: Session = Depends(get_db)):
    project = db.scalar(select(Project).where(Project.id == project_id))
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    db.delete(project)
    db.commit()
    return None
