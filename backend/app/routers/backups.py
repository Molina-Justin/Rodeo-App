from fastapi import APIRouter, HTTPException

from app import backups
from app.schemas import BackupOut

router = APIRouter(prefix="/api/backups")


@router.get("")
def list_backups() -> list[BackupOut]:
    return [BackupOut(**b) for b in backups.list_backups()]


# no DbSession here: the restore swaps the database underneath any open connection
@router.post("/{name}/restore")
def restore(name: str) -> BackupOut:
    """Returns the backup of the state that was just replaced, so it can be restored to undo."""
    try:
        return BackupOut(**backups.restore(name))
    except backups.BackupNotFound as error:
        raise HTTPException(404, "Backup not found") from error
    except backups.BackupUnreadable as error:
        raise HTTPException(422, "That backup can't be read. Pick another one.") from error


@router.delete("/{name}")
def delete_backup(name: str) -> None:
    try:
        backups.delete_backup(name)
    except backups.BackupNotFound as error:
        raise HTTPException(404, "Backup not found") from error


@router.post("/reset")
def reset_all() -> None:
    """Wipe all data: problems, attempts, audio, and backups."""
    backups.reset_all()
