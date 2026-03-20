from math import ceil

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import PlantCatalogBadPartner, PlantCatalogGoodPartner, PlantCatalogItem

DEFAULT_CATEGORY_STYLES = {
    "fruit": {"color": "#d97a1d"},
    "vegetable": {"color": "#79b84e"},
    "herb": {"color": "#3f8d4b"},
}


def build_catalog_item(
    item_id: str,
    name: str,
    category: str,
    minimum_spacing_cm: int,
    *,
    emoji: str | None = None,
    color: str | None = None,
) -> dict[str, object]:
    resolved_color = color or DEFAULT_CATEGORY_STYLES[category]["color"]
    return {
        "id": item_id,
        "name": name,
        "category": category,
        "emoji": emoji,
        "color": resolved_color,
        "plantingRadiusCm": ceil(minimum_spacing_cm / 2),
        "goodPartners": [],
        "badPartners": [],
    }


TABLE_CATALOG = [
    build_catalog_item("asia-salat", "Asia-Salat", "vegetable", 20, emoji="🥬"),
    build_catalog_item("auberginen", "Auberginen", "vegetable", 45, emoji="🍆"),
    build_catalog_item("blumenkohl", "Blumenkohl", "vegetable", 50),
    build_catalog_item("brokkoli", "Brokkoli", "vegetable", 15, emoji="🥦"),
    build_catalog_item("buschbohnen", "Buschbohnen", "vegetable", 4, emoji="🫛"),
    build_catalog_item("chicoree", "Chicorée", "vegetable", 25, emoji="🥬"),
    build_catalog_item("chinakohl", "Chinakohl", "vegetable", 20, emoji="🥬"),
    build_catalog_item("dicke-bohnen", "Dicke Bohnen", "vegetable", 10, emoji="🫛"),
    build_catalog_item("eisbergsalat", "Eisbergsalat", "vegetable", 20, emoji="🥬"),
    build_catalog_item("endivien", "Endivien", "vegetable", 30, emoji="🥬"),
    build_catalog_item("erbsen", "Erbsen", "vegetable", 5, emoji="🫛"),
    build_catalog_item("fenchel", "Fenchel", "vegetable", 15),
    build_catalog_item("gurken", "Gurken", "vegetable", 50, emoji="🥒"),
    build_catalog_item("kartoffeln", "Kartoffeln", "vegetable", 25, emoji="🥔"),
    build_catalog_item("kohlrabi", "Kohlrabi", "vegetable", 25),
    build_catalog_item("knoblauch", "Knoblauch", "vegetable", 15, emoji="🧄"),
    build_catalog_item("knollensellerie", "Knollensellerie", "vegetable", 35),
    build_catalog_item("kopfsalat", "Kopfsalat", "vegetable", 25, emoji="🥬"),
    build_catalog_item("kuerbis", "Kürbis", "vegetable", 100, emoji="🎃"),
    build_catalog_item("lauchzwiebeln", "Lauchzwiebeln", "vegetable", 25, emoji="🧅"),
    build_catalog_item("mangold", "Mangold", "vegetable", 30, emoji="🥬"),
    build_catalog_item("pastinaken", "Pastinaken", "vegetable", 10),
    build_catalog_item("peperoni", "Peperoni", "vegetable", 45, emoji="🌶️"),
    build_catalog_item("pfluecksalat", "Pflücksalat", "vegetable", 10, emoji="🥬"),
    build_catalog_item("porree", "Porree", "vegetable", 15),
    build_catalog_item("radicchio", "Radicchio", "vegetable", 25, emoji="🥬"),
    build_catalog_item("rettich", "Rettich", "vegetable", 10, emoji="🫜"),
    build_catalog_item("rosenkohl", "Rosenkohl", "vegetable", 60),
    build_catalog_item("rote-bete", "Rote Bete", "vegetable", 10),
    build_catalog_item("rucola", "Rucola", "vegetable", 15, emoji="🥬"),
    build_catalog_item("schwarzwurzel", "Schwarzwurzel", "vegetable", 10),
    build_catalog_item("spinat", "Spinat", "vegetable", 10, emoji="🥬"),
    build_catalog_item("stangenbohnen", "Stangenbohnen", "vegetable", 70, emoji="🫛"),
    build_catalog_item("stangensellerie", "Stangensellerie", "vegetable", 35),
    build_catalog_item("zucchini", "Zucchini", "vegetable", 60),
    build_catalog_item("zwiebeln", "Zwiebeln", "vegetable", 7, emoji="🧅"),
    build_catalog_item("baerlauch", "Bärlauch", "herb", 15, emoji="🌿"),
    build_catalog_item("bohnenkraut", "Bohnenkraut", "herb", 20, emoji="🌿"),
    build_catalog_item("brunnenkresse", "Brunnenkresse", "herb", 20, emoji="🌿"),
    build_catalog_item("dill", "Dill", "herb", 20, emoji="🌿"),
    build_catalog_item("estragon", "Estragon", "herb", 30, emoji="🌿"),
    build_catalog_item("kerbel", "Kerbel", "herb", 15, emoji="🌿"),
    build_catalog_item("koriander", "Koriander", "herb", 20, emoji="🌿"),
    build_catalog_item("liebstoeckel", "Liebstöckel", "herb", 40, emoji="🌿"),
    build_catalog_item("majoran", "Majoran", "herb", 20, emoji="🌿"),
    build_catalog_item("oregano", "Oregano", "herb", 20, emoji="🌿"),
    build_catalog_item("petersilie", "Petersilie", "herb", 20, emoji="🌿"),
    build_catalog_item("pfefferminze", "Pfefferminze", "herb", 30, emoji="🌿"),
    build_catalog_item("rosmarin", "Rosmarin", "herb", 30, emoji="🌿"),
    build_catalog_item("salbei", "Salbei", "herb", 30, emoji="🌿"),
    build_catalog_item("schnittlauch", "Schnittlauch", "herb", 10, emoji="🌿"),
    build_catalog_item("thymian", "Thymian", "herb", 20, emoji="🌿"),
    build_catalog_item("aepfel", "Äpfel", "fruit", 50, emoji="🍎"),
    build_catalog_item("birnen", "Birnen", "fruit", 50, emoji="🍐"),
    build_catalog_item("brombeeren", "Brombeeren", "fruit", 50),
    build_catalog_item("heidelbeeren", "Heidelbeeren", "fruit", 50, emoji="🫐"),
    build_catalog_item("himbeeren", "Himbeeren", "fruit", 50),
    build_catalog_item("johannisbeeren", "Johannisbeeren", "fruit", 50),
    build_catalog_item("kirschen", "Kirschen", "fruit", 50, emoji="🍒"),
    build_catalog_item("mirabellen", "Mirabellen", "fruit", 50),
    build_catalog_item("stachelbeeren", "Stachelbeeren", "fruit", 50),
    build_catalog_item("weintrauben", "Weintrauben", "fruit", 50, emoji="🍇"),
    build_catalog_item("zwetschgen", "Zwetschgen", "fruit", 50),
]

DEFAULT_CATALOG = [
    {
        "id": "tomato",
        "name": "Tomate",
        "category": "fruit",
        "emoji": "🍅",
        "color": "#c63b2d",
        "plantingRadiusCm": 18,
        "goodPartners": ["basil", "carrot", "lettuce"],
        "badPartners": ["strawberry", "mint"],
    },
    {
        "id": "strawberry",
        "name": "Erdbeere",
        "category": "fruit",
        "emoji": "🍓",
        "color": "#e24d6a",
        "plantingRadiusCm": 12,
        "goodPartners": ["lettuce", "radish"],
        "badPartners": ["tomato", "pepper", "mint"],
    },
    {
        "id": "pepper",
        "name": "Paprika",
        "category": "fruit",
        "emoji": "🫑",
        "color": "#f18b29",
        "plantingRadiusCm": 16,
        "goodPartners": ["basil", "carrot"],
        "badPartners": ["strawberry", "mint"],
    },
    {
        "id": "lettuce",
        "name": "Salat",
        "category": "vegetable",
        "emoji": "🥬",
        "color": "#79b84e",
        "plantingRadiusCm": 10,
        "goodPartners": ["strawberry", "carrot", "radish"],
        "badPartners": ["mint"],
    },
    {
        "id": "radish",
        "name": "Radieschen",
        "category": "vegetable",
        "emoji": "🫜",
        "color": "#d44263",
        "plantingRadiusCm": 8,
        "goodPartners": ["strawberry", "lettuce", "carrot"],
        "badPartners": ["mint"],
    },
    {
        "id": "carrot",
        "name": "Karotte",
        "category": "vegetable",
        "emoji": "🥕",
        "color": "#e77c1f",
        "plantingRadiusCm": 7,
        "goodPartners": ["tomato", "pepper", "lettuce", "radish"],
        "badPartners": ["mint"],
    },
    {
        "id": "basil",
        "name": "Basilikum",
        "category": "herb",
        "emoji": "🌿",
        "color": "#3f8d4b",
        "plantingRadiusCm": 9,
        "goodPartners": ["tomato", "pepper"],
        "badPartners": ["mint"],
    },
    {
        "id": "mint",
        "name": "Minze",
        "category": "herb",
        "emoji": "🌿",
        "color": "#4db287",
        "plantingRadiusCm": 14,
        "goodPartners": ["mint"],
        "badPartners": ["tomato", "strawberry", "pepper", "lettuce", "radish", "carrot", "basil"],
    },
    *TABLE_CATALOG,
]


def seed_catalog(db: Session) -> None:
    existing_item_ids = set(db.scalars(select(PlantCatalogItem.id)).all())

    for item in DEFAULT_CATALOG:
        if item["id"] in existing_item_ids:
            continue
        db.add(
            PlantCatalogItem(
                id=item["id"],
                name=item["name"],
                category=item["category"],
                emoji=item["emoji"],
                color=item["color"],
                planting_radius_cm=item["plantingRadiusCm"],
            )
        )
    db.flush()

    existing_good_partner_pairs = set(
        db.execute(
            select(PlantCatalogGoodPartner.item_id, PlantCatalogGoodPartner.partner_id)
        ).all()
    )
    existing_bad_partner_pairs = set(
        db.execute(
            select(PlantCatalogBadPartner.item_id, PlantCatalogBadPartner.partner_id)
        ).all()
    )

    for item in DEFAULT_CATALOG:
        for partner_id in item["goodPartners"]:
            pair = (item["id"], partner_id)
            if pair in existing_good_partner_pairs:
                continue
            db.add(PlantCatalogGoodPartner(item_id=item["id"], partner_id=partner_id))
            existing_good_partner_pairs.add(pair)
        for partner_id in item["badPartners"]:
            pair = (item["id"], partner_id)
            if pair in existing_bad_partner_pairs:
                continue
            db.add(PlantCatalogBadPartner(item_id=item["id"], partner_id=partner_id))
            existing_bad_partner_pairs.add(pair)

    db.commit()
