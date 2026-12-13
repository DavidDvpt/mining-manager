"""Read and validate CSV records using caller-provided models and mappings."""

from __future__ import annotations

import csv
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import TypeVar

from pydantic import BaseModel, ValidationError

ModelT = TypeVar("ModelT", bound=BaseModel)
FieldParser = Callable[[str], object]
FilterNormalizer = Callable[[str], str]


class CsvReadError(Exception):
    """Report a malformed CSV file or invalid reader configuration."""


def read_csv_rows(
    csv_path: Path,
    model: type[ModelT],
    column_mapping: Mapping[str, str | None],
    delimiter: str = ",",
    filter_column: str | None = None,
    filter_value: str | None = None,
    filter_normalizer: FilterNormalizer | None = None,
    field_parsers: Mapping[str, FieldParser] | None = None,
) -> list[tuple[int, ModelT]]:
    """Map and validate matching CSV rows, preserving their source line numbers."""

    if (filter_column is None) != (filter_value is None):
        raise CsvReadError("La colonne et la valeur du filtre doivent être fournies ensemble.")

    required_fields = {
        name for name, field in model.model_fields.items() if field.is_required()
    }
    unmapped = sorted(field for field in required_fields if not column_mapping.get(field))
    if unmapped:
        raise CsvReadError(f"Champs requis sans colonne : {', '.join(unmapped)}")

    unknown_fields = sorted(set(column_mapping) - set(model.model_fields))
    if unknown_fields:
        raise CsvReadError(f"Champs inconnus du modèle : {', '.join(unknown_fields)}")

    columns = [column for column in column_mapping.values() if column is not None]
    if len(set(columns)) != len(columns):
        raise CsvReadError("Le mapping doit utiliser une colonne distincte par champ.")

    parsers = field_parsers or {}
    unknown_parsers = sorted(set(parsers) - set(column_mapping))
    if unknown_parsers:
        raise CsvReadError(f"Parseurs sans colonne mappée : {', '.join(unknown_parsers)}")

    rows: list[tuple[int, ModelT]] = []
    errors: list[str] = []
    with csv_path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.reader(source, delimiter=delimiter, strict=True)
        try:
            headers = next(reader, [])
            if not headers or len(set(headers)) != len(headers):
                raise CsvReadError("En-tête CSV absent ou contenant des doublons.")

            required_columns = set(columns)
            if filter_column is not None:
                required_columns.add(filter_column)
            missing = sorted(required_columns - set(headers))
            if missing:
                raise CsvReadError(f"Colonnes absentes du CSV : {', '.join(missing)}")

            indexes = {
                field: headers.index(column)
                for field, column in column_mapping.items()
                if column is not None
            }
            filter_index = headers.index(filter_column) if filter_column is not None else None
            normalize_filter = filter_normalizer or str.strip
            expected_filter = (
                normalize_filter(filter_value) if filter_value is not None else None
            )

            while True:
                line = reader.line_num + 1
                values = next(reader, None)
                if values is None:
                    break
                if not values:
                    continue

                if filter_index is not None and len(values) > filter_index:
                    if normalize_filter(values[filter_index]) != expected_filter:
                        continue

                if len(values) != len(headers):
                    errors.append(f"Ligne {line} : nombre de colonnes différent de l’en-tête.")
                    continue

                payload: dict[str, object | None] = {}
                for field, index in indexes.items():
                    value = values[index].strip()
                    parser = parsers.get(field)
                    if value and parser is not None:
                        try:
                            value = parser(value)
                        except (TypeError, ValueError) as exc:
                            errors.append(f"Ligne {line}, {field} : {exc}")
                            continue
                    payload[field] = value if field in required_fields else value or None

                if len(payload) != len(indexes):
                    continue

                try:
                    rows.append((line, model.model_validate(payload)))
                except ValidationError as exc:
                    errors.extend(
                        f"Ligne {line}, {error['loc'][0]} : {error['msg']}"
                        for error in exc.errors()
                    )
        except csv.Error as exc:
            raise CsvReadError(f"Ligne {reader.line_num} : CSV invalide ({exc}).") from exc

    if errors:
        raise CsvReadError("\n".join(errors))
    if not rows:
        raise CsvReadError("Le CSV ne contient aucune ligne correspondant au filtre.")
    return rows
