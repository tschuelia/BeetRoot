from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PlantCatalogItem(Base):
    __tablename__ = "plant_catalog_items"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    category: Mapped[str] = mapped_column(String(32))
    emoji: Mapped[str | None] = mapped_column(String(32), nullable=True)
    color: Mapped[str] = mapped_column(String(32))
    planting_radius_cm: Mapped[int] = mapped_column(Integer)

    good_partner_links: Mapped[list["PlantCatalogGoodPartner"]] = relationship(
        back_populates="item",
        cascade="all, delete-orphan",
        foreign_keys="PlantCatalogGoodPartner.item_id",
    )
    bad_partner_links: Mapped[list["PlantCatalogBadPartner"]] = relationship(
        back_populates="item",
        cascade="all, delete-orphan",
        foreign_keys="PlantCatalogBadPartner.item_id",
    )


class PlantCatalogGoodPartner(Base):
    __tablename__ = "plant_catalog_good_partners"
    __table_args__ = (UniqueConstraint("item_id", "partner_id", name="uq_good_partner"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    item_id: Mapped[str] = mapped_column(ForeignKey("plant_catalog_items.id", ondelete="CASCADE"))
    partner_id: Mapped[str] = mapped_column(
        ForeignKey("plant_catalog_items.id", ondelete="CASCADE")
    )

    item: Mapped[PlantCatalogItem] = relationship(
        back_populates="good_partner_links",
        foreign_keys=[item_id],
    )


class PlantCatalogBadPartner(Base):
    __tablename__ = "plant_catalog_bad_partners"
    __table_args__ = (UniqueConstraint("item_id", "partner_id", name="uq_bad_partner"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    item_id: Mapped[str] = mapped_column(ForeignKey("plant_catalog_items.id", ondelete="CASCADE"))
    partner_id: Mapped[str] = mapped_column(
        ForeignKey("plant_catalog_items.id", ondelete="CASCADE")
    )

    item: Mapped[PlantCatalogItem] = relationship(
        back_populates="bad_partner_links",
        foreign_keys=[item_id],
    )


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
    )
    is_setup_complete: Mapped[bool] = mapped_column(Boolean, default=False)
    balcony_width_cm: Mapped[int] = mapped_column(Integer)
    balcony_depth_cm: Mapped[int] = mapped_column(Integer)

    beds: Mapped[list["Bed"]] = relationship(
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="Bed.created_order",
    )
    openings: Mapped[list["Opening"]] = relationship(
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="Opening.created_order",
    )
    unplaced_plants: Mapped[list["UnplacedPlantPlacement"]] = relationship(
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="UnplacedPlantPlacement.created_order",
    )


class Bed(Base):
    __tablename__ = "beds"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(255))
    x_cm: Mapped[int] = mapped_column(Integer)
    y_cm: Mapped[int] = mapped_column(Integer)
    width_cm: Mapped[int] = mapped_column(Integer)
    depth_cm: Mapped[int] = mapped_column(Integer)
    created_order: Mapped[int] = mapped_column(Integer, default=0)

    project: Mapped[Project] = relationship(back_populates="beds")
    plants: Mapped[list["PlantPlacement"]] = relationship(
        back_populates="bed",
        cascade="all, delete-orphan",
        order_by="PlantPlacement.created_order",
    )


class PlantPlacement(Base):
    __tablename__ = "plant_placements"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    bed_id: Mapped[str] = mapped_column(ForeignKey("beds.id", ondelete="CASCADE"), index=True)
    catalog_item_id: Mapped[str] = mapped_column(
        ForeignKey("plant_catalog_items.id", ondelete="RESTRICT")
    )
    x_cm: Mapped[float] = mapped_column(Float)
    y_cm: Mapped[float] = mapped_column(Float)
    created_order: Mapped[int] = mapped_column(Integer, default=0)

    bed: Mapped[Bed] = relationship(back_populates="plants")


class UnplacedPlantPlacement(Base):
    __tablename__ = "unplaced_plant_placements"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    catalog_item_id: Mapped[str] = mapped_column(
        ForeignKey("plant_catalog_items.id", ondelete="RESTRICT")
    )
    x_cm: Mapped[float] = mapped_column(Float)
    y_cm: Mapped[float] = mapped_column(Float)
    created_order: Mapped[int] = mapped_column(Integer, default=0)

    project: Mapped[Project] = relationship(back_populates="unplaced_plants")


class Opening(Base):
    __tablename__ = "openings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(32))
    wall: Mapped[str] = mapped_column(String(32))
    offset_cm: Mapped[int] = mapped_column(Integer)
    width_cm: Mapped[int] = mapped_column(Integer)
    clearance_depth_cm: Mapped[int] = mapped_column(Integer)
    created_order: Mapped[int] = mapped_column(Integer, default=0)

    project: Mapped[Project] = relationship(back_populates="openings")
