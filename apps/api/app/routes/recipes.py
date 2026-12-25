import re
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..audit import log_audit
from ..auth import get_current_user
from ..database import get_db
from ..models import Recipe, User
from ..schemas import RecipeCreate, RecipeOut, RecipeUpdate

router = APIRouter(prefix="/v1/recipes", tags=["Recipes"])
FREE_CLOUD_RECIPE_LIMIT = 3


def _slugify(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:60] or "recipe"
    return f"{base}-{uuid.uuid4().hex[:6]}"


def _enforce_free_limit(db: Session, user: User) -> None:
    if user.plan == "free":
        count = db.query(Recipe).filter(Recipe.owner_id == user.id).count()
        if count >= FREE_CLOUD_RECIPE_LIMIT:
            raise HTTPException(
                status_code=403,
                detail=f"Free accounts can save up to {FREE_CLOUD_RECIPE_LIMIT} cloud recipes. Upgrade to Pro for unlimited!",
            )


@router.get("", response_model=list[RecipeOut])
def list_public_recipes(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Recipe).filter(Recipe.is_public.is_(True))
    if category and category.lower() != "all":
        query = query.filter(Recipe.category == category)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter((Recipe.title.ilike(like)) | (Recipe.description.ilike(like)))
    return query.order_by(Recipe.fork_count.desc(), Recipe.created_at.desc()).limit(50).all()


@router.get("/mine", response_model=list[RecipeOut])
def list_my_recipes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Recipe)
        .filter(Recipe.owner_id == current_user.id)
        .order_by(Recipe.updated_at.desc())
        .all()
    )


@router.get("/{slug}", response_model=RecipeOut)
def get_recipe_by_slug(slug: str, db: Session = Depends(get_db)):
    recipe = db.query(Recipe).filter(Recipe.slug == slug, Recipe.is_public.is_(True)).first()
    if not recipe:
        raise HTTPException(status_code=404, detail="Recipe not found.")
    return recipe


@router.post("/{slug}/run")
def increment_run_count(slug: str, db: Session = Depends(get_db)):
    recipe = db.query(Recipe).filter(Recipe.slug == slug).first()
    if not recipe:
        raise HTTPException(status_code=404, detail="Recipe not found.")
    recipe.run_count += 1
    db.commit()
    return {"slug": slug, "run_count": recipe.run_count}


@router.post("", response_model=RecipeOut, status_code=status.HTTP_201_CREATED)
def create_recipe(
    body: RecipeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _enforce_free_limit(db, current_user)

    team_id = current_user.team_id if (body.is_team_shared and current_user.team_id) else None
    recipe = Recipe(
        owner_id=current_user.id,
        team_id=team_id,
        slug=_slugify(body.title),
        title=body.title.strip(),
        description=body.description.strip(),
        category=body.category.strip(),
        nodes_json=body.nodes_json,
        is_public=body.is_public,
        is_team_shared=bool(team_id),
    )
    db.add(recipe)
    db.flush()
    log_audit(
        db,
        action="recipe.created",
        actor_id=current_user.id,
        target_type="recipe",
        target_id=recipe.id,
        details={"title": recipe.title, "team_shared": recipe.is_team_shared},
    )
    db.commit()
    db.refresh(recipe)
    return recipe


@router.patch("/{recipe_id}", response_model=RecipeOut)
def update_recipe(
    recipe_id: str,
    body: RecipeUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recipe = db.query(Recipe).filter(Recipe.id == recipe_id).first()
    if not recipe:
        raise HTTPException(status_code=404, detail="Recipe not found.")
    if recipe.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only edit your own recipes.")

    for field in ("title", "description", "category", "nodes_json", "is_public"):
        val = getattr(body, field)
        if val is not None:
            setattr(recipe, field, val)

    if body.is_team_shared is not None:
        if body.is_team_shared and not current_user.team_id:
            raise HTTPException(status_code=400, detail="Join or create a team first to share.")
        recipe.is_team_shared = body.is_team_shared
        recipe.team_id = current_user.team_id if body.is_team_shared else None

    db.commit()
    db.refresh(recipe)
    return recipe


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recipe(
    recipe_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recipe = db.query(Recipe).filter(Recipe.id == recipe_id).first()
    if not recipe:
        raise HTTPException(status_code=404, detail="Recipe not found.")
    if recipe.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only delete your own recipes.")
    log_audit(db, action="recipe.deleted", actor_id=current_user.id, target_type="recipe", target_id=recipe.id)
    db.delete(recipe)
    db.commit()


@router.post("/{slug}/fork", response_model=RecipeOut, status_code=status.HTTP_201_CREATED)
def fork_recipe(
    slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _enforce_free_limit(db, current_user)
    original = db.query(Recipe).filter(Recipe.slug == slug, Recipe.is_public.is_(True)).first()
    if not original:
        raise HTTPException(status_code=404, detail="Public recipe not found.")

    original.fork_count += 1
    clone = Recipe(
        owner_id=current_user.id,
        slug=_slugify(f"{original.title}-copy"),
        title=f"{original.title} (Copy)",
        description=original.description,
        category=original.category,
        nodes_json=original.nodes_json,
        is_public=False,
    )
    db.add(clone)
    db.commit()
    db.refresh(clone)
    return clone
